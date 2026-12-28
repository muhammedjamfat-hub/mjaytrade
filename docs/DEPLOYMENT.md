# MJAYTRADE — GitHub & Vercel Deployment Guide

This repo is push-ready. Nothing in it contains secrets, and the public price
feeds (Kraken / TrueFX / Gold API / Yahoo delayed) need no API keys, so the
first Vercel deploy works with zero env vars.

> **Real-money gate:** deploying this site does **not** activate real deposits
> or real trading. That requires licensing or a white-label broker partner,
> KYC/AML, written payment-gateway approval for the trading category, and
> segregated client-money accounts (checklist at the end of this doc).

---

## 1. Create the GitHub repo

Muhammed chose a **private** repo and will create it himself and send the name.

1. Go to <https://github.com/new>
2. Repository name: e.g. `mjaytrade`
3. Visibility: **Private**
4. Do **not** add a README/.gitignore/license (this repo already has them)
5. Click **Create repository** and copy the repo URL, e.g.
   `https://github.com/<your-username>/mjaytrade.git`

## 2. Push this code

From inside the unzipped `mjaytrade/` folder:

```bash
cd mjaytrade

# one-time: tell git who you are (use your own name/email)
git config --global user.name "Your Name"
git config --global user.email "you@example.com"

git init
git branch -M main
git add .
git commit -m "MJAYTRADE: Next.js trading app scaffold, indicators, admin, docs"
git remote add origin https://github.com/<your-username>/mjaytrade.git
git push -u origin main
```

If git was already initialized for you, skip `git init` and just commit + push.
Never commit `.env.local` — `.gitignore` already excludes it.

## 3. Import into Vercel

1. Go to <https://vercel.com/new> and sign in (GitHub login is easiest).
2. **Import** the private `mjaytrade` repository (grant Vercel access to it if asked).
3. Framework preset: **Next.js** (auto-detected; `vercel.json` also declares it).
4. Root directory: `./` (the repo root).
5. Build command `npm run build`, install command `npm install` (defaults).
6. Click **Deploy**. First deploy needs no env vars.

Every push to `main` then deploys to **production**; every push to another
branch / pull request gets a **preview** deployment with its own URL — use
previews to review changes before they reach users.

## 4. Environment variables

Set these in **Vercel → Project → Settings → Environment Variables**
(and locally in `.env.local`, copied from `.env.example`).

| Variable | Needed now? | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_NAME` | Optional | Display name (`MJAYTRADE`) |
| `NEXT_PUBLIC_APP_URL` | Optional | Canonical site URL |
| `DATABASE_URL` / `DIRECT_URL` | Later | Postgres (Neon/Supabase) via Prisma |
| `AUTH_SECRET` / `AUTH_URL` | Later | Auth.js session signing |
| `ADMIN_EMAILS` | Later | Server-side admin allow-list |
| `PAYSTACK_SECRET_KEY` / `PAYSTACK_PUBLIC_KEY` | **Not yet** | Only after licensing + gateway approval |
| `FLUTTERWAVE_SECRET_KEY` / `FLUTTERWAVE_PUBLIC_KEY` | **Not yet** | Only after licensing + gateway approval |
| `PAYMENT_WEBHOOK_SECRET` | **Not yet** | Verify payment webhooks |
| `KYC_PROVIDER_API_KEY` | **Not yet** | KYC/AML provider |

Rules: secrets live only in Vercel env vars / `.env.local`, never in git.
`NEXT_PUBLIC_*` values are visible in the browser — never put a secret there.

## 5. Custom domain

1. **Vercel → Project → Settings → Domains → Add** (e.g. `app.mjaytrade.com`).
2. Add the DNS record Vercel shows you at your registrar (usually a `CNAME`
   to `cname.vercel-dns.com`, or an `A` record for the apex domain).
3. Wait for DNS to verify; Vercel issues the HTTPS certificate automatically.

## 6. Local development

```bash
npm install
cp .env.example .env.local
npm run dev          # http://localhost:3000  (admin at /admin)
npm run typecheck    # TypeScript strict check
npm test             # Vitest unit tests (indicators, feeds, settlement, signals)
npm run build        # production build, same as Vercel runs
```

CI (`.github/workflows/ci.yml`) runs install → typecheck → test → build on
every push and pull request.

## 7. Next steps: database, auth, admin security

The scaffold keeps demo state in the browser. Before real users:

1. **Database** — create a Postgres database on **Neon** or **Supabase**
   (both have free tiers and work well with Vercel). Add Prisma:
   `npm install prisma @prisma/client`, `npx prisma init`, model `User`,
   `Account` (demo/gold/real), `Trade`, `LedgerEntry`, `AuditLog`, then
   `npx prisma migrate dev`. Put the connection string in `DATABASE_URL`.
   All balances/trades/settlement then move server-side — the browser must
   never be trusted with money, even demo money, once accounts exist.
2. **Auth** — add **Auth.js (NextAuth)** or **Clerk**. Store passwords only
   via the auth provider; add email verification and 2FA for admins.
3. **Admin** — `/admin` is currently an unauthenticated scaffold. In
   production it must check the server session + admin role on every page
   and API route, and every control (payout changes, pauses, voids) must
   write an append-only audit log entry.
4. **Price feeds** — move polling server-side (cache + rate-limit), add
   TrueFX/metals/Yahoo adapters beside the Kraken proxy in
   `src/app/api/prices/route.ts`, and keep the honesty rules in
   `src/lib/feeds.ts` (LIVE/DELAYED/OFFLINE/N/A, stale = paused, no OTC).

## 8. Payments & real-money activation (do not skip)

Planned rails (all currently **planned, not live**):

| Rail | Route |
|---|---|
| Bank Transfer (NGN) | Dynamic virtual accounts, webhook-confirmed (recommended primary rail for Nigeria) |
| Card (Verve/Visa/Mastercard) | Paystack / Flutterwave **hosted checkout** — never collect card fields in-app |
| USSD | Via the payment gateway |
| Mobile money / OPay / PalmPay | Where the gateway supports it |
| Crypto USDT (TRC20/BEP20) | Licensed processor + AML screening |
| International cards (USD) | Flutterwave, for diaspora users |

Activation order:

1. Business registration
2. Trading licence **or** white-label broker partner — get Nigerian legal
   advice on SEC/CBN requirements for this product category
3. **Written** payment-gateway approval for the trading merchant category
   (gateways restrict this category; approval is not automatic)
4. KYC/AML provider integrated (identity, sanctions/PEP screening)
5. Segregated client-money accounts (client funds ≠ operating funds)
6. Deposit/withdrawal limits, fees, responsible-trading tools, risk
   disclosures, withdrawal-to-source rules
7. Test-mode integration: hosted checkout, **webhook signature verification**,
   idempotent crediting, daily reconciliation, refund/chargeback handling
8. Go live — only then add live payment keys to Vercel env vars

Webhook notes for when you get there: verify the provider signature on every
event, treat webhooks (not browser redirects) as the source of truth for
crediting deposits, make handlers idempotent (providers retry), and log every
event to the audit ledger.
