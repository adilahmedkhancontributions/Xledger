import { cache } from "react";
import { query, one } from "./db";
import { payStatus, type PayStatus } from "./meta";

export type Settings = {
  org_name: string;
  currency: string;
  country_code: string;
  invite_code: string;
};

export const getSettings = cache(async (): Promise<Settings> => {
  const rows = await query<{ key: string; value: string }>("SELECT key, value FROM settings");
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    org_name: m.org_name || "Our Office",
    currency: m.currency || "PKR",
    country_code: m.country_code || "92",
    invite_code: m.invite_code || "",
  };
});

export type Member = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: "admin" | "member" | "staff";
  color: string;
  active: number;
  created_at: string;
  has_login: number;
  owed: number;
  paid: number;
  balance: number; // owed - paid (positive = still owes)
  open_events: number;
  wallet_balance: number;
};

const MEMBER_SQL = `
  SELECT u.id, u.name, u.email, u.phone, u.role, u.color, u.active, u.created_at,
    COALESCE((SELECT SUM(amount) FROM wallet_entries WHERE user_id = u.id), 0) AS wallet_balance,
    CASE WHEN u.password_hash IS NULL THEN 0 ELSE 1 END AS has_login,
    COALESCE((SELECT SUM(share) FROM event_participants WHERE user_id = u.id), 0) AS owed,
    COALESCE((SELECT SUM(amount) FROM payments WHERE user_id = u.id), 0) AS paid,
    (SELECT COUNT(*) FROM event_participants ep
       WHERE ep.user_id = u.id
       AND ep.share > COALESCE((SELECT SUM(amount) FROM payments p WHERE p.event_id = ep.event_id AND p.user_id = ep.user_id), 0)
    ) AS open_events
  FROM users u`;

export async function getMembers(opts: { includeInactive?: boolean } = {}): Promise<Member[]> {
  const rows = await query<Member>(
    `${MEMBER_SQL} ${opts.includeInactive ? "" : "WHERE u.active = 1"} ORDER BY u.name COLLATE NOCASE`
  );
  return rows.map((r) => ({ ...r, balance: r.owed - r.paid }));
}

export const getMember = cache(async (id: string): Promise<Member | null> => {
  const r = await one<Member>(`${MEMBER_SQL} WHERE u.id = ?`, [id]);
  return r ? { ...r, balance: r.owed - r.paid } : null;
});

export function getMemberChoices() {
  return query<Pick<Member, "id" | "name" | "color" | "role">>(
    "SELECT id, name, color, role FROM users WHERE active=1 AND role <> 'staff' ORDER BY name COLLATE NOCASE"
  );
}

export type EventRow = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  event_date: string;
  total_amount: number;
  split_mode: "equal" | "custom";
  status: "open" | "closed";
  payment_note: string | null;
  created_by: string;
  created_at: string;
  tax: number; delivery: number; extra: number; recipients: string;
  creator_name: string;
  pcount: number;
  target: number;
  collected: number;
  paid_count: number;
  avatars: string; // "name|color,name|color"
};

const EVENT_SQL = `
  SELECT e.*, COALESCE(x.tax,0) AS tax, COALESCE(x.delivery,0) AS delivery, COALESCE(x.extra,0) AS extra, COALESCE(x.recipients,'') AS recipients, u.name AS creator_name,
    (SELECT COUNT(*) FROM event_participants p WHERE p.event_id = e.id) AS pcount,
    (SELECT COALESCE(SUM(share), 0) FROM event_participants p WHERE p.event_id = e.id) AS target,
    (SELECT COALESCE(SUM(amount), 0) FROM payments y WHERE y.event_id = e.id) AS collected,
    (SELECT COUNT(*) FROM event_participants p WHERE p.event_id = e.id
       AND p.share <= COALESCE((SELECT SUM(amount) FROM payments y WHERE y.event_id = e.id AND y.user_id = p.user_id), 0)) AS paid_count,
    (SELECT GROUP_CONCAT(n, ',') FROM (
        SELECT (m.name || '|' || m.color) AS n FROM event_participants p
        JOIN users m ON m.id = p.user_id WHERE p.event_id = e.id ORDER BY p.created_at LIMIT 5)) AS avatars
  FROM events e LEFT JOIN event_charges x ON x.event_id=e.id LEFT JOIN users u ON u.id = e.created_by`;

export async function getEvents(): Promise<EventRow[]> {
  return query<EventRow>(`${EVENT_SQL} ORDER BY e.event_date DESC, e.created_at DESC`);
}

export const getEvent = cache(async (id: string): Promise<EventRow | null> => {
  return one<EventRow>(`${EVENT_SQL} WHERE e.id = ?`, [id]);
});

export type Participant = {
  wallet_balance: number;
  id: string;
  user_id: string;
  name: string;
  color: string;
  phone: string | null;
  role: string;
  base: number; tax: number; delivery: number; extra: number;
  share: number;
  note: string | null;
  paid: number;
  remaining: number;
  status: PayStatus;
};

export async function getParticipants(eventId: string): Promise<Participant[]> {
  const rows = await query<Omit<Participant, "remaining" | "status">>(
    `SELECT p.id, p.user_id, u.name, u.color, u.phone, u.role, p.share, p.note, COALESCE(c.base,p.share) AS base, COALESCE(c.tax,0) AS tax, COALESCE(c.delivery,0) AS delivery, COALESCE(c.extra,0) AS extra,
        COALESCE((SELECT SUM(amount) FROM wallet_entries WHERE user_id = p.user_id),0) AS wallet_balance,
        COALESCE((SELECT SUM(amount) FROM payments y WHERE y.event_id = p.event_id AND y.user_id = p.user_id), 0) AS paid
     FROM event_participants p JOIN users u ON u.id = p.user_id
     LEFT JOIN participant_charges c ON c.participant_id=p.id
     WHERE p.event_id = ? ORDER BY u.name COLLATE NOCASE`,
    [eventId]
  );
  return rows.map((r) => ({ ...r, remaining: Math.max(r.share - r.paid, 0), status: payStatus(r.share, r.paid) }));
}

export type PaymentRow = {
  id: string;
  event_id: string;
  event_title: string;
  event_category: string;
  user_id: string;
  user_name: string;
  user_color: string;
  amount: number;
  method: string;
  note: string | null;
  received_by_name: string | null;
  created_at: string;
};

const PAY_SQL = `
  SELECT y.id, y.event_id, e.title AS event_title, e.category AS event_category,
         y.user_id, u.name AS user_name, u.color AS user_color,
         y.amount, y.method, y.note, r.name AS received_by_name, y.created_at
  FROM payments y
  JOIN events e ON e.id = y.event_id
  JOIN users u ON u.id = y.user_id
  LEFT JOIN users r ON r.id = y.received_by`;

export async function getPayments(opts: { eventId?: string; userId?: string; limit?: number } = {}) {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (opts.eventId) (where.push("y.event_id = ?"), args.push(opts.eventId));
  if (opts.userId) (where.push("y.user_id = ?"), args.push(opts.userId));
  return query<PaymentRow>(
    `${PAY_SQL} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY y.created_at DESC LIMIT ${opts.limit ?? 1000}`,
    args
  );
}

export type ActivityRow = {
  id: string;
  actor_id: string | null;
  actor_name: string | null;
  actor_color: string | null;
  event_id: string | null;
  type: string;
  message: string;
  created_at: string;
};

export async function getActivity(limit = 100): Promise<ActivityRow[]> {
  return query<ActivityRow>(
    `SELECT a.id, a.actor_id, u.name AS actor_name, u.color AS actor_color, a.event_id, a.type, a.message, a.created_at
     FROM activity a LEFT JOIN users u ON u.id = a.actor_id
     ORDER BY a.created_at DESC LIMIT ${limit}`
  );
}

export type DueLine = {
  created_by: string;
  event_id: string;
  title: string;
  category: string;
  event_date: string;
  base: number; tax: number; delivery: number; extra: number;
  share: number;
  paid: number;
  remaining: number;
  status: PayStatus;
  note: string | null;
  event_status: string;
};

/** Every event a member is part of, with their paid/remaining amounts. */
export async function getMemberLines(userId: string): Promise<DueLine[]> {
  const rows = await query<Omit<DueLine, "remaining" | "status">>(
    `SELECT e.id AS event_id, e.title, e.category, e.event_date, p.share, p.note, COALESCE(c.base,p.share) AS base, COALESCE(c.tax,0) AS tax, COALESCE(c.delivery,0) AS delivery, COALESCE(c.extra,0) AS extra, e.created_by, e.status AS event_status,
        COALESCE((SELECT SUM(amount) FROM payments y WHERE y.event_id = p.event_id AND y.user_id = p.user_id), 0) AS paid
     FROM event_participants p JOIN events e ON e.id = p.event_id
     LEFT JOIN participant_charges c ON c.participant_id=p.id
     WHERE p.user_id = ? ORDER BY e.event_date DESC, e.created_at DESC`,
    [userId]
  );
  return rows.map((r) => ({ ...r, remaining: Math.max(r.share - r.paid, 0), status: payStatus(r.share, r.paid) }));
}

export type Dashboard = {
  owed: number;
  paid: number;
  outstanding: number;
  openEvents: number;
  memberCount: number;
  debtors: Member[];
  byCategory: { category: string; total: number }[];
  monthly: { label: string; total: number }[];
  thisMonth: number;
  myLines: DueLine[];
  myBalance: number;
  activity: ActivityRow[];
  recentEvents: EventRow[];
};

export async function getDashboard(userId: string): Promise<Dashboard> {
  const since = new Date();
  since.setUTCDate(1);
  since.setUTCMonth(since.getUTCMonth() - 5);
  const sinceIso = since.toISOString().slice(0, 10);

  const [members, totals, cats, monthRows, myLines, activity, events] = await Promise.all([
    getMembers(),
    one<{ owed: number; paid: number; open: number }>(
      `SELECT COALESCE((SELECT SUM(share) FROM event_participants), 0) AS owed,
              COALESCE((SELECT SUM(amount) FROM payments), 0) AS paid,
              (SELECT COUNT(*) FROM events WHERE status = 'open') AS open`
    ),
    query<{ category: string; total: number }>(
      `SELECT e.category, COALESCE(SUM(p.share), 0) AS total
       FROM events e JOIN event_participants p ON p.event_id = e.id GROUP BY e.category`
    ),
    query<{ m: string; total: number }>(
      `SELECT substr(created_at, 1, 7) AS m, SUM(amount) AS total FROM payments
       WHERE created_at >= ? GROUP BY m`,
      [sinceIso]
    ),
    getMemberLines(userId),
    getActivity(8),
    query<EventRow>(`${EVENT_SQL} ORDER BY e.event_date DESC, e.created_at DESC LIMIT 4`),
  ]);

  const monthly: { label: string; total: number }[] = [];
  const map = new Map(monthRows.map((r) => [r.m, r.total]));
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - i);
    const key = d.toISOString().slice(0, 7);
    monthly.push({ label: d.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }), total: map.get(key) ?? 0 });
  }

  const owed = totals?.owed ?? 0;
  const paid = totals?.paid ?? 0;
  return {
    owed,
    paid,
    outstanding: Math.max(owed - paid, 0),
    openEvents: totals?.open ?? 0,
    memberCount: members.length,
    debtors: members.filter((m) => m.balance > 0).sort((a, b) => b.balance - a.balance),
    byCategory: cats,
    monthly,
    thisMonth: monthly[monthly.length - 1]?.total ?? 0,
    myLines: myLines.filter((l) => l.remaining > 0),
    myBalance: myLines.reduce((s, l) => s + l.remaining, 0),
    activity,
    recentEvents: events,
  };
}

export type WalletEntry = {
  id: string;
  kind: import("./meta").WalletKind;
  amount: number;
  note: string;
  created_at: string;
  actor: string;
  refundable: number;
  event_id: string | null;
  event_title: string | null;
};

export function getWalletEntries(userId: string, viewerId: string) {
  return query<WalletEntry>(
    `SELECT w.id, w.kind, w.amount, w.note, w.created_at, u.name AS actor, e.id AS event_id, e.title AS event_title,
        CASE WHEN w.kind = 'deduction' AND (e.id IS NULL OR e.created_by=?) THEN -w.amount - COALESCE(
          (SELECT SUM(r.amount) FROM wallet_entries r WHERE r.refund_of = w.id), 0)
        ELSE 0 END AS refundable
     FROM wallet_entries w JOIN users u ON u.id = w.actor_id
     LEFT JOIN payments p ON p.id = w.id AND p.method = 'wallet'
     LEFT JOIN events e ON e.id = p.event_id
     WHERE w.user_id = ? ORDER BY w.created_at DESC, w.rowid DESC`,
    [viewerId,userId]
  );
}

export function getEventGuestLink(eventId: string) {
  return one<{ token: string }>("SELECT token FROM event_guest_links WHERE event_id = ?", [eventId]);
}

export async function getGuestEvent(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const [event, participants] = await Promise.all([
    one<Pick<EventRow, "title" | "description" | "category" | "event_date" | "status" | "split_mode" | "collected"> & { currency: string }>(
      `SELECT e.title, e.description, e.category, e.event_date, e.status, e.split_mode,
        COALESCE((SELECT SUM(amount) FROM payments WHERE event_id = e.id), 0) AS collected,
        COALESCE((SELECT value FROM settings WHERE key = 'currency'), 'PKR') AS currency
       FROM event_guest_links l JOIN events e ON e.id = l.event_id WHERE l.token = ?`, [token]
    ),
    query<{ name: string; share: number; paid: number }>(
      `SELECT u.name, p.share, COALESCE((SELECT SUM(amount) FROM payments y
         WHERE y.event_id = p.event_id AND y.user_id = p.user_id), 0) AS paid
       FROM event_guest_links l JOIN event_participants p ON p.event_id = l.event_id
       JOIN users u ON u.id = p.user_id WHERE l.token = ? ORDER BY u.name COLLATE NOCASE, p.id`, [token]
    ),
  ]);
  return event && { ...event, participants };
}
