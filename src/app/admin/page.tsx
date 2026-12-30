"use client";
import { useEffect, useState } from "react";
import { ASSETS } from "@/lib/assets";
import { tradeStats, type Trade } from "@/lib/trades";
import { ACCOUNTS, accountById, defaultState, hashPin, loadState, money, saveState, type AppState } from "@/lib/store";

export default function Admin() {
  const [state, setState] = useState<AppState>(defaultState);
  const [hydrated, setHydrated] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [pin, setPin] = useState("");
  const [tab, setTab] = useState("Overview");
  const [feedCheck, setFeedCheck] = useState("");
  const [grantAmt, setGrantAmt] = useState("100");
  const [msg, setMsg] = useState("");

  useEffect(() => { setState(loadState()); setHydrated(true); }, []);
  useEffect(() => { if (hydrated) saveState(state); }, [state, hydrated]);

  const audit = (s: AppState, action: string): AppState => ({
    ...s, admin: { ...s.admin, audit: [{ t: Date.now(), action }, ...s.admin.audit].slice(0, 100) },
  });
  const act = (action: string, fn: (s: AppState) => AppState) => {
    setState(s => audit(fn(s), action)); setMsg(action);
  };

  if (!unlocked) {
    const hasPin = !!state.admin.pinHash;
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#060d1a] p-4">
        <div className="w-full max-w-sm rounded-3xl bg-[#0c1a2e] p-6">
          <h1 className="mb-1 text-xl font-black">🛡️ MJAYTRADE Admin</h1>
          <p className="mb-4 text-xs text-amber-400">Local PIN gate for this stage. Production MUST use server-side auth (Auth.js/Clerk + role checks) before real users or money.</p>
          <input type="password" inputMode="numeric" value={pin} onChange={e => setPin(e.target.value)}
            placeholder={hasPin ? "Enter admin PIN" : "Set an admin PIN (min 4 digits)"}
            className="mb-3 w-full rounded-xl bg-black/40 px-3 py-3 text-lg font-black text-white" />
          <button className="w-full rounded-xl bg-emerald-600 py-3 font-black text-white"
            onClick={() => {
              if (pin.length < 4) { setMsg("PIN must be at least 4 digits."); return; }
              if (!hasPin) {
                act("Admin PIN set", s => ({ ...s, admin: { ...s.admin, pinHash: hashPin(pin) } }));
                setUnlocked(true);
              } else if (hashPin(pin) === state.admin.pinHash) setUnlocked(true);
              else setMsg("Wrong PIN.");
            }}>{hasPin ? "Unlock" : "Set PIN & unlock"}</button>
          {msg && <p className="mt-2 text-center text-sm text-red-400">{msg}</p>}
          <a href="/" className="mt-4 block text-center text-sm text-slate-400">← Back to trading</a>
        </div>
      </div>
    );
  }

  const stats = tradeStats(state.trades);
  const tabs = ["Overview", "Trades", "Assets & Payouts", "Feed Health", "Economy", "Deposits", "Audit Log", "Export / Deploy"];
  const checkFeeds = async () => {
    setFeedCheck("Checking…");
    const out: string[] = [];
    for (const id of ["EURUSD", "BTC", "USDJPY", "GOLD", "AMZN"]) {
      try {
        const q = await (await fetch(`/api/prices?asset=${id}`)).json();
        out.push(`${id}: ${q.status} ${q.price ?? "—"} (${q.source})`);
      } catch { out.push(`${id}: ERROR`); }
    }
    setFeedCheck(out.join("\n"));
  };

  return (
    <div className="min-h-dvh bg-[#060d1a] p-4">
      <div className="mx-auto max-w-5xl">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h1 className="flex-1 text-xl font-black">🛡️ MJAYTRADE Admin Dashboard</h1>
          <a href="/" className="rounded-xl bg-white/10 px-4 py-2 text-sm font-bold">← Trading</a>
          <button onClick={() => setUnlocked(false)} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-bold">Lock</button>
        </div>
        <p className="mb-3 rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-300">
          Local data only (this device). No server auth yet — add Auth.js/Clerk + database before production. No fake users or revenue is shown.
        </p>
        {msg && <p className="mb-3 rounded-xl bg-emerald-500/15 px-3 py-2 text-sm text-emerald-300">{msg}</p>}
        <div className="mb-4 flex gap-1 overflow-x-auto no-scrollbar">
          {tabs.map(t => (
            <button key={t} onClick={() => setTab(t)}
              className={`whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold ${tab === t ? "bg-emerald-500 text-white" : "bg-white/10"}`}>{t}</button>
          ))}
        </div>

        {tab === "Overview" && (
          <div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[["Demo balance", money(state.balances.demo)], ["Gold balance", `G${state.balances.gold.toFixed(2)}`],
                ["Open trades", stats.open], ["Settled", stats.settled], ["Wins / Losses", `${stats.wins} / ${stats.losses}`],
                ["Win rate", stats.winRate + "%"], ["Total staked", stats.staked], ["Net profit", stats.netProfit],
                ["Gems", `🔴${state.gems.red} 🔵${state.gems.blue} 🟢${state.gems.green}`], ["Market items", state.items.length],
                ["Insights copied", state.copies], ["Maintenance", state.admin.maintenance ? "ON" : "OFF"]].map(([k, v]) => (
                <div key={k as string} className="rounded-2xl bg-[#0c1a2e] p-3">
                  <span className="block text-[11px] uppercase text-slate-400">{k}</span>
                  <b className="text-lg">{v}</b>
                </div>
              ))}
            </div>
            <div className="mt-3 rounded-2xl bg-[#0c1a2e] p-4">
              <b>Accounts</b>
              {ACCOUNTS.map(a => (
                <div key={a.id} className="flex justify-between border-b border-white/5 py-2 text-sm">
                  <span>{a.name}{a.real ? " (not activated)" : ""}</span>
                  <b>{a.currency === "G" ? `G${(state.balances[a.id] ?? 0).toFixed(2)}` : money(state.balances[a.id] ?? 0)}</b>
                </div>
              ))}
              <p className="mt-2 text-xs text-slate-500">Live users / signups / revenue: connect backend (database + auth) to see real multi-user data.</p>
            </div>
            <button onClick={() => act(`Maintenance ${state.admin.maintenance ? "OFF" : "ON"}`,
              s => ({ ...s, admin: { ...s.admin, maintenance: !s.admin.maintenance } }))}
              className={`mt-3 w-full rounded-xl py-3 font-black ${state.admin.maintenance ? "bg-emerald-600 text-white" : "bg-amber-500 text-black"}`}>
              {state.admin.maintenance ? "Turn maintenance OFF" : "Turn maintenance ON"}
            </button>
          </div>
        )}

        {tab === "Trades" && (
          <div className="rounded-2xl bg-[#0c1a2e] p-4">
            {state.trades.slice(0, 60).map((t: Trade) => (
              <div key={t.id} className="flex flex-wrap items-center gap-2 border-b border-white/5 py-2 text-sm">
                <span className={t.direction === "BUY" ? "font-black text-emerald-400" : "font-black text-red-400"}>{t.direction}</span>
                <span className="flex-1">{t.assetName} · {accountById(t.accountId).name} · {accountById(t.accountId).currency}{t.amount} · entry {t.entry}{t.exit != null ? ` → ${t.exit}` : ""}</span>
                <b>{t.result.toUpperCase()}{t.result === "win" ? ` +${t.profit}` : ""}</b>
                {t.result === "open" && (
                  <button className="rounded-lg bg-red-600 px-3 py-1 text-xs font-bold text-white"
                    onClick={() => act(`Cancelled/refunded ${t.assetName} trade ${t.id}`, s => ({
                      ...s,
                      trades: s.trades.map(x => x.id === t.id ? { ...x, result: "cancelled" as const, profit: 0 } : x),
                      balances: { ...s.balances, [t.accountId]: +((s.balances[t.accountId] ?? 0) + t.amount).toFixed(2) },
                    }))}>Cancel / refund</button>
                )}
              </div>
            ))}
            {!state.trades.length && <p className="py-4 text-center text-sm text-slate-400">No trades on this device yet.</p>}
          </div>
        )}

        {tab === "Assets & Payouts" && (
          <div className="rounded-2xl bg-[#0c1a2e] p-4">
            <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
              <label>Min amount <input type="number" value={state.admin.minAmount}
                onChange={e => act(`Min amount set to ${e.target.value}`, s => ({ ...s, admin: { ...s.admin, minAmount: +e.target.value || 1 } }))}
                className="w-20 rounded-lg bg-black/40 px-2 py-1 text-white" /></label>
              <label>Max amount <input type="number" value={state.admin.maxAmount}
                onChange={e => act(`Max amount set to ${e.target.value}`, s => ({ ...s, admin: { ...s.admin, maxAmount: +e.target.value || 1000 } }))}
                className="w-24 rounded-lg bg-black/40 px-2 py-1 text-white" /></label>
            </div>
            {ASSETS.map(a => {
              const pay = state.admin.payoutOverrides[a.id] ?? a.payout;
              const dis = state.admin.disabled.includes(a.id);
              return (
                <div key={a.id} className="flex items-center gap-3 border-b border-white/5 py-2 text-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-black text-white" style={{ background: a.color }}>{a.icon}</span>
                  <span className="flex-1"><b>{a.name}</b> <span className="text-xs text-slate-400">{a.category} · {a.source}</span></span>
                  {a.payout == null ? <span className="text-slate-500">⊘ N/A</span> : (
                    <span className="flex items-center gap-1">+
                      <input type="number" min={1} max={200} value={pay ?? ""}
                        onChange={e => act(`Payout ${a.name} set to ${e.target.value}%`,
                          s => ({ ...s, admin: { ...s.admin, payoutOverrides: { ...s.admin.payoutOverrides, [a.id]: +e.target.value || a.payout! } } }))}
                        className="w-16 rounded-lg bg-black/40 px-2 py-1 text-center font-bold text-emerald-400" />%
                    </span>
                  )}
                  <button onClick={() => act(`${dis ? "Enabled" : "Disabled"} ${a.name}`,
                    s => ({ ...s, admin: { ...s.admin, disabled: dis ? s.admin.disabled.filter(d => d !== a.id) : [...s.admin.disabled, a.id] } }))}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${dis ? "bg-emerald-600 text-white" : "bg-white/10"}`}>
                    {dis ? "Enable" : "Disable"}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === "Feed Health" && (
          <div className="rounded-2xl bg-[#0c1a2e] p-4 text-sm">
            <p className="mb-2 text-slate-300">Sources: Kraken (crypto + major FX, live) · TrueFX (USD/JPY, EUR/JPY, EUR/CHF, USD/CHF) · Gold API/metals (XAU/XAG/XPD/XPT) · Yahoo Finance (stocks/indices/Brent/exotics, DELAYED). WTI & XAG/EUR are ⊘ N/A. Stale feeds pause trading; prices are never invented.</p>
            <button onClick={checkFeeds} className="rounded-xl bg-emerald-600 px-4 py-2.5 font-bold text-white">Check feeds now</button>
            {feedCheck && <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-black/40 p-3 text-xs">{feedCheck}</pre>}
          </div>
        )}

        {tab === "Economy" && (
          <div className="rounded-2xl bg-[#0c1a2e] p-4 text-sm">
            <p className="mb-3">Gold: <b className="text-amber-300">G{state.balances.gold.toFixed(2)}</b> · Gems 🔴{state.gems.red} 🔵{state.gems.blue} 🟢{state.gems.green} · Items value G{state.items.reduce((a, i) => a + i.value, 0)}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input type="number" value={grantAmt} onChange={e => setGrantAmt(e.target.value)}
                className="w-28 rounded-xl bg-black/40 px-3 py-2.5 font-bold text-white" />
              <button className="rounded-xl bg-amber-500 px-4 py-2.5 font-black text-black"
                onClick={() => act(`Admin grant +G${grantAmt}`, s => ({ ...s, balances: { ...s.balances, gold: +(s.balances.gold + (+grantAmt || 0)).toFixed(2) } }))}>Grant Gold</button>
              <button className="rounded-xl bg-white/10 px-4 py-2.5 font-bold"
                onClick={() => act(`Admin revoke −G${grantAmt}`, s => ({ ...s, balances: { ...s.balances, gold: Math.max(0, +(s.balances.gold - (+grantAmt || 0)).toFixed(2)) } }))}>Revoke Gold</button>
              <button className="rounded-xl bg-white/10 px-4 py-2.5 font-bold"
                onClick={() => act("Admin grant +1 red gem", s => ({ ...s, gems: { ...s.gems, red: s.gems.red + 1 } }))}>+1 🔴 gem</button>
              <button className="rounded-xl bg-white/10 px-4 py-2.5 font-bold"
                onClick={() => act("Demo reset to $10,000", s => ({ ...s, balances: { ...s.balances, demo: 10000 } }))}>Reset demo</button>
            </div>
            <p className="mt-3 text-xs text-slate-500">Gold bags: 1,000G/$10 · 5,000G/$50 · 10,000G/$100 · 30,000G/$300 · 50,000G/$500 · 100,000G/$1,000 — purchases gated on licensing/KYC/gateway approval.</p>
          </div>
        )}

        {tab === "Deposits" && (
          <div className="rounded-2xl bg-[#0c1a2e] p-4 text-sm">
            <p className="mb-2 text-amber-300">Deposit queue: empty — real deposits are not live.</p>
            {["Bank Transfer (NGN) — dynamic virtual accounts", "Card — Paystack/Flutterwave hosted checkout", "USSD — via gateway",
              "Mobile Money / OPay / PalmPay", "Crypto USDT TRC20/BEP20 — AML screening", "International Card (USD) — Flutterwave"].map(r => (
              <div key={r} className="flex justify-between border-b border-white/5 py-2"><span>{r}</span>
                <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-black text-amber-400">PLANNED</span></div>
            ))}
            <p className="mt-3 text-xs text-slate-400">Gates: business registration → licence/white-label broker → written gateway category approval → KYC/AML → segregated client money → test webhooks/reconciliation → go live.</p>
          </div>
        )}

        {tab === "Audit Log" && (
          <div className="rounded-2xl bg-[#0c1a2e] p-4 text-sm">
            {state.admin.audit.map((a, i) => (
              <div key={i} className="flex gap-3 border-b border-white/5 py-2">
                <span className="text-xs text-slate-500">{new Date(a.t).toLocaleString()}</span><span>{a.action}</span>
              </div>
            ))}
            {!state.admin.audit.length && <p className="py-4 text-center text-slate-400">No admin actions yet.</p>}
          </div>
        )}

        {tab === "Export / Deploy" && (
          <div className="rounded-2xl bg-[#0c1a2e] p-4 text-sm leading-relaxed text-slate-300">
            <p>This repo deploys to Vercel from GitHub (<b>muhammedjamfat-hub/MJTRAD</b>): push to <code>main</code> and Vercel auto-redeploys. See <code>docs/DEPLOYMENT.md</code> in the repo.</p>
            <p className="mt-2"><b>Env vars needed later (names only):</b> DATABASE_URL, AUTH_SECRET, NEXT_PUBLIC_APP_URL, PAYSTACK_SECRET_KEY, PAYSTACK_PUBLIC_KEY, FLUTTERWAVE_SECRET_KEY, FLUTTERWAVE_PUBLIC_KEY, KYC_PROVIDER_API_KEY, ADMIN_EMAIL. First deploy needs none.</p>
            <p className="mt-2"><b>Migration steps:</b> push → Vercel import → connect database (Neon/Supabase + Prisma) → add auth with admin roles → payment webhooks after gateway approval → KYC → go live. Real deposits stay gated on licensing/KYC/payment approval.</p>
          </div>
        )}
      </div>
    </div>
  );
}
