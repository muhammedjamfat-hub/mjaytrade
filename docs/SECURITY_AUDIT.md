# MJAYTRADE — Engineering, Security & Production Readiness Audit
Date: 2026-12-31 · Live: https://mjaytrade.vercel.app/ · Repo: muhammedjamfat-hub/mjaytrade (public)

## Architecture as audited
Next.js 15 App Router (React 19, TS). One server route: `GET /api/prices` proxying
Kraken / TrueFX / Gold API / Yahoo Finance. **No database, no server auth, no payment
integration, no WebSocket.** Accounts, balances, trades, admin state live in browser
localStorage (`src/lib/store.ts`). Admin (`/admin`) is gated by a local PIN hash.
Real-money deposit/withdrawal are UI only — no payment details are collected.

## Confirmed findings
| # | Severity | Finding | Evidence |
|---|----------|---------|----------|
| 1 | CRITICAL (for real money) | Wallet balances & trade settlement are client-side; a user can edit localStorage to inflate demo/Gold balances and alter outcomes. Acceptable for demo only. | `src/lib/store.ts`, `src/app/page.tsx` settlement loop |
| 2 | CRITICAL (for real money) | Auth is local-only (name/email in localStorage, password never verified server-side); no sessions, MFA, or authorization. | `AuthScreen` in `src/app/page.tsx` |
| 3 | HIGH | Admin gate is a local PIN hash; anyone with device access can reset state and set a new PIN. Admin actions affect only that device. | `src/app/admin/page.tsx` |
| 4 | HIGH | No immutable ledger, idempotency, webhook verification, or server trade engine — none exist yet; required before deposits. | absence in `src/` |
| 5 | MEDIUM | `/api/prices` had no input allowlist or rate limiting (unknown asset silently fell back to EUR/USD). | `src/app/api/prices/route.ts` — FIXED |
| 6 | MEDIUM | No security headers (CSP, frame, HSTS, etc.); `X-Powered-By` exposed. | `next.config.ts` — FIXED |
| 7 | MEDIUM | Public GitHub repo; broad-scope classic PATs ("MJTRAD", "MJAY trade 1") added 2026-12-28 still unconfirmed narrowed. | GitHub notification emails |
| 8 | LOW | CI workflow is stale v1; GitHub CI fails on every push (noise, hides real failures). | `.github/workflows/ci.yml` |
| 9 | LOW | Emoji/internal migration text in admin UI. | `src/app/admin/page.tsx` — FIXED |

No SQL injection surface (no DB), no `dangerouslySetInnerHTML`/`eval`, no secrets in
frontend code (only env-var *names* in admin docs), React escaping covers XSS basics.

## Fixes implemented 2026-12-31
- Security headers on all routes: CSP (`frame-ancestors 'none'`, `object-src 'none'`,
  self-only connect), HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy,
  Permissions-Policy, COOP; `poweredByHeader: false`.
- `/api/prices`: strict asset allowlist (400 on unknown/malformed), per-IP rate limit
  240/min (429 + Retry-After), `Cache-Control: no-store`, no internal error leakage.
- Admin UI cleaned; audit log retained.

## Tests
- `npm run build` + existing unit tests (`src/lib/lib.test.ts`).
- Live checks: headers present; unknown asset → 400; valid asset → live quote.

## Production readiness verdict
**Demo/MVP: ready. Real-money: NOT ready.** Before real deposits, in order:
1. Database (Neon/Supabase + Prisma) with row-level security; server-side balances.
2. Server auth (Auth.js/Clerk), secure sessions, admin MFA + role checks.
3. Server trade execution/settlement from trusted feeds; stale-price rejection;
   double-settlement protection; server-controlled expiry.
4. Immutable double-entry ledger + idempotency keys on every financial operation.
5. Payment gateway approval for trading category, webhook signature verification,
   KYC/AML provider, segregated client money, Nigerian SEC/CBN legal advice.
6. Vercel Firewall rate limiting, audit-log shipping, backups + restore drills,
   dependency scanning in CI, narrow/revoke broad GitHub PATs, fix CI workflow.
