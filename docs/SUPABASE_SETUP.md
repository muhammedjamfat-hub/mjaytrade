# Supabase setup (one-time, ~5 minutes)
1. Go to https://supabase.com → sign in → **New project** (name: `mjaytrade`, region closest to Nigeria e.g. EU West). Save the database password in your password manager — never in chat.
2. In the project: **SQL Editor → New query** → paste all of `supabase/migrations/0001_init.sql` → **Run**. This creates profiles/wallets/ledger/trades with Row Level Security and auto-creates wallets on signup.
3. **Authentication → Providers → Email**: keep enabled. Decide confirm-email on/off.
4. **Project Settings → API**: copy Project URL, `anon` public key, and `service_role` secret key.
5. In **Vercel → mjaytrade → Settings → Environment Variables** add (Production):
   - `NEXT_PUBLIC_SUPABASE_URL` = Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon key
   - `SUPABASE_SERVICE_ROLE_KEY` = service_role key (server-only secret)
6. Redeploy on Vercel. Sign-up/login then use real Supabase Auth; guest demo still works.
7. Make yourself admin later via SQL: `update public.profiles set role='admin' where email='YOUR_EMAIL';`
Never send the service_role key or DB password in chat.
