import { createClient, type Client, type InValue } from "@libsql/client/web";

/**
 * Turso (libSQL) access layer.
 * - Uses the HTTP transport, which is ideal for serverless (Vercel).
 * - The schema is created automatically on first use (idempotent), so there is
 *   nothing to migrate by hand. `npm run db:init` does the same from the CLI.
 */

export const SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    phone TEXT,
    password_hash TEXT,
    role TEXT NOT NULL DEFAULT 'member',
    color TEXT NOT NULL DEFAULT 'blue',
    active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'other',
    event_date TEXT NOT NULL,
    total_amount INTEGER NOT NULL DEFAULT 0,
    split_mode TEXT NOT NULL DEFAULT 'equal',
    status TEXT NOT NULL DEFAULT 'open',
    payment_note TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS event_guest_links (
    event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE
  )`,
  `CREATE TABLE IF NOT EXISTS event_participants (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    share INTEGER NOT NULL DEFAULT 0,
    note TEXT,
    created_at TEXT NOT NULL,
    UNIQUE (event_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS event_charges (
    event_id TEXT PRIMARY KEY REFERENCES events(id) ON DELETE CASCADE,
    tax INTEGER NOT NULL, delivery INTEGER NOT NULL, extra INTEGER NOT NULL, recipients TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS participant_charges (
    participant_id TEXT PRIMARY KEY REFERENCES event_participants(id) ON DELETE CASCADE,
    base INTEGER NOT NULL, tax INTEGER NOT NULL, delivery INTEGER NOT NULL, extra INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS payments (
    id TEXT PRIMARY KEY,
    event_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    amount INTEGER NOT NULL,
    method TEXT NOT NULL DEFAULT 'cash',
    note TEXT,
    received_by TEXT,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS wallet_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    actor_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    kind TEXT NOT NULL,
    amount INTEGER NOT NULL,
    refund_of TEXT REFERENCES wallet_entries(id),
    note TEXT NOT NULL,
    created_at TEXT NOT NULL,
    CHECK ((kind IN ('deposit','refund') AND amount > 0) OR
           (kind IN ('deduction','withdrawal') AND amount < 0)),
    CHECK ((kind = 'refund') = (refund_of IS NOT NULL))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_wallet_user ON wallet_entries(user_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_wallet_refund ON wallet_entries(refund_of)`,
  `CREATE TABLE IF NOT EXISTS activity (
    id TEXT PRIMARY KEY,
    actor_id TEXT,
    event_id TEXT,
    type TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_pay_event_user ON payments(event_id, user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_events_date ON events(event_date DESC, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS wallet_bill_requests (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id),
    actor_id TEXT NOT NULL REFERENCES users(id), event_id TEXT,
    amount INTEGER NOT NULL CHECK(amount > 0), created_at TEXT NOT NULL
  )`,
  `DROP TRIGGER IF EXISTS settle_wallet_bills`,
  `CREATE TRIGGER IF NOT EXISTS settle_owned_wallet_bills AFTER INSERT ON wallet_bill_requests
   BEGIN
     SELECT CASE WHEN NEW.amount > COALESCE((SELECT SUM(amount) FROM wallet_entries WHERE user_id = NEW.user_id),0)
       THEN RAISE(ABORT, 'insufficient_wallet_balance') END;
     INSERT INTO payments (id,event_id,user_id,amount,method,note,received_by,created_at)
     SELECT lower(hex(randomblob(16))), event_id, NEW.user_id,
            CASE WHEN NEW.amount > total_due THEN RAISE(ABORT, 'amount_exceeds_bill')
                 ELSE MIN(due, NEW.amount - prior) END,
            'wallet', NULL, NEW.actor_id, NEW.created_at
     FROM (
       SELECT event_id, due, SUM(due) OVER () AS total_due, COALESCE(SUM(due) OVER (ORDER BY event_date, created_at, event_id
         ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0) AS prior
       FROM (
         SELECT e.id AS event_id, e.event_date, e.created_at, p.share - COALESCE((
           SELECT SUM(y.amount) FROM payments y WHERE y.user_id = p.user_id AND y.event_id = e.id),0) AS due
         FROM event_participants p JOIN events e ON e.id = p.event_id
         WHERE e.created_by = NEW.actor_id AND p.user_id = NEW.user_id AND (NEW.event_id IS NULL OR e.id = NEW.event_id)
       ) WHERE due > 0
     ) WHERE prior < NEW.amount;
     SELECT CASE WHEN changes() = 0 THEN RAISE(ABORT, 'amount_exceeds_bill') END;
     INSERT INTO activity(id,actor_id,event_id,type,message,created_at)
     SELECT NEW.id, NEW.actor_id, NEW.event_id, 'payment', name || ' paid from their wallet', NEW.created_at
     FROM users WHERE id = NEW.user_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS debit_bill_wallet AFTER INSERT ON payments
   WHEN NEW.method = 'wallet' AND NEW.amount > 0
   BEGIN
     INSERT INTO wallet_entries(id,user_id,actor_id,kind,amount,note,created_at)
     VALUES (NEW.id, NEW.user_id, NEW.received_by, 'deduction', -NEW.amount,
       (SELECT title FROM events WHERE id = NEW.event_id), NEW.created_at);
   END`,
  `CREATE TRIGGER IF NOT EXISTS refund_wallet_bill AFTER INSERT ON wallet_entries
   WHEN NEW.kind = 'refund'
   BEGIN
     INSERT INTO payments(id,event_id,user_id,amount,method,note,received_by,created_at)
     SELECT NEW.id, p.event_id, NEW.user_id, -NEW.amount, 'wallet', NEW.note, NEW.actor_id, NEW.created_at
     FROM payments p WHERE p.id = NEW.refund_of AND p.method = 'wallet' AND p.user_id = NEW.user_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS check_mixed_bill_payment BEFORE INSERT ON payments
   WHEN NEW.method <> 'wallet' AND EXISTS (
     SELECT 1 FROM payments WHERE event_id=NEW.event_id AND user_id=NEW.user_id AND method='wallet'
   ) BEGIN
     SELECT CASE WHEN NEW.amount > 0 AND NEW.amount > (
       SELECT share - COALESCE((SELECT SUM(amount) FROM payments WHERE event_id=NEW.event_id AND user_id=NEW.user_id),0)
       FROM event_participants WHERE event_id=NEW.event_id AND user_id=NEW.user_id
     ) THEN RAISE(ABORT, 'bill_balance_changed') END;
     SELECT CASE WHEN NEW.amount < 0 AND -NEW.amount > (
       SELECT COALESCE(SUM(amount),0) FROM payments WHERE event_id=NEW.event_id AND user_id=NEW.user_id AND method <> 'wallet'
     ) THEN RAISE(ABORT, 'bill_balance_changed') END;
   END`,
  `CREATE TRIGGER IF NOT EXISTS keep_wallet_payment BEFORE DELETE ON payments
   WHEN OLD.method = 'wallet' BEGIN SELECT RAISE(ABORT, 'wallet_payment_history'); END`,
  `CREATE INDEX IF NOT EXISTS idx_ep_event ON event_participants(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_ep_user ON event_participants(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_pay_event ON payments(event_id)`,
  `CREATE INDEX IF NOT EXISTS idx_pay_user ON payments(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_act_created ON activity(created_at)`,
];

declare const __non_webpack_require__: NodeRequire;

type Store = { client?: Client; ready?: Promise<void>; schema?: string };
const schemaKey = SCHEMA.join("\n");
const g = globalThis as unknown as { __xledger?: Store };
const store: Store = (g.__xledger ??= {});

export function getClient(): Client {
  if (!store.client) {
    const raw = process.env.TURSO_DATABASE_URL;
    if (!raw) throw new Error("TURSO_DATABASE_URL is not set. Add it in your environment variables.");
    if (raw.startsWith("file:")) {
      // Optional offline development: TURSO_DATABASE_URL=file:local.db
      store.client = __non_webpack_require__("@libsql/client").createClient({ url: raw }) as Client;
    } else {
      // The HTTP transport is stateless, which is what serverless wants.
      const url = raw.replace(/^libsql:\/\//, "https://");
      store.client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
    }
  }
  return store.client;
}

export function ensureSchema(): Promise<void> {
  if (!store.ready || store.schema !== schemaKey) {
    store.schema = schemaKey;
    store.ready = getClient()
      .batch(SCHEMA, "write")
      .then(() => undefined)
      .catch((e) => {
        store.ready = undefined;
        throw e;
      });
  }
  return store.ready;
}

export type Arg = InValue | undefined;

const clean = (args: Arg[]): InValue[] => args.map((a) => (a === undefined ? null : a));

/** Run a SELECT and get plain objects back. */
export async function query<T = Record<string, any>>(sql: string, args: Arg[] = []): Promise<T[]> {
  await ensureSchema();
  const r = await getClient().execute({ sql, args: clean(args) });
  return r.rows.map((row) => {
    const o: Record<string, unknown> = {};
    r.columns.forEach((c, i) => (o[c] = row[i]));
    return o as T;
  });
}

export async function one<T = Record<string, any>>(sql: string, args: Arg[] = []): Promise<T | null> {
  const rows = await query<T>(sql, args);
  return rows[0] ?? null;
}

export async function run(sql: string, args: Arg[] = []) {
  await ensureSchema();
  return getClient().execute({ sql, args: clean(args) });
}

/** Run several write statements atomically. */
export async function tx(stmts: { sql: string; args?: Arg[] }[]) {
  if (!stmts.length) return;
  await ensureSchema();
  await getClient().batch(
    stmts.map((s) => ({ sql: s.sql, args: clean(s.args ?? []) })),
    "write"
  );
}

export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
