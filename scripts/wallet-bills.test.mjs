import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createClient } from "@libsql/client";

test("wallet-funded bills settle and refund both ledgers atomically", async () => {
  const db = createClient({ url: "file::memory:" });
  try {
    const src = readFileSync(new URL("../lib/db.ts", import.meta.url), "utf8");
    const block = src.slice(src.indexOf("export const SCHEMA"), src.indexOf("type Store"));
    await db.batch([...block.matchAll(/`([^`]+)`/g)].map(match => match[1]), "write");
    await db.execute("INSERT INTO users(id,name,role,created_at) VALUES ('u','Taylor','admin','2026-01-01')");
    for (const [id, date, share] of [["a","2026-01-01",100], ["b","2026-02-01",63]]) {
      await db.execute({sql:"INSERT INTO events(id,title,event_date,created_by,created_at) VALUES (?,?,?,'u',?)",args:[id,id,date,date]});
      await db.execute({sql:"INSERT INTO event_participants(id,event_id,user_id,share,created_at) VALUES (?,?,'u',?,?)",args:[id,id,share,date]});
    }
    await db.execute("INSERT INTO wallet_entries VALUES ('deposit','u','u','deposit',337,NULL,'','today')");
    const pay = (id, event, amount) => db.execute({
      sql: "INSERT INTO wallet_bill_requests VALUES (?,'u','u',?,?,'today') ON CONFLICT(id) DO NOTHING",
      args: [id,event,amount],
    });
    const sum = async sql => (await db.execute(sql)).rows[0][0];
    const balance = () => sum("SELECT SUM(amount) FROM wallet_entries");
    const paid = () => sum("SELECT SUM(amount) FROM payments");
    await assert.rejects(pay("excess", null, 164), /amount_exceeds_bill/);
    await assert.rejects(pay("empty", "missing", 1), /amount_exceeds_bill/);
    await assert.rejects(pay("overdraft", null, 338), /insufficient_wallet_balance/);
    await pay("specific", "b", 13);
    await pay("bulk", null, 125);
    await pay("bulk", null, 125);
    assert.equal(await balance(), 199);
    assert.equal(await paid(), 138);
    assert.equal(await sum("SELECT SUM(amount) FROM payments WHERE event_id='a'"), 100);
    await pay("finish", null, 25);
    assert.equal(await balance(), 174);
    assert.equal(await paid(), 163);
    await assert.rejects(pay("settled", null, 1), /amount_exceeds_bill/);
    await db.execute("INSERT INTO wallet_entries SELECT 'refund','u','u','refund',20,id,'','today' FROM payments WHERE event_id='a' AND amount=100");
    assert.equal(await balance(), 194);
    assert.equal(await paid(), 143);
    await assert.rejects(db.execute("DELETE FROM payments WHERE method='wallet'"), /wallet_payment_history/);
    assert.equal(await sum("SELECT COUNT(*) FROM wallet_bill_requests"), 3);
  } finally {
    db.close();
  }
});
