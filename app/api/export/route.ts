import { NextRequest } from "next/server";
import { getUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getMembers, getPayments } from "@/lib/queries";

export const dynamic = "force-dynamic";

const esc = (v: unknown) => {
  const s = String(v ?? "");
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // neutralise spreadsheet formulas
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
const csv = (rows: unknown[][]) => rows.map((r) => r.map(esc).join(",")).join("\n");

export async function GET(req: NextRequest) {
  const user = await getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const type = req.nextUrl.searchParams.get("type") ?? "payments";
  let body = "";
  if (type === "dues") {
    const m = await getMembers();
    body = csv([["Name", "Role", "Phone", "Total billed", "Paid", "Outstanding"], ...m.map((x) => [x.name, x.role, x.phone, x.owed, x.paid, Math.max(x.balance, 0)])]);
  } else if (type === "events") {
    const rows = await query<any>("SELECT title, category, event_date, split_mode, status, total_amount FROM events ORDER BY event_date DESC");
    body = csv([["Title", "Category", "Date", "Split", "Status", "Total"], ...rows.map((r) => [r.title, r.category, r.event_date, r.split_mode, r.status, r.total_amount])]);
  } else {
    const p = await getPayments({ limit: 10000 });
    body = csv([["Date", "Person", "Event", "Amount", "Method", "Note", "Received by"], ...p.map((x) => [x.created_at, x.user_name, x.event_title, x.amount, x.method, x.note, x.received_by_name])]);
  }
  return new Response("\uFEFF" + body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="xledger-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
