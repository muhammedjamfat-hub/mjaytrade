# MJAYTRADE — Space → Repo Migration Checklist

The Muse Space (`trading-app`) is the living prototype. This repo is the
standalone Next.js codebase for GitHub/Vercel. The final UI port happens
**once**, after Gold + extended indicators + admin land in the Space, so we
don't port a moving target twice.

Legend: ✅ done in repo · 🟡 scaffold (real but partial) · ⬜ todo (port from Space)

## Core library (`src/lib/`)

| Feature | Status | Notes |
|---|---|---|
| Asset catalog (5 categories, payouts, N/A) | ✅ | `assets.ts`, matches Space catalog incl. WTI/XAG-EUR ⊘ N/A |
| Feed endpoints + freshness/market-closed rules | ✅ | `feeds.ts` — LIVE/DELAYED/OFFLINE/N/A, Fri 22:00–Sun 22:00 UTC closure |
| Indicators: SMA, EMA, RSI, MACD, Bollinger, Stochastic, AO, ADX, SAR | ✅ | `indicators.ts`, unit-tested |
| Indicators: Alligator, Fractals, Chaos Bands, Ichimoku, VWAP | ✅ | `indicators.ts`, unit-tested |
| Signal engine (transparent indicator votes) | ✅ | `signals.ts`, no profit guarantees / fake social proof |
| Trade settlement (win/loss/tie, payout, validation, stats) | ✅ | `trades.ts`, unit-tested |
| Kraken ticker + OHLC proxy | ✅ | `src/app/api/prices/route.ts`, no keys needed |
| TrueFX adapter (USD/JPY, EUR/JPY, EUR/CHF, USD/CHF) | ⬜ | Endpoint documented in `feeds.ts`; add server adapter |
| Metals adapter (XAU/XAG/XPD/XPT) | ⬜ | Endpoint documented; add server adapter |
| Yahoo delayed adapter (stocks/indices/Brent/exotics) | ⬜ | Endpoint documented; label DELAYED + age |

## Trading UI (`/`)

| Feature | Status | Notes |
|---|---|---|
| Mobile shell, MJAYTRADE branding, dark theme | 🟡 | Scaffold layout; full Space look ports later |
| Asset picker: categories, search, favorites, payout/N/A | ✅ | Favorites persist in localStorage |
| Live price + status badge + age | ✅ | Kraken assets; other feeds after adapters land |
| Candlestick chart (real 1m candles) | 🟡 | SVG candles for Kraken assets; full chart (axes, price pill, terrain backdrop, timeframes, line/area) ⬜ |
| Indicator overlays on chart + manager sheet | ⬜ | Math is done; drawing + toggles/period editing port from Space |
| Time/Amount card, BUY/SELL with payout % | ✅ | Demo settlement against fresh real quote |
| Pending Trades / Express Trades | ⬜ | Port from Space |
| Insights screen + Copy Insight | 🟡 | Signal engine done; Insights UI + settings ⬜ |
| Modes: Classic / Pro / AI Trader / Dynamic | ⬜ | Port from Space |
| Bottom nav (Trades, Insights, Classic, Social, More) | ⬜ | Port from Space |
| More/profile sheet + sub-panels | ⬜ | Port from Space |
| Quick top-up modal (planned methods, activation route) | ⬜ | No payment collection, ever, pre-activation |
| Deposit-methods plan screen | 🟡 | In `/admin` Deposits tab + DEPLOYMENT.md; user-facing screen ⬜ |

## Accounts & economy

| Feature | Status | Notes |
|---|---|---|
| MJAY Demo ($10,000, persisted) | 🟡 | localStorage now; server ledger with DB |
| MJAY Real ($0, locked, activation explanation) | 🟡 | Documented; UI port from Space |
| MJAY Gold (G balance, gold theme, 92% payout boost) | ⬜ | Port after Space Gold build lands |
| Gold Top-Up (bags / gem exchange / sell items) | ⬜ | Bags stay planned until activation |
| Gems + Market/inventory earning & selling | ⬜ | Deterministic awards, persisted |
| Forex MT5/MT4/Shares demo accounts | ⬜ | In-app demo only — no MetaTrader server claims |
| My Safe transfers | ⬜ | Port from Space |

## Admin (`/admin`)

| Feature | Status | Notes |
|---|---|---|
| Overview + activation checklist | 🟡 | Honest empty states; no fake users/revenue |
| Trades ledger view | 🟡 | Empty state until DB; then open/settled + pause/void |
| Asset/payout controls | 🟡 | Local edits + audit entries; server config later |
| Feed health | 🟡 | Live Kraken check; per-feed status after adapters |
| Economy (Gold/gems/Market) | 🟡 | Rates/bags shown; server ledger later |
| Deposit queue (planned state) | 🟡 | All rails "Planned — not live" |
| Audit log | 🟡 | Local scaffold log; append-only server log later |
| Server auth + admin roles | ⬜ | **Required before production admin use** |

## Platform

| Feature | Status | Notes |
|---|---|---|
| Next.js + TS + Tailwind scaffold | ✅ | Builds on Vercel with zero env vars |
| CI (typecheck/test/build) | ✅ | `.github/workflows/ci.yml` |
| Database (Neon/Supabase + Prisma) | ⬜ | See DEPLOYMENT.md §7 |
| Auth (Auth.js/Clerk) + 2FA for admins | ⬜ | See DEPLOYMENT.md §7 |
| Payments (Paystack/Flutterwave) | ⬜ | **Gated**: licensing, KYC/AML, gateway approval first |
| KYC/AML provider | ⬜ | Gated with payments |
| Custom domain | ⬜ | Vercel Domains settings, see DEPLOYMENT.md §5 |

## Porting order (once Space Gold + indicators + admin land)

1. Feed adapters (TrueFX/metals/Yahoo) + server-side quote cache
2. Full chart + indicator overlays/manager
3. Bottom nav, modes, More/profile, Insights, Pending/Express
4. Accounts (Gold, MT4/MT5/Shares demo, My Safe) + Gold Top-Up/gems/Market
5. Database + auth; move balances/trades/settlement server-side
6. Admin auth + server-backed controls/audit
7. Only then: payments/KYC behind the activation gates
