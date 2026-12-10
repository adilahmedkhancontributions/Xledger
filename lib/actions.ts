"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { createSession, destroySession, getUser, requireUser, type SessionUser } from "./auth";
import { one, query, run, tx, uid, now } from "./db";
import { distribute, moneyFmt, AVATAR_COLORS } from "./meta";
import { rebalance } from "./event-charges";
import { getSettings } from "./queries";

export type Result = { ok: boolean; error?: string; message?: string; redirect?: string; id?: string };

const ok = (message?: string, extra: Partial<Result> = {}): Result => {
  revalidatePath("/", "layout");
  return { ok: true, message, ...extra };
};
const fail = (error: string): Result => ({ ok: false, error });

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const int = (fd: FormData, k: string) => {
  const raw = String(fd.get(k) ?? "").replace(/[, ]/g, "");
  const n = Number(raw);
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function logStmt(actor: string | null, type: string, message: string, eventId: string | null = null) {
  return {
    sql: "INSERT INTO activity (id, actor_id, event_id, type, message, created_at) VALUES (?,?,?,?,?,?)",
    args: [uid(), actor, eventId, type, message, now()],
  };
}

function genCode(len = 6) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

type EventRec = {
  id: string; title: string; category: string; event_date: string; total_amount: number;
  split_mode: "equal" | "custom"; status: "open" | "closed"; created_by: string;
};
async function loadEvent(id: string) {
  return one<EventRec>("SELECT * FROM events WHERE id = ?", [id]);
}
const canManage = (ev: EventRec, u: SessionUser) => ev.created_by === u.id;

type Charges = { tax: number; delivery: number; extra: number; recipients: string };
function saveCharges(id: string, c: Charges) {
  return { sql: "INSERT OR REPLACE INTO event_charges(event_id,tax,delivery,extra,recipients) VALUES (?,?,?,?,?)",
    args: [id,c.tax,c.delivery,c.extra,c.recipients.trim()] };
}
const validAmount = (n: number) => Number.isSafeInteger(n) && n >= 0;
async function eligible(ids: string[]) {
  const people = await query<{id:string}>("SELECT id FROM users WHERE active=1 AND role <> 'staff'");
  const allowed = new Set(people.map(p => p.id));
  return new Set(ids).size === ids.length && ids.every(id => allowed.has(id));
}

async function paidBy(eventId: string, userId: string) {
  const r = await one<{ s: number }>(
    "SELECT COALESCE(SUM(amount),0) AS s FROM payments WHERE event_id = ? AND user_id = ?",
    [eventId, userId]
  );
  return r?.s ?? 0;
}

/* ------------------------------------------------------------------ */
/* Authentication                                                      */
/* ------------------------------------------------------------------ */

export async function loginAction(fd: FormData): Promise<Result> {
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return fail("Enter your email and password.");
  const u = await one<{ id: string; password_hash: string | null; active: number }>(
    "SELECT id, password_hash, active FROM users WHERE lower(email) = ? AND role <> 'staff'",
    [email]
  );
  if (!u || !u.password_hash || !(await bcrypt.compare(password, u.password_hash))) {
    return fail("Incorrect email or password.");
  }
  if (!u.active) return fail("This account has been deactivated. Ask an admin.");
  await createSession(u.id);
  return { ok: true, redirect: "/dashboard" };
}

export async function signupAction(fd: FormData): Promise<Result> {
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const phone = str(fd, "phone");
  const password = String(fd.get("password") ?? "");
  const invite = str(fd, "invite").toUpperCase();
  const org = str(fd, "org");

  if (name.length < 2) return fail("Please enter your full name.");
  if (!EMAIL.test(email)) return fail("Enter a valid email address.");
  if (password.length < 8) return fail("Password must be at least 8 characters.");

  const count = (await one<{ c: number }>("SELECT COUNT(*) AS c FROM users"))?.c ?? 0;
  const first = count === 0;
  if (!first) {
    const s = await getSettings();
    if (!s.invite_code || invite !== s.invite_code.toUpperCase()) {
      return fail("That invite code isn't right. Ask your admin for the current one.");
    }
  }

  const hash = await bcrypt.hash(password, 10);
  const existing = await one<{ id: string; role: string; password_hash: string | null }>(
    "SELECT id, role, password_hash FROM users WHERE lower(email) = ?",
    [email]
  );

  let userId: string;
  if (existing) {
    if (existing.role === "staff") return fail("Extra food Items recipients only.");
    if (existing.password_hash) return fail("An account with this email already exists. Try signing in.");
    // admin pre-created this profile — let the person claim it
    userId = existing.id;
    await run("UPDATE users SET password_hash = ?, name = ?, phone = COALESCE(NULLIF(?, ''), phone) WHERE id = ?", [hash, name, phone, userId]);
  } else {
    userId = uid();
    const colors = Object.keys(AVATAR_COLORS);
    await run(
      "INSERT INTO users (id, name, email, phone, password_hash, role, color, active, created_at) VALUES (?,?,?,?,?,?,?,1,?)",
      [userId, name, email, phone || null, hash, first ? "admin" : "member", colors[Math.floor(Math.random() * colors.length)], now()]
    );
  }

  if (first) {
    await tx([
      { sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('org_name', ?)", args: [org || "Our Office"] },
      { sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('currency', 'PKR')" },
      { sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('country_code', '92')" },
      { sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('invite_code', ?)", args: [genCode()] },
    ]);
  }
  await tx([logStmt(userId, "member", `${name} joined the ledger`)]);
  await createSession(userId);
  return { ok: true, redirect: "/dashboard" };
}

export async function logoutAction(): Promise<Result> {
  await destroySession();
  return { ok: true, redirect: "/login" };
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export type NewEventPayload = Charges & {
  title: string;
  category: string;
  event_date: string;
  description: string;
  payment_note: string;
  split_mode: "equal" | "custom";
  total_amount: number;
  participants: { user_id: string; share: number; note: string }[];
};

export async function createEventAction(p: NewEventPayload): Promise<Result> {
  const user = await requireUser();
  const title = (p.title ?? "").trim();
  if (title.length < 2) return fail("Give the event a title.");
  if (!p.participants?.length) return fail("Pick at least one person.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.event_date)) return fail("Pick a valid date.");
  const category = ["food", "sports", "trip", "other"].includes(p.category) ? p.category : "other";

  if (![p.tax,p.delivery,p.extra].every(validAmount)) return fail("Enter whole, non-negative shared charges.");
  if (typeof p.recipients !== "string" || !["custom","equal"].includes(p.split_mode)) return fail("Check the event details.");
  if (!(await eligible(p.participants.map(x => x.user_id)))) return fail("Select active paying members.");
  let shares: number[];
  let total: number;
  if (p.split_mode === "equal") {
    total = p.total_amount;
    if (!validAmount(total)) return fail("Enter a valid base bill.");
    shares = distribute(total, p.participants.length);
  } else {
    shares = p.participants.map(x => x.share);
    if (!shares.every(validAmount)) return fail("Enter valid whole amounts for each base order.");
    total = shares.reduce((a, b) => a + b, 0);
  }

  total += p.tax + p.delivery + p.extra;
  if (!validAmount(total) || !total) return fail("Enter a valid event total.");
  const id = uid();
  const t = now();
  const s = await getSettings();
  const stmts = [
    {
      sql: `INSERT INTO events (id, title, description, category, event_date, total_amount, split_mode, status, payment_note, created_by, created_at)
            VALUES (?,?,?,?,?,?,?, 'open', ?, ?, ?)`,
      args: [id, title, p.description?.trim() || null, category, p.event_date, total, p.split_mode, p.payment_note?.trim() || null, user.id, t],
    },
    ...p.participants.map((x, i) => ({
      sql: "INSERT INTO event_participants (id, event_id, user_id, share, note, created_at) VALUES (?,?,?,?,?,?)",
      args: [uid(), id, x.user_id, shares[i], x.note?.trim() || null, t],
    })),
    saveCharges(id,p), ...rebalance(id),
    logStmt(user.id, "event", `${user.name} created “${title}” — ${moneyFmt(total, s.currency)} across ${p.participants.length} people`, id),
  ];
  await tx(stmts);
  return ok("Event created", { id, redirect: `/events/${id}` });
}

export async function updateEventAction(eventId: string, fd: FormData): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (!canManage(ev, user)) return fail("Only the organiser can edit this event.");
  const title = str(fd, "title");
  if (title.length < 2) return fail("Title is too short.");
  const category = str(fd, "category");
  const charges = { tax: Number(str(fd,"tax")), delivery: Number(str(fd,"delivery")), extra: Number(str(fd,"extra")), recipients: str(fd,"recipients") };
  if (![charges.tax,charges.delivery,charges.extra].every(validAmount)) return fail("Enter valid whole shared charges.");
  const base = ev.split_mode === "equal" ? Number(str(fd, "total_amount")) : 0;
  const total = ev.split_mode === "equal" ? base + charges.tax + charges.delivery + charges.extra : ev.total_amount;
  if (ev.split_mode === "equal" && (!validAmount(base) || !total)) return fail("Enter a valid base bill.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str(fd,"event_date"))) return fail("Pick a valid date.");
  if (charges.tax + charges.delivery + charges.extra && !(await one(
    "SELECT 1 FROM event_participants p JOIN users u ON u.id=p.user_id WHERE p.event_id=? AND u.role<>'staff'", [eventId])))
    return fail("Add a paying participant before entering shared charges.");
  await tx([
    { sql: "UPDATE events SET title=?, description=?, category=?, event_date=?, payment_note=?, total_amount=? WHERE id=?",
      args: [title,str(fd,"description"),category,str(fd,"event_date") || ev.event_date,str(fd,"payment_note"),total,eventId] },
    saveCharges(eventId, charges), ...rebalance(eventId),
    logStmt(user.id,"event",`${user.name} updated "${title}"`,eventId)
  ]);
  return ok("Event updated");
}

export async function setEventStatusAction(eventId: string, status: "open" | "closed"): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (!canManage(ev, user)) return fail("You can't change this event.");
  await run("UPDATE events SET status = ? WHERE id = ?", [status, eventId]);
  await tx([logStmt(user.id, "event", `${user.name} ${status === "closed" ? "closed" : "reopened"} “${ev.title}”`, eventId)]);
  return ok(status === "closed" ? "Event closed" : "Event reopened");
}

export async function setEventGuestSharing(eventId: string, enabled: boolean): Promise<Result> {
  if (!(await adminOnly())) return fail("Only admins can manage guest links.");
  if (enabled) {
    await run(
      `INSERT INTO event_guest_links(event_id, token)
       SELECT id, lower(hex(randomblob(32))) FROM events WHERE id = ?
       ON CONFLICT(event_id) DO NOTHING`,
      [eventId]
    );
    if (!(await one("SELECT 1 FROM event_guest_links WHERE event_id = ?", [eventId]))) return fail("Event not found.");
  } else {
    await run("DELETE FROM event_guest_links WHERE event_id = ?", [eventId]);
  }
  revalidatePath(`/events/${eventId}`);
  return { ok: true };
}

export async function deleteEventAction(eventId: string): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (!canManage(ev, user)) return fail("You can't delete this event.");
  if (await one("SELECT 1 FROM payments WHERE event_id = ? AND method = 'wallet' LIMIT 1", [eventId]))
    return fail("This event has wallet payment history. Close it to keep the ledger intact.");
  await tx([
    { sql: "DELETE FROM payments WHERE event_id = ?", args: [eventId] },
    { sql: "DELETE FROM event_participants WHERE event_id = ?", args: [eventId] },
    { sql: "DELETE FROM events WHERE id = ?", args: [eventId] },
    { sql: "UPDATE activity SET event_id = NULL WHERE event_id = ?", args: [eventId] },
    logStmt(user.id, "event", `${user.name} deleted “${ev.title}”`),
  ]);
  return ok("Event deleted", { redirect: "/events" });
}

export async function addParticipantsAction(eventId: string, fd: FormData): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (!canManage(ev, user)) return fail("Only the organiser can add people.");
  const ids = fd.getAll("user_id").map(String).filter(Boolean);
  if (!ids.length) return fail("Select at least one person.");
  if (!(await eligible(ids))) return fail("Select active paying members.");
  const share = ev.split_mode === "custom" ? Math.max(0, int(fd, "share") || 0) : 0;
  const t = now();
  await tx([
    ...ids.map((id) => ({
      sql: "INSERT OR IGNORE INTO event_participants (id, event_id, user_id, share, note, created_at) VALUES (?,?,?,?,NULL,?)",
      args: [uid(), eventId, id, share, t],
    })),
    ...rebalance(eventId),
    logStmt(user.id, "event", `${user.name} added ${ids.length} ${ids.length === 1 ? "person" : "people"} to “${ev.title}”`, eventId),
  ]);
  return ok(`Added ${ids.length} ${ids.length === 1 ? "person" : "people"}`);
}

export async function updateParticipantAction(participantId: string, fd: FormData): Promise<Result> {
  const user = await requireUser();
  const p = await one<{ id: string; event_id: string; user_id: string }>("SELECT id, event_id, user_id FROM event_participants WHERE id = ?", [participantId]);
  if (!p) return fail("Not found.");
  const ev = await loadEvent(p.event_id);
  if (!ev || !canManage(ev, user)) return fail("You can't edit this.");
  const note = str(fd, "note") || null;
  if (ev.split_mode === "custom") {
    const share = int(fd, "share");
    if (!(share >= 0)) return fail("Enter a valid amount.");
    await tx([
      { sql: "UPDATE participant_charges SET base=? WHERE participant_id=?", args: [share,participantId] },
      { sql: "UPDATE event_participants SET share=?, note=? WHERE id=?", args: [share,note,participantId] },
      ...rebalance(ev.id)
    ]);
  } else {
    await run("UPDATE event_participants SET note = ? WHERE id = ?", [note, participantId]);
  }
  return ok("Saved");
}

export async function removeParticipantAction(participantId: string): Promise<Result> {
  const user = await requireUser();
  const p = await one<{ id: string; event_id: string; user_id: string }>("SELECT id, event_id, user_id FROM event_participants WHERE id = ?", [participantId]);
  if (!p) return fail("Not found.");
  const ev = await loadEvent(p.event_id);
  if (!ev || !canManage(ev, user)) return fail("You can't remove people from this event.");
  if ((await paidBy(p.event_id, p.user_id)) !== 0) {
    return fail("This person has payments recorded. Refund or delete those payments first.");
  }
  const who = await one<{ name: string }>("SELECT name FROM users WHERE id = ?", [p.user_id]);
  await tx([
    { sql: "DELETE FROM event_participants WHERE id = ?", args: [participantId] },
    ...rebalance(ev.id),
    logStmt(user.id, "event", `${user.name} removed ${who?.name ?? "someone"} from “${ev.title}”`, ev.id),
  ]);
  return ok("Removed");
}

export async function joinEventAction(eventId: string): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (ev.status !== "open") return fail("This event is closed.");
  if (ev.split_mode !== "equal") return fail("Ask the organiser to add you to this event.");
  await tx([{ sql: "INSERT OR IGNORE INTO event_participants (id, event_id, user_id, share, note, created_at) VALUES (?,?,?,0,NULL,?)", args: [uid(), eventId, user.id, now()] }, ...rebalance(eventId), logStmt(user.id, "event", `${user.name} joined “${ev.title}”`, eventId)]);
  return ok("You're in!");
}

export async function leaveEventAction(eventId: string): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (ev.status !== "open") return fail("This event is closed.");
  if ((await paidBy(eventId, user.id)) !== 0) return fail("You've already paid — ask the organiser to refund you first.");
  await tx([{ sql: "DELETE FROM event_participants WHERE event_id = ? AND user_id = ?", args: [eventId, user.id] }, ...rebalance(eventId), logStmt(user.id, "event", `${user.name} left “${ev.title}”`, eventId)]);
  return ok("You've left the event");
}

/* ------------------------------------------------------------------ */
/* Payments                                                            */
/* ------------------------------------------------------------------ */

async function writePayments(stmts: Parameters<typeof tx>[0]) {
  try {
    await tx(stmts);
    return true;
  } catch (error) {
    if (String(error).includes("bill_balance_changed")) return false;
    throw error;
  }
}

export async function recordPaymentAction(eventId: string, userId: string, fd: FormData): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (!canManage(ev, user)) return fail("Only the organiser can record payments.");
  const part = await one<{ share: number; name: string }>(
    "SELECT p.share, u.name FROM event_participants p JOIN users u ON u.id = p.user_id WHERE p.event_id = ? AND p.user_id = ?",
    [eventId, userId]
  );
  if (!part) return fail("That person isn't part of this event.");
  const amount = int(fd, "amount");
  if (!amount || !Number.isFinite(amount)) return fail("Enter an amount.");
  const paid = await paidBy(eventId, userId);
  const remaining = part.share - paid;
  if (amount > 0 && amount > remaining) return fail(`That's more than the remaining ${remaining}. Enter ${remaining} or less.`);
  if (amount < 0) {
    const external = await one<{ total: number }>("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE event_id=? AND user_id=? AND method <> 'wallet'", [eventId, userId]);
    if (-amount > (external?.total ?? 0)) return fail("This exceeds the non-wallet payments. Refund wallet payments from the person's wallet.");
  }
  const method = ["cash", "bank", "mobile", "other"].includes(str(fd, "method")) ? str(fd, "method") : "cash";
  const s = await getSettings();
  const recorded = await writePayments([
    {
      sql: "INSERT INTO payments (id, event_id, user_id, amount, method, note, received_by, created_at) VALUES (?,?,?,?,?,?,?,?)",
      args: [uid(), eventId, userId, amount, method, str(fd, "note") || null, user.id, now()],
    },
    logStmt(
      user.id,
      amount > 0 ? "payment" : "refund",
      amount > 0
        ? `${part.name} paid ${moneyFmt(amount, s.currency)} for “${ev.title}”`
        : `${part.name} was refunded ${moneyFmt(-amount, s.currency)} for “${ev.title}”`,
      eventId
    ),
  ]);
  if (!recorded) return fail("The bill balance changed. Reopen the payment form to check the amount.");
  return ok(amount > 0 ? "Payment recorded" : "Refund recorded");
}

export async function markPaidAction(eventId: string, userId: string): Promise<Result> {
  const user = await requireUser();
  const ev = await loadEvent(eventId);
  if (!ev) return fail("Event not found.");
  if (!canManage(ev, user)) return fail("Only the organiser can record payments.");
  const part = await one<{ share: number; name: string }>(
    "SELECT p.share, u.name FROM event_participants p JOIN users u ON u.id = p.user_id WHERE p.event_id = ? AND p.user_id = ?",
    [eventId, userId]
  );
  if (!part) return fail("That person isn't part of this event.");
  const remaining = part.share - (await paidBy(eventId, userId));
  if (remaining <= 0) return fail("Already settled.");
  const s = await getSettings();
  const recorded = await writePayments([
    {
      sql: "INSERT INTO payments (id, event_id, user_id, amount, method, note, received_by, created_at) VALUES (?,?,?,?,?,?,?,?)",
      args: [uid(), eventId, userId, remaining, "cash", null, user.id, now()],
    },
    logStmt(user.id, "payment", `${part.name} paid ${moneyFmt(remaining, s.currency)} for “${ev.title}”`, eventId),
  ]);
  if (!recorded) return fail("The bill balance changed. Check the remaining amount.");
  return ok(`${part.name} marked as paid`);
}

export async function deletePaymentAction(paymentId: string): Promise<Result> {
  const user = await requireUser();
  const pay = await one<{ id: string; event_id: string; user_id: string; amount: number; method: string }>("SELECT id, event_id, user_id, amount, method FROM payments WHERE id = ?", [paymentId]);
  if (!pay) return fail("Payment not found.");
  const ev = await loadEvent(pay.event_id);
  if (!ev || !canManage(ev, user)) return fail("You can't delete this payment.");
  if (pay.method === "wallet") return fail("Refund this payment from the person's wallet.");
  const who = await one<{ name: string }>("SELECT name FROM users WHERE id = ?", [pay.user_id]);
  const s = await getSettings();
  await tx([
    { sql: "DELETE FROM payments WHERE id = ?", args: [paymentId] },
    logStmt(user.id, "payment", `${user.name} removed a ${moneyFmt(Math.abs(pay.amount), s.currency)} payment by ${who?.name ?? "someone"} on “${ev.title}”`, ev.id),
  ]);
  return ok("Payment removed");
}

/** Take one lump sum from a person and apply it to their oldest unpaid events first. */
export async function payBulkAction(userId: string, fd: FormData): Promise<Result> {
  const user = await requireUser();
  const amount = int(fd, "amount");
  if (!(amount > 0)) return fail("Enter an amount.");
  const method = ["cash", "bank", "mobile", "other"].includes(str(fd, "method")) ? str(fd, "method") : "cash";
  const note = str(fd, "note") || null;

  const lines = await query<{ event_id: string; title: string; remaining: number }>(
    `SELECT e.id AS event_id, e.title,
        p.share - COALESCE((SELECT SUM(amount) FROM payments y WHERE y.event_id = e.id AND y.user_id = p.user_id), 0) AS remaining
     FROM event_participants p JOIN events e ON e.id = p.event_id
     WHERE p.user_id = ? AND e.created_by = ?
     ORDER BY e.event_date ASC, e.created_at ASC`,
    [userId, user.id]
  );
  const open = lines.filter((l) => l.remaining > 0);
  const totalDue = open.reduce((s, l) => s + l.remaining, 0);
  if (!totalDue) return fail("Nothing to collect from this person.");
  if (amount > totalDue) return fail(`That's more than the ${totalDue} outstanding.`);

  const who = await one<{ name: string }>("SELECT name FROM users WHERE id = ?", [userId]);
  const s = await getSettings();
  let left = amount;
  const stmts: { sql: string; args: (string | number | null)[] }[] = [];
  for (const l of open) {
    if (left <= 0) break;
    const take = Math.min(left, l.remaining);
    left -= take;
    stmts.push({
      sql: "INSERT INTO payments (id, event_id, user_id, amount, method, note, received_by, created_at) VALUES (?,?,?,?,?,?,?,?)",
      args: [uid(), l.event_id, userId, take, method, note, user.id, now()],
    });
  }
  stmts.push(logStmt(user.id, "payment", `${who?.name ?? "Someone"} paid ${moneyFmt(amount, s.currency)} across ${stmts.length} ${stmts.length === 1 ? "event" : "events"}`));
  if (!(await writePayments(stmts))) return fail("The bill balances changed. Check the outstanding amount.");
  return ok(`Recorded ${moneyFmt(amount, s.currency)}`);
}

/* ------------------------------------------------------------------ */
/* Members & profile                                                   */
/* ------------------------------------------------------------------ */

async function adminOnly() {
  const u = await requireUser();
  return u.role === "admin" ? u : null;
}

async function adminCount() {
  return (await one<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE role='admin' AND active=1"))?.c ?? 0;
}

export async function addMemberAction(fd: FormData): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can add people.");
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (str(fd,"role") === "staff") return fail("Extra food Items in the Extra food Items field on the event.");
  const role = str(fd,"role") === "admin" ? "admin" : "member";
  if (name.length < 2) return fail("Enter a name.");
  if (email && !EMAIL.test(email)) return fail("That email doesn't look right.");
  if (password && !email) return fail("Add an email address to give this person a login.");
  if (password && password.length < 8) return fail("Password must be at least 8 characters.");
  if (email && (await one("SELECT id FROM users WHERE lower(email) = ?", [email]))) return fail("Someone already uses that email.");
  const colors = Object.keys(AVATAR_COLORS);
  const hash = password ? await bcrypt.hash(password, 10) : null;
  await tx([
    {
      sql: "INSERT INTO users (id, name, email, phone, password_hash, role, color, active, created_at) VALUES (?,?,?,?,?,?,?,1,?)",
      args: [uid(), name, email || null, str(fd, "phone") || null, hash, role, colors[Math.floor(Math.random() * colors.length)], now()],
    },
    logStmt(admin.id, "member", `${admin.name} added ${name}`),
  ]);
  return ok(`${name} added`);
}

export async function updateMemberAction(userId: string, fd: FormData): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can edit people.");
  const cur = await one<{ id: string; role: string; active: number; email: string | null }>("SELECT id, role, active, email FROM users WHERE id = ?", [userId]);
  if (!cur) return fail("Person not found.");
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const role = ["admin", "member", "staff"].includes(str(fd, "role")) ? str(fd, "role") : cur.role;
  if (role === "staff" && cur.role !== "staff") return fail("Mention Extra food Items on the event instead.");
  const active = fd.get("active") === "on" ? 1 : 0;
  if (name.length < 2) return fail("Enter a name.");
  if (email && !EMAIL.test(email)) return fail("That email doesn't look right.");
  if (email && email !== (cur.email ?? "").toLowerCase() && (await one("SELECT id FROM users WHERE lower(email) = ? AND id <> ?", [email, userId]))) return fail("Someone already uses that email.");
  if (cur.role === "admin" && (role !== "admin" || !active) && (await adminCount()) <= 1) return fail("You need at least one active admin.");
  if (userId === admin.id && !active) return fail("You can't deactivate yourself.");
  await run("UPDATE users SET name=?, email=?, phone=?, role=?, active=? WHERE id=?", [name, email || null, str(fd, "phone") || null, role, active, userId]);
  await tx([logStmt(admin.id, "member", `${admin.name} updated ${name}`)]);
  return ok("Saved");
}

export async function resetPasswordAction(userId: string, fd: FormData): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can do that.");
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return fail("Password must be at least 8 characters.");
  const u = await one<{ email: string | null; name: string }>("SELECT email, name FROM users WHERE id = ? AND role <> 'staff'", [userId]);
  if (!u) return fail("Person not found.");
  if (!u.email) return fail("Add an email address first — it's used to sign in.");
  await run("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(password, 10), userId]);
  await tx([logStmt(admin.id, "member", `${admin.name} set a new password for ${u.name}`)]);
  return ok("Password updated");
}

export async function deleteMemberAction(userId: string): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can do that.");
  if (userId === admin.id) return fail("You can't delete yourself.");
  const used = await one<{ c: number }>(
    "SELECT (SELECT COUNT(*) FROM event_participants WHERE user_id = ?) + (SELECT COUNT(*) FROM payments WHERE user_id = ?) + (SELECT COUNT(*) FROM wallet_entries WHERE user_id = ? OR actor_id = ?) AS c",
    [userId, userId, userId, userId]
  );
  if ((used?.c ?? 0) > 0 || await one("SELECT 1 FROM events WHERE created_by=? LIMIT 1",[userId])) return fail("This person has history. Deactivate them instead to keep the records intact.");
  const u = await one<{ name: string }>("SELECT name FROM users WHERE id = ?", [userId]);
  await tx([
    { sql: "DELETE FROM users WHERE id = ?", args: [userId] },
    logStmt(admin.id, "member", `${admin.name} removed ${u?.name ?? "a person"}`),
  ]);
  return ok("Person deleted", { redirect: "/members" });
}

export async function updateProfileAction(fd: FormData): Promise<Result> {
  const user = await requireUser();
  const name = str(fd, "name");
  if (name.length < 2) return fail("Enter your name.");
  const color = str(fd, "color");
  await run("UPDATE users SET name = ?, phone = ?, color = ? WHERE id = ?", [name, str(fd, "phone") || null, color in AVATAR_COLORS ? color : user.color, user.id]);
  return ok("Profile saved");
}

export async function changePasswordAction(fd: FormData): Promise<Result> {
  const user = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (next.length < 8) return fail("New password must be at least 8 characters.");
  const row = await one<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id = ?", [user.id]);
  if (!row?.password_hash || !(await bcrypt.compare(current, row.password_hash))) return fail("Your current password is incorrect.");
  await run("UPDATE users SET password_hash = ? WHERE id = ?", [await bcrypt.hash(next, 10), user.id]);
  return ok("Password changed");
}

export async function updateOrgAction(fd: FormData): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can change this.");
  const org = str(fd, "org_name") || "Our Office";
  const currency = str(fd, "currency").toUpperCase() || "PKR";
  const cc = str(fd, "country_code").replace(/\D/g, "") || "92";
  await tx([
    { sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('org_name', ?)", args: [org] },
    { sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('currency', ?)", args: [currency] },
    { sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('country_code', ?)", args: [cc] },
  ]);
  return ok("Settings saved");
}

export async function regenerateInviteAction(): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can do that.");
  await run("INSERT OR REPLACE INTO settings (key, value) VALUES ('invite_code', ?)", [genCode()]);
  return ok("New invite code created");
}

export async function whoAmI() {
  return getUser();
}

export async function payBillsFromWalletAction(userId: string, eventId: string | null, requestId: string, fd: FormData): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can pay bills from a wallet.");
  const amount = Number(str(fd, "amount"));
  if (!Number.isSafeInteger(amount) || amount <= 0) return fail("Enter a positive whole amount.");
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) return fail("Reopen the payment form and try again.");
  try {
    const result = await run(
      `INSERT INTO wallet_bill_requests(id,user_id,actor_id,event_id,amount,created_at)
       VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING`,
      [requestId, userId, admin.id, eventId, amount, now()]
    );
    if (!result.rowsAffected) return fail("This payment was already submitted. Check the payment history.");
  } catch (error) {
    const message = String(error);
    if (message.includes("insufficient_wallet_balance")) return fail("The wallet has insufficient funds.");
    if (message.includes("amount_exceeds_bill")) return fail("The amount exceeds the outstanding dues.");
    throw error;
  }
  return ok("Paid from wallet");
}

export async function recordWalletAction(userId: string, requestId: string, fd: FormData): Promise<Result> {
  const admin = await adminOnly();
  if (!admin) return fail("Only admins can change wallet balances.");
  const kind = str(fd, "kind");
  const value = Number(str(fd, "amount"));
  const note = str(fd, "note");
  const refundOf = kind === "refund" ? str(fd, "refundOf") : null;
  if (!/^[\da-f-]{36}$/i.test(requestId) || !["deposit", "deduction", "withdrawal", "refund"].includes(kind))
    return fail("Reopen the wallet form and try again.");
  if (!Number.isSafeInteger(value) || value <= 0) return fail("Enter a positive whole amount.");
  if (refundOf && await one(
    "SELECT 1 FROM payments p JOIN events e ON e.id=p.event_id WHERE p.id=? AND e.created_by<>?", [refundOf, admin.id]
  )) return fail("Only the event creator can refund this bill.");
  if (note.length > 200) return fail("Keep the note within 200 characters.");
  const amount = kind === "deduction" || kind === "withdrawal" ? -value : value;

  // Evaluate both limits inside the write so simultaneous submissions use the latest balance.
  const result = await run(
    `INSERT INTO wallet_entries (id, user_id, actor_id, kind, amount, refund_of, note, created_at)
     SELECT ?, id, ?, ?, ?, ?, ?, ? FROM users
     WHERE id = ? AND COALESCE((SELECT SUM(amount) FROM wallet_entries WHERE user_id = users.id), 0)
       + ? BETWEEN 0 AND 9007199254740991
     AND (? <> 'refund' OR EXISTS (
       SELECT 1 FROM wallet_entries d WHERE d.id = ? AND d.user_id = users.id AND d.kind = 'deduction'
       AND -d.amount - COALESCE((SELECT SUM(r.amount) FROM wallet_entries r WHERE r.refund_of = d.id), 0) >= ?
     )) ON CONFLICT(id) DO NOTHING`,
    [requestId, admin.id, kind, amount, refundOf, note, now(), userId, amount, kind, refundOf, value]
  );
  if (!result.rowsAffected) {
    const replay = await one("SELECT id FROM wallet_entries WHERE id=? AND user_id=? AND actor_id=? AND kind=? AND amount=? AND refund_of IS ? AND note=?",
      [requestId, userId, admin.id, kind, amount, refundOf, note]);
    if (!replay) return fail(kind === "refund" ? "Check the amount still available to refund." : "Check the available balance and try again.");
  }
  return ok("Wallet transaction recorded");
}
