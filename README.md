# MJAYTRADE v2

Pocket Option-style **mobile trading app** under Muhammed's own MJAYTRADE branding —
full-screen dark chart, Time/Amount BUY/SELL card, bottom nav, asset picker,
Insights, Gold account/gems/Market, accounts sheet, and an admin dashboard.
This v2 replaces the v1 scaffold UI so the deployed site matches the app built
in chat. Original artwork/icons only; no third-party logos or copied assets.

## Run locally
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (indicators, Kraken key fix, settlement, signals)
npm run typecheck
npm run build
```

## How it works
- **Prices (real, no API keys)** via `/api/prices?asset=EURUSD`:
  Kraken live (crypto + major FX), TrueFX (USD/JPY, EUR/JPY, EUR/CHF, USD/CHF),
  Gold API/metals (gold/silver/palladium/platinum), Yahoo Finance **DELAYED**
  (stocks/indices/Brent/exotic crosses). WTI & XAG/EUR show ⊘ N/A and cannot be
  traded. Nothing is labelled OTC; stale/offline feeds pause trading and prices
  are never invented. Forex/gold closed Fri 22:00–Sun 22:00 UTC; crypto 24/7.
- **Indicators** genuinely computed from chart candles: Alligator, Fractals,
  Fractal Chaos Bands, MA, EMA, Bollinger, Ichimoku, Parabolic SAR, VWAP,
  RSI/MACD/Stochastic/AO/ADX oscillator panel, transparent signal votes.
- **Accounts**: MJAY Real $0 (not activated), MJAY Gold (in-app G currency,
  92% payout), MJAY Demo $10,000, Forex MT5/MT4/Shares Real+Demo, My Safe.
  Balances/trades/history persist in **localStorage** for this stage —
  production needs a database + auth (see docs/DEPLOYMENT.md).
- **Admin** at `/admin` (also More → Admin Dashboard): local PIN gate,
  overview, trades cancel/refund, asset/payout controls that affect the trader
  UI, limits, maintenance banner, feed health, Gold/gem grants, audit log.
  Production must add server-side auth before real users/money.
- **Real deposits are not live**: licensing/white-label broker, KYC/AML,
  written payment-gateway category approval and segregated client money come
  first. Deposit rails (NGN bank transfer, card/USSD/mobile money via
  Paystack/Flutterwave hosted checkout, USDT, international cards) are planned
  in-app; no payment/bank/card details are collected anywhere.

## Deploy
See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — push to
`muhammedjamfat-hub/MJTRAD`, Vercel auto-redeploys.
Feature parity vs the chat app: [docs/MIGRATION.md](docs/MIGRATION.md).
