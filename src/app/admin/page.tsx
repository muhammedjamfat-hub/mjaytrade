"use client";

/**
 * MJAYTRADE Admin Dashboard (scaffold).
 *
 * Honest scope: client-side state only, no server auth yet, no real
 * users/revenue/deposits. Production MUST put this behind server-side
 * authentication + role checks (see docs/DEPLOYMENT.md) before it can
 * touch real data. Payout edits and audit entries here persist to
 * localStorage so the workflow can be reviewed end-to-end.
 */

import { useEffect, useState } from "react";
import { ASSETS, CATEGORIES, payoutLabel } from "@/lib/assets";
import { FEED_ENDPOINTS } from "@/lib/feeds";
import { INDICATOR_CATALOG } from "@/lib/indicators";

const TABS = ["Overview", "Trades", "Assets & Payouts", "Feed Health", "Economy", "Deposits", "Audit Log"] as const;
type Tab = (typeof TABS)[number];

interface AuditEntry { at: number; action: string }

const DEPOSIT_METHODS = [
  { name: "Bank Transfer (NGN)", detail: "Dynamic virtual accounts, webhook-confirmed", status: "Planned — not live" },
  { name: "Card (Verve / Visa / Mastercard)", detail: "Paystack / Flutterwave hosted checkout — never collect card fields in-app", status: "Planned — not live" },
  { name: "USSD", detail: "Via payment gateway", status: "Planned — not live" },
  { name: "Mobile money / OPay / PalmPay", detail: "Where the gateway supports it", status: "Planned — not live" },
  { name: "Crypto USDT (TRC20 / BEP20)", detail: "Licensed processor + AML screening", status: "Planned — not live" },
  { name: "International cards (USD)", detail: "Flutterwave, for diaspora users", status: "Planned — not live" },
];

const GOLD_BAGS = [
  [1_000, 10], [5_000, 50], [10_000, 100], [30_000, 300], [50_000, 500], [100_000, 1_000],
] as const;

export default function AdminPage() {
  const [tab, setTab] = useState<Tab>("Overview");
  const [payoutOverrides, setPayoutOverrides] = useState<Record<string, number>>({});
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [feedCheck, setFeedCheck] = useState<string>("Not checked yet this session");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    try {
      const p = localStorage.getItem("mjay-admin-payouts");
      if (p) setPayoutOverrides(JSON.parse(p));
      const a = localStorage.getItem("mjay-admin-audit");
      if (a) setAudit(JSON.parse(a));
    } catch { /* first run */ }
  }, []);

  function log(action: string) {
    setAudit((prev) => {
      const next = [{ at: Date.now(), action }, ...prev].slice(0, 100);
      localStorage.setItem("mjay-admin-audit", JSON.stringify(next));
      return next;
    });
  }

  function setPayout(assetId: string, value: string) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0 || n > 200) return;
    setPayoutOverrides((prev) => {
      const next = { ...prev, [assetId]: n };
      localStorage.setItem("mjay-admin-payouts", JSON.stringify(next));
      return next;
    });
    log(`Payout override set: ${assetId} → +${n}% (local scaffold only)`);
  }

  async function checkFeeds() {
    setChecking(true);
    try {
      const res = await fetch("/api/prices?pairs=XBTUSD,EURUSD,ETHUSD");
      const json = await res.json();
      setFeedCheck(res.ok
        ? `Kraken OK at ${new Date(json.fetchedAt).toLocaleTimeString()} — ${Object.keys(json.prices).length} pairs returned`
        : `Kraken error: ${json.detail ?? json.error}`);
      log(`Feed health check: ${res.ok ? "Kraken OK" : "Kraken error"}`);
    } catch {
      setFeedCheck("Feed check failed — network error");
    } finally {
      setChecking(false);
    }
  }

  const tradable = ASSETS.filter((a) => a.payoutPct != null).length;

  return (
    <main className="mx-auto min-h-screen max-w-5xl bg-ink px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">MJAY<span className="text-gold">TRADE</span> Admin</h1>
          <p className="text-xs text-slate-400">Operations dashboard scaffold</p>
        </div>
        <a href="/" className="rounded-full bg-panel2 px-4 py-2 text-xs font-bold">← Trading app</a>
      </header>

      <p className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 p-3 text-xs leading-relaxed text-gold">
        ⚠ Scaffold only: this page has <b>no server authentication yet</b> and holds no real
        user, revenue, or deposit data. Before production it must sit behind server-side
        auth with admin role checks, and every control must write through audited APIs.
        Real-money features stay off until licensing / white-label broker, KYC/AML, and
        payment-gateway category approval are complete.
      </p>

      <nav className="mt-4 flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${tab === t ? "bg-gold text-black" : "bg-panel2 text-slate-300"}`}>
            {t}
          </button>
        ))}
      </nav>

      {tab === "Overview" && (
        <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Assets in catalog", String(ASSETS.length)],
            ["Tradable (has feed + payout)", String(tradable)],
            ["N/A (untradable)", String(ASSETS.length - tradable)],
            ["Indicators available", String(INDICATOR_CATALOG.length)],
            ["Registered users", "— (no database yet)"],
            ["Real deposits", "₦0 — not activated"],
            ["Gold in circulation", "— (server ledger pending)"],
            ["Open real trades", "0 — real account locked"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-panel p-4">
              <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-1 text-lg font-black">{value}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-panel p-4 sm:col-span-2 lg:col-span-4">
            <h2 className="text-sm font-bold">Activation checklist (real money)</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-slate-300">
              <li>Business registration</li>
              <li>Trading licence or white-label broker partner (Nigerian SEC/CBN legal advice)</li>
              <li>Written payment-gateway approval for the trading merchant category</li>
              <li>KYC/AML provider integrated</li>
              <li>Segregated client-money accounts</li>
              <li>Limits, fees, risk disclosures, withdrawal-to-source rules</li>
              <li>Test-mode payments, webhooks, reconciliation</li>
              <li>Go live</li>
            </ol>
          </div>
        </section>
      )}

      {tab === "Trades" && (
        <section className="mt-4 rounded-2xl bg-panel p-4">
          <h2 className="text-sm font-bold">Trades</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            No server-side trade ledger yet. Demo trades currently live in each user&apos;s
            browser. Once the database lands (Neon/Supabase + Prisma — see DEPLOYMENT.md),
            this tab lists open/settled trades with entry/exit prices, feed source, and
            settlement audit, plus controls to pause an asset or void a mis-priced trade.
          </p>
          <p className="mt-6 py-8 text-center text-xs text-slate-500">No trades recorded on the server.</p>
        </section>
      )}

      {tab === "Assets & Payouts" && (
        <section className="mt-4 rounded-2xl bg-panel p-4">
          <h2 className="text-sm font-bold">Assets &amp; payout controls</h2>
          <p className="mt-1 text-xs text-slate-400">
            Edits save locally in this scaffold and are written to the audit log.
            In production they become versioned, server-side config.
          </p>
          {CATEGORIES.map((cat) => (
            <div key={cat} className="mt-4">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">{cat}</h3>
              {ASSETS.filter((a) => a.category === cat).map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 border-b border-line py-2 text-sm last:border-0">
                  <span><b>{a.symbol}</b> <span className="text-xs text-slate-400">{a.name} · {a.feed}</span></span>
                  {a.payoutPct == null ? (
                    <span className="text-xs font-bold text-sell">{payoutLabel(a)}</span>
                  ) : (
                    <label className="flex items-center gap-1 text-xs text-slate-400">
                      payout %
                      <input
                        type="number" min={0} max={200}
                        defaultValue={payoutOverrides[a.id] ?? a.payoutPct}
                        onBlur={(e) => setPayout(a.id, e.target.value)}
                        className="w-20 rounded-lg bg-panel2 p-1.5 text-right font-bold text-white"
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      {tab === "Feed Health" && (
        <section className="mt-4 rounded-2xl bg-panel p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Feed health</h2>
            <button onClick={checkFeeds} disabled={checking} className="rounded-full bg-gold px-3 py-1.5 text-xs font-black text-black disabled:opacity-50">
              {checking ? "Checking…" : "Check Kraken now"}
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-300">{feedCheck}</p>
          <div className="mt-4 space-y-3">
            {Object.entries(FEED_ENDPOINTS).map(([key, f]) => (
              <div key={key} className="rounded-xl bg-panel2 p-3 text-xs leading-relaxed">
                <b>{f.name}</b> <span className="text-slate-500">({key})</span>
                <br /><span className="text-slate-400">{f.note}</span>
                {f.ticker && <><br /><code className="text-[11px] text-slate-500">{f.ticker}</code></>}
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            Rules: stale/offline feeds pause trading; delayed quotes are labelled with age;
            forex/gold closed Fri 22:00–Sun 22:00 UTC; crypto 24/7; nothing is labelled OTC.
          </p>
        </section>
      )}

      {tab === "Economy" && (
        <section className="mt-4 rounded-2xl bg-panel p-4">
          <h2 className="text-sm font-bold">Gold / gems / Market economy</h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            MJAY Gold (G) is in-app currency — not cash and not withdrawable as money.
            Gem exchange: 1 Red = 8G · 1 Blue = 40G · 1 Green = 200G.
            Gold bags below stay <b>planned</b> until real-money activation.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {GOLD_BAGS.map(([gold, usd]) => (
              <div key={gold} className="rounded-xl bg-panel2 p-3 text-center">
                <p className="font-black text-gold">{gold.toLocaleString()} Gold</p>
                <p className="text-xs text-slate-400">Deposit ${usd} · planned</p>
              </div>
            ))}
          </div>
          <p className="mt-6 py-4 text-center text-xs text-slate-500">
            No server ledger yet — balances, gem awards, and Market sales move server-side with the database.
          </p>
        </section>
      )}

      {tab === "Deposits" && (
        <section className="mt-4 rounded-2xl bg-panel p-4">
          <h2 className="text-sm font-bold">Deposit methods &amp; queue</h2>
          <p className="mt-1 text-xs text-slate-400">
            All rails are planned, not live. No payment, bank, or card details are collected anywhere in this codebase.
          </p>
          <div className="mt-3 space-y-2">
            {DEPOSIT_METHODS.map((m) => (
              <div key={m.name} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-panel2 p-3 text-xs">
                <span><b>{m.name}</b><br /><span className="text-slate-400">{m.detail}</span></span>
                <span className="rounded-full bg-gold/20 px-2 py-0.5 font-bold text-gold">{m.status}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 py-4 text-center text-xs text-slate-500">Deposit queue is empty — deposits are not activated.</p>
        </section>
      )}

      {tab === "Audit Log" && (
        <section className="mt-4 rounded-2xl bg-panel p-4">
          <h2 className="text-sm font-bold">Audit log</h2>
          <p className="mt-1 text-xs text-slate-400">
            Local scaffold log of admin actions taken in this browser. Production: append-only server log.
          </p>
          {audit.length === 0 ? (
            <p className="mt-6 py-8 text-center text-xs text-slate-500">No admin actions recorded yet. Edit a payout or run a feed check.</p>
          ) : (
            audit.map((e, i) => (
              <div key={i} className="flex justify-between gap-3 border-b border-line py-2 text-xs last:border-0">
                <span>{e.action}</span>
                <span className="whitespace-nowrap text-slate-500">{new Date(e.at).toLocaleString()}</span>
              </div>
            ))
          )}
        </section>
      )}
    </main>
  );
}
