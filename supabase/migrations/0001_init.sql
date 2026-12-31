-- MJAYTRADE core schema. Run in Supabase SQL editor (or supabase db push).
create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('real','demo','gold')),
  currency text not null default 'USD',
  balance numeric(18,2) not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, kind)
);

-- Immutable double-entry style ledger: rows are never updated or deleted.
create table public.ledger_entries (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.wallets(id),
  user_id uuid not null references public.profiles(id),
  amount numeric(18,2) not null,           -- signed: credit +, debit -
  balance_after numeric(18,2) not null,
  reason text not null,                     -- deposit|withdrawal|trade_open|trade_win|trade_refund|bonus|admin_adjust
  reference text not null,                  -- idempotency key / external ref
  created_at timestamptz not null default now(),
  unique (wallet_id, reference)
);

create table public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  wallet_id uuid not null references public.wallets(id),
  asset_id text not null,
  direction text not null check (direction in ('BUY','SELL')),
  amount numeric(18,2) not null check (amount > 0),
  payout_pct int not null check (payout_pct between 1 and 200),
  entry_price numeric(18,8) not null,
  exit_price numeric(18,8),
  status text not null default 'open' check (status in ('open','win','loss','tie','cancelled')),
  profit numeric(18,2) not null default 0,
  opened_at timestamptz not null default now(),
  expires_at timestamptz not null,
  settled_at timestamptz,
  idempotency_key text not null,
  unique (user_id, idempotency_key)
);

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.ledger_entries enable row level security;
alter table public.trades enable row level security;

-- Users can read only their own rows. All writes go through server (service role),
-- which bypasses RLS; no insert/update/delete policies for anon/authenticated.
create policy "own profile read" on public.profiles for select using (auth.uid() = id);
create policy "own wallets read" on public.wallets for select using (auth.uid() = user_id);
create policy "own ledger read" on public.ledger_entries for select using (auth.uid() = user_id);
create policy "own trades read" on public.trades for select using (auth.uid() = user_id);

-- Auto-create profile + demo/real/gold wallets on signup.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)));
  insert into public.wallets (user_id, kind, currency, balance) values
    (new.id, 'demo', 'USD', 10000),
    (new.id, 'real', 'USD', 0),
    (new.id, 'gold', 'G', 0);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
