# Migration parity — chat app (Space) → this repo (v2)

## ✅ Ported in v2
- Full-screen mobile chart: terrain backdrop, price/time axes, current-price
  pill + dashed lines, high/low labels, live last candle
- Top bar: avatar/green ring, gift, balance pill, green wallet; gold theme
- Asset pill, chart menu, indicator button+count, UTC+1 Lagos clock, feed badge
- Indicators: Alligator, Fractals, Chaos Bands, MA, EMA, Bollinger, Ichimoku,
  SAR, VWAP + RSI/MACD/Stochastic/AO/ADX panel; manager sheet with settings
- Time/Amount card, BUY/SELL payout %, Pending + Express trades
- Bottom nav Trades/Insights/centre mode/Social/More; Classic/Pro/AI/Dynamic
- Asset picker: 5 tabs, search, ★ favourites, Revenue sort, calendar note,
  payout % / ⊘ N/A, full catalog with Muhammed's payouts, nothing OTC
- Feeds: Kraken/TrueFX/metals/Yahoo-delayed, stale-pause, market-closed rule,
  settlement only on real exit price; EUR/USD OFFLINE bug fixed (Kraken
  result-key mapping + candle-close fallback)
- Accounts: Real $0 not activated, Gold G + 92%, Demo, MT5/MT4/Shares, My Safe
- Gold Top-Up: bags, gem exchange (8/40/200), Sell items/Market, earn rules
- Insights: real indicator votes, countdown, Copy Insight prefill, own copy count
- More/profile sheet + panels; quick top-up (NGN/$30/promo/demo); deposit plan
- Admin `/admin` + in-app entry: overview, cancel/refund, payout/asset
  controls, limits, maintenance, feed health, grants, audit log, export/deploy
- Trades settle win/loss/tie vs real price; history/stats; reset demo

## 🟡 Scaffold / local-only (by design at this stage)
- Balances/trades/admin state in localStorage (per device)
- Admin local PIN (production: server auth + roles)
- Social Trading / Chat: honest empty states until backend exists
- TrueFX/metals candle history seeded from Yahoo 1m, live tick on top

## ⬜ Production backend (next phase)
- Database + auth + multi-user ledger
- Server-side trade settlement & price streaming (websockets)
- Payments (Paystack/Flutterwave) after licensing/KYC/gateway approval
- KYC/AML, segregated client money, responsible-trading controls
