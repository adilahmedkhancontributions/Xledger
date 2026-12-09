// Creates the tables in your Turso database. Safe to run any number of times.
// Usage:  npm run db:init   (reads .env.local if present)
import { createClient } from "@libsql/client/web";
import { readFileSync, existsSync } from "node:fs";

for (const f of [".env.local", ".env"]) {
  if (existsSync(f)) {
    for (const line of readFileSync(f, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const url = (process.env.TURSO_DATABASE_URL || "").replace(/^libsql:\/\//, "https://");
if (!url) {
  console.error("TURSO_DATABASE_URL is missing");
  process.exit(1);
}

const src = readFileSync(new URL("../lib/db.ts", import.meta.url), "utf8");
const block = src.slice(src.indexOf("export const SCHEMA"), src.indexOf("type Store"));
const stmts = [...block.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
await client.batch(stmts, "write");
console.log(`✓ Database ready (${stmts.length} statements applied)`);
