import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createClient } from "@libsql/client";
import { rebalance } from "../lib/event-charges.ts";

test("shared charges reconcile after edits and preserve custom orders and payments", async () => {
  const db = createClient({ url: "file::memory:" });
  try {
    const src = readFileSync(new URL("../lib/db.ts", import.meta.url), "utf8");
    const schema = src.slice(src.indexOf("export const SCHEMA"), src.indexOf("type Store"));
    await db.batch([...schema.matchAll(/`([^`]+)`/g)].map(match => match[1]), "write");
    for (const [id, role] of [["a","member"], ["b","admin"], ["c","member"], ["staff","staff"]]) {
      await db.execute({sql:"INSERT INTO users(id,name,role,created_at) VALUES (?,?,?,'today')",args:[id,id,role]});
    }
    await db.execute("INSERT INTO events(id,title,event_date,split_mode,total_amount,created_by,created_at) VALUES ('e','Lunch','2026-12-09','custom',140,'a','today')");
    const add = (id, base) => db.execute({sql:"INSERT INTO event_participants VALUES (?,'e',?,?,NULL,'today')",args:[id,id,base]});
    await add("a",100);
    await add("b",40);
    await db.execute("INSERT INTO event_charges VALUES ('e',5,7,9,'Ali: lunch')");
    const refresh = () => db.batch(rebalance("e"), "write");
    const amounts = async () => (await db.execute("SELECT base,tax,delivery,extra,share FROM event_participants JOIN participant_charges ON participant_id=id ORDER BY event_participants.rowid")).rows.map(row => Array.from(row));
    await refresh();
    assert.deepEqual(await amounts(), [[100,3,3,5,111],[40,2,4,4,50]]);
    await db.execute("INSERT INTO payments VALUES ('p','e','b',25,'cash',NULL,'a','today')");
    await add("c",10);
    await refresh();
    await refresh();
    assert.deepEqual(await amounts(), [[100,2,2,3,107],[40,2,2,3,47],[10,1,3,3,17]]);
    assert.equal((await db.execute("SELECT total_amount FROM events")).rows[0][0],171);
    await db.execute("DELETE FROM event_participants WHERE id='c'");
    await db.execute("UPDATE events SET split_mode='equal',total_amount=121");
    await refresh();
    assert.deepEqual(await amounts(), [[50,3,3,5,61],[50,2,4,4,60]]);
    assert.equal((await db.execute("SELECT SUM(amount) FROM payments")).rows[0][0],25);

    // Older events can include a staff participant with a historical base order.
    await add("staff",0);
    await refresh();
    assert.deepEqual((await amounts())[2], [33,0,0,0,33]);

    await db.execute("INSERT INTO wallet_entries VALUES ('fund','b','b','deposit',50,NULL,'','today')");
    await assert.rejects(db.execute("INSERT INTO wallet_bill_requests VALUES ('outside','b','b',NULL,10,'today')"), /amount_exceeds_bill/);
  } finally {
    db.close();
  }
});
