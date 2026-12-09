# XLedger

Office dues, group orders and trips — who paid, who didn't, with full history.
Next.js 15 (App Router) · Turso (libSQL) · Tailwind · Apple-style UI (light/dark, mobile tab bar, installable PWA).

## Features
- Email + password accounts (signed, httpOnly session cookie). The first account becomes **Admin**; everyone else joins with an **invite code**.
- Roles: Admin, Member, Office Boy. People can exist **without a login** (handy for office staff) and still be added to events.
- Events (Food / Sports / Trip / Other): equal split or per-person amounts, a note per person ("Zinger burger"), "how to pay" instructions, open/closed, self-service "I'm in / Leave".
- Payments: mark paid, partial payments, refunds, method (cash / bank / wallet), audit trail, delete a mistaken entry.
- "Collect payment": take a lump sum from a person and it is applied to their oldest unpaid events first.
- Dues board ("who hasn't paid"), per-person statements, WhatsApp reminder messages (or copy to clipboard), CSV export.
- Dashboard: outstanding total, collection progress, spending by category, monthly collections, activity feed.
- Settings: profile + avatar colour, password, theme, organisation name, currency, WhatsApp country code, invite code.

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
```
Tables are created automatically on the first request (`npm run db:init` does the same from the CLI).
For offline development you can set `TURSO_DATABASE_URL=file:local.db`.

## Deploy to Vercel
1. Push this folder to a Git repo (or run `npx vercel`).
2. In Vercel → Project → Settings → Environment Variables add:
   - `TURSO_DATABASE_URL`
   - `TURSO_AUTH_TOKEN`
   - `AUTH_SECRET` (a long random string, e.g. `openssl rand -base64 32`)
3. Deploy, open the site and click **Create an account**. You become the admin, and your invite code is in Settings.

`vercel.json` pins functions to Mumbai (`bom1`), next to an `aws-ap-south-1` Turso database.

## Notes
- Amounts are whole currency units (no decimals).
- Never commit `.env.local` (it is already in `.gitignore`).
