# Deployment — MJAYTRADE v2 → GitHub (MJTRAD) → Vercel

Repo: https://github.com/muhammedjamfat-hub/MJTRAD (private)
Live: https://mjaytrade.vercel.app/

## Replace v1 with v2 (exact commands)
You already cloned/pushed v1. From your computer:

```bash
# 1. Unzip mjaytrade-github-vercel-v2.zip somewhere, e.g. Downloads
# 2. Copy v2 files OVER your cloned MJTRAD folder (replace everything):
cp -R ~/Downloads/mjaytrade/* ~/path/to/MJTRAD/
#    (Windows: unzip, then copy-paste the mjaytrade folder contents into MJTRAD, choose Replace)

# 3. Commit and push
cd ~/path/to/MJTRAD
git add .
git commit -m "MJAYTRADE v2: full mobile trading UI matching the app, EUR/USD feed fix"
git push
```

Vercel is connected to the repo, so the push to `main` **auto-redeploys**
mjaytrade.vercel.app. Watch the deployment in Vercel → Deployments; when it
says Ready, hard-refresh the site (or open in a private tab) to skip cache.

Fresh clone instead:
```bash
git clone https://github.com/muhammedjamfat-hub/MJTRAD.git
# copy v2 contents in as above, then add/commit/push
```

## Vercel settings
- Framework preset: Next.js (auto-detected), root directory `./`
- Build command `npm run build`, install `npm install` (also in vercel.json)
- **First deploy needs zero env vars** — price feeds are public/no-key.
- Pushes to `main` → production; other branches/PRs → preview URLs.
- Custom domain: Vercel → Project → Settings → Domains.

## Environment variables (later, names only — see .env.example)
| Name | When |
|---|---|
| DATABASE_URL | Neon/Supabase Postgres + Prisma for users/balances/trades |
| AUTH_SECRET | Auth.js/Clerk server auth + admin roles |
| NEXT_PUBLIC_APP_URL | canonical site URL |
| PAYSTACK_SECRET_KEY / PAYSTACK_PUBLIC_KEY | NGN deposits after gateway approval |
| FLUTTERWAVE_SECRET_KEY / FLUTTERWAVE_PUBLIC_KEY | cards/USSD/international |
| KYC_PROVIDER_API_KEY | identity verification |
| ADMIN_EMAIL | owner/admin allowlist |

Never commit real values; set them in Vercel → Settings → Environment Variables.

## Production roadmap (gates before real money)
1. Database (Neon/Supabase + Prisma): users, accounts, trades, ledger.
2. Auth (Auth.js/Clerk) + server-side admin role checks; remove local PIN.
3. Business registration; trading licence or white-label broker partner
   (Nigerian legal advice on SEC/CBN).
4. Written Paystack/Flutterwave approval for the trading merchant category.
5. KYC/AML provider; segregated client-money accounts.
6. Deposit/withdrawal limits, fees, risk disclosures, withdrawal-to-source.
7. Payment webhooks + reconciliation in test mode, then go live.
