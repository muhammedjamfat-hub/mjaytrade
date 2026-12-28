# MJAYTRADE

Mobile-first trading product by Muhammed — original MJAYTRADE branding and artwork.
This repository is the standalone codebase for GitHub + Vercel. The Muse Space
(`trading-app`) is the living prototype; features are ported here per
[`docs/MIGRATION.md`](docs/MIGRATION.md) so the final UI port happens once, after
Gold + indicators + admin land in the Space.

## Status — read this first

- **Demo / in-app funds only.** MJAY Real is $0 and locked. Real-money deposits and
  trading activate only after: business registration → trading licence or
  white-label broker partner → written payment-gateway approval for the trading
  merchant category → KYC/AML → segregated client-money accounts → test-mode
  payments/webhooks/reconciliation. See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
- **Real prices, honestly labelled.** Kraken (crypto + major FX), TrueFX
  (USD/JPY, EUR/JPY, EUR/CHF, USD/CHF), Gold API metals (XAU/XAG/XPD/XPT),
  Yahoo Finance delayed quotes (stocks/indices/Brent/exotic crosses, labelled
  DELAYED with age). WTI and XAG/EUR have no reliable feed: shown as ⊘ N/A and
  untradable. Nothing is labelled OTC. Stale/offline feeds pause trading;
  settlement waits for a real price — prices are never invented.
- **No profit guarantees.** Signals are transparent indicator votes with reasons.
- MJAY Gold (G) is in-app currency, not cash, and not withdrawable as money.

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript (strict)
- Tailwind CSS 3
- Vitest unit tests for the core library

## Run locally

```bash
npm install
cp .env.example .env.local   # no keys needed for public price feeds
npm run dev                  # http://localhost:3000
```

## Verify

```bash
npm run typecheck
npm test
npm run build
```

## Layout

```
src/
  app/
    page.tsx            Mobile trading shell (asset picker, live chart, BUY/SELL)
    admin/page.tsx      Admin dashboard scaffold (needs server auth in production)
    api/prices/route.ts Kraken public ticker/OHLC proxy (no API keys)
  lib/
    assets.ts           Asset catalog: categories, payouts, feed mapping
    feeds.ts            Feed endpoints, freshness + market-closed rules
    indicators.ts       SMA/EMA/RSI/MACD/Bollinger/Stochastic/AO/ADX/SAR/
                        Alligator/Fractals/Chaos Bands/Ichimoku/VWAP
    signals.ts          Transparent indicator-vote signal engine
    trades.ts           Trade types, settlement, validation, stats
    *.test.ts           Vitest suites
docs/
  DEPLOYMENT.md         GitHub → Vercel, env vars, DB/auth/payments roadmap
  MIGRATION.md          Space → repo feature-parity checklist
```

## Deploy

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for the exact commands:
create a (private) GitHub repo, push, import into Vercel, set env vars,
attach a custom domain.
