"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Chart from "@/components/Chart";
import { ASSETS, CATEGORIES, assetById, fmtPrice, type Asset, type Category } from "@/lib/assets";
import { tradable, type Quote } from "@/lib/feeds";
import { computeSignal, type Signal } from "@/lib/signals";
import { potentialProfit, settleTrade, tradeStats, uid, type Direction, type Trade } from "@/lib/trades";
import { ACCOUNTS, accountById, defaultState, loadState, money, saveState, type AppState } from "@/lib/store";
import { supabaseBrowser } from "@/lib/supabase";

const ICON_PATHS: Record<string, string> = {
  trade: "M3 17l5-6 4 3 6-8M14 6h4v4M3 21h18",
  markets: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  trades: "M7 4v13M7 4L4 7M7 4l3 3M17 20V7M17 20l3-3M17 20l-3-3",
  insights: "M4 19V10M9 19V5M14 19v-8M19 19V8",
  wallet: "M3 7a2 2 0 012-2h13a1 1 0 011 1v2M3 7v10a2 2 0 002 2h15a1 1 0 001-1v-8a1 1 0 00-1-1H5a2 2 0 01-2-2zM16 14h.01",
  profile: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-4 4-6 8-6s7 2 8 6",
  gift: "M4 11h16v9H4zM12 11v9M4 7h16v4H4zM12 7a3 3 0 113-3c0 2-3 3-3 3zM12 7a3 3 0 10-3-3c0 2 3 3 3 3z",
  users: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c.8-3.4 3.4-5 7-5s6.2 1.6 7 5M16 4.5a3.5 3.5 0 010 6.5M17.5 15.3c2.3.5 3.9 2 4.5 4.7",
  card: "M3 6h18v12H3zM3 10h18M7 15h4",
  bank: "M3 9l9-6 9 6M5 9v9M10 9v9M15 9v9M20 9v9M3 21h18M3 18h18",
  phone: "M7 3h10v18H7zM11 18h2",
  lock: "M6 11h12v10H6zM9 11V8a3 3 0 016 0v3M12 15v2",
  coin: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v10M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2s1 1.8 3 2.2 3 1 3 2.1-1.3 2-3 2c-1.3 0-2.4-.6-3-1.6",
  gear: "M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 00-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 00-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 002 1.2l.4 2.7h4l.4-2.7a7 7 0 002-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z",
  calendar: "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4",
  shield: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4",
  bell: "M6 16v-5a6 6 0 0112 0v5l1.5 3h-15zM10 21a2 2 0 004 0",
  help: "M12 21a9 9 0 100-18 9 9 0 000 18zM9.5 9.5A2.5 2.5 0 1112 12v1M12 17h.01",
  tools: "M14.7 6.3a4 4 0 105.4 5L21 10.4a5.5 5.5 0 01-6.8 6.8L7 24.4a2.1 2.1 0 01-3-3l7.2-7.2a5.5 5.5 0 01-.5-7.9zM4 20l3 3",
  fx: "M5 19c4-8 10-12 14-13M5 5c3 6 8 10 14 11M19 4v4h-4M19 20v-4h-4",
  chart: "M4 4v16h16M7 15l4-5 3 3 5-7",
  social: "M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c.8-3.4 3.4-5 7-5s6.2 1.6 7 5M16 4.5a3.5 3.5 0 010 6.5M17.5 15.3c2.3.5 3.9 2 4.5 4.7",
};
function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICON_PATHS[name] ?? ICON_PATHS.trade} />
    </svg>
  );
}

const INDICATORS: { id: string; name: string; cat: string; desc: string }[] = [
  { id: "alligator", name: "Alligator 13·8·5", cat: "Trend", desc: "Jaw / Teeth / Lips" },
  { id: "ma", name: "Moving Average", cat: "Trend", desc: "SMA overlay" },
  { id: "ema", name: "EMA", cat: "Trend", desc: "Exponential MA" },
  { id: "ichimoku", name: "Ichimoku Cloud", cat: "Trend", desc: "9·26·52" },
  { id: "sar", name: "Parabolic SAR", cat: "Trend", desc: "0.02 · 0.2" },
  { id: "adx", name: "ADX", cat: "Trend", desc: "14, +DI/−DI panel" },
  { id: "rsi", name: "RSI", cat: "Momentum", desc: "14, 30/70 panel" },
  { id: "macd", name: "MACD", cat: "Momentum", desc: "12·26·9 panel" },
  { id: "stochastic", name: "Stochastic", cat: "Momentum", desc: "14·3·3 panel" },
  { id: "ao", name: "Awesome Oscillator", cat: "Momentum", desc: "5·34 panel" },
  { id: "bollinger", name: "Bollinger Bands", cat: "Volatility", desc: "20 · 2σ" },
  { id: "chaos", name: "Fractal Chaos Bands", cat: "Volatility", desc: "30-bar bands" },
  { id: "fractals", name: "Fractals", cat: "Volatility", desc: "5-bar fractals" },
  { id: "vwap", name: "VWAP (session)", cat: "Volume", desc: "Session VWAP" },
];
const EXPIRIES = [5, 15, 30, 60, 120, 300, 900];
const fmtExpiry = (s: number) => s < 60 ? `${s}s` : `${s / 60}m`;
type Sheet = null | "notifications" | "help" | "assets" | "accounts" | "indicators" | "more" | "modes" | "topup" | "goldtopup" | "deposit" | "trades" | "insights" | "social" | "panel" | "safe" | "market" | "chartmenu";
interface Pending { id: string; assetId: string; direction: Direction; amount: number; trigger: number; accountId: string }

export default function Home() {
  const [state, setState] = useState<AppState>(defaultState);
  const [hydrated, setHydrated] = useState(false);
  const [accountId, setAccountId] = useState("demo");
  const [assetId, setAssetId] = useState("EURUSD");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [panel, setPanel] = useState("");
  const [mode, setMode] = useState<"Classic" | "Pro" | "AI Trader" | "Dynamic">("Classic");
  const [expiry, setExpiry] = useState(60);
  const [amount, setAmount] = useState("10");
  const [now, setNow] = useState(Date.now());
  const [toast, setToast] = useState("");
  const [highlight, setHighlight] = useState<Direction | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [tf, setTf] = useState(1);
  const [chartType, setChartType] = useState("candles");
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [settings, setSettings] = useState({ sound: true, oneClick: true, notifications: true });
  const [screen, setScreen] = useState<"trade" | "markets" | "history" | "wallet" | "profile" | "insights">("trade");
  const [tradeTab, setTradeTab] = useState<"classic" | "pending" | "express">("classic");
  const [trigger, setTrigger] = useState("");
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const s = loadState();
    const today = new Date().toDateString();
    if (!s.activityDays.includes(today)) {
      s.activityDays = [...s.activityDays, today];
      s.items = [...s.items, { id: uid(), name: "Daily activity token", value: 25, icon: "◈" }];
    }
    setState(s); setHydrated(true);
    try { setUser(JSON.parse(localStorage.getItem("mjaytrade-user") || "null")); } catch { /* ignore */ }
    try { setSettings({ sound: true, oneClick: true, notifications: true, ...JSON.parse(localStorage.getItem("mjaytrade-settings") || "{}") }); } catch { /* ignore */ }
    setAuthChecked(true);
    try { setPending(JSON.parse(localStorage.getItem("mjaytrade-v2-pending") || "[]")); } catch { /* ignore */ }
  }, []);
  useEffect(() => { if (hydrated) saveState(state); }, [state, hydrated]);
  useEffect(() => { try { localStorage.setItem("mjaytrade-v2-pending", JSON.stringify(pending)); } catch { /* ignore */ } }, [pending]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3400); return () => clearTimeout(t); }, [toast]);

  const asset = assetById(assetId);
  const account = accountById(accountId);
  const gold = accountId === "gold";
  const balance = state.balances[accountId] ?? 0;
  const payout = gold ? 92 : (state.admin.payoutOverrides[assetId] ?? asset.payout);
  const disabled = state.admin.disabled.includes(assetId);
  const canTrade = tradable(quote) && payout != null && !disabled && !state.admin.maintenance && !account.real;
  const signal: Signal | null = useMemo(() => quote?.candles?.length ? computeSignal(quote.candles) : null, [quote]);
  const openTrades = state.trades.filter(t => t.result === "open");
  const stats = tradeStats(state.trades);
  const todayStats = tradeStats(state.trades.filter(t => new Date(t.openedAt).toDateString() === new Date().toDateString()));

  const fetchQuote = useCallback(async (id: string): Promise<Quote | null> => {
    try {
      const r = await fetch(`/api/prices?asset=${id}`, { cache: "no-store" });
      return await r.json();
    } catch { return null; }
  }, []);

  // poll current asset
  useEffect(() => {
    let alive = true;
    const load = async () => { const q = await fetchQuote(assetId); if (alive && q) setQuote(q); };
    setQuote(null); load();
    const t = setInterval(load, 3000);
    return () => { alive = false; clearInterval(t); };
  }, [assetId, fetchQuote]);

  const credit = useCallback((s: AppState, acct: string, amt: number): AppState => ({
    ...s, balances: { ...s.balances, [acct]: +(((s.balances[acct] ?? 0) + amt)).toFixed(2) },
  }), []);

  const openTrade = useCallback((dir: Direction, opts?: { asset?: Asset; amt?: number; acct?: string; price?: number; kind?: Trade["kind"] }) => {
    const a = opts?.asset ?? asset;
    const acct = opts?.acct ?? accountId;
    const acctDef = accountById(acct);
    const amt = opts?.amt ?? parseFloat(amount);
    const price = opts?.price ?? quote?.price;
    const pay = acct === "gold" ? 92 : (stateRef.current.admin.payoutOverrides[a.id] ?? a.payout);
    if (acctDef.real) { setSheet("deposit"); return false; }
    if (price == null) { setToast("Connecting to market — try again in a moment."); return false; }
    if (pay == null) { setToast(`${a.name} is temporarily unavailable.`); return false; }
    if (!amt || amt < stateRef.current.admin.minAmount || amt > stateRef.current.admin.maxAmount) {
      setToast(`Amount must be ${stateRef.current.admin.minAmount}–${stateRef.current.admin.maxAmount}.`); return false;
    }
    if ((stateRef.current.balances[acct] ?? 0) < amt) { setToast("Insufficient balance."); return false; }
    const trade: Trade = {
      id: uid(), accountId: acct, assetId: a.id, assetName: a.name, direction: dir,
      amount: amt, payout: pay, entry: price, exit: null,
      openedAt: Date.now(), expiresAt: Date.now() + expiry * 1000,
      result: "open", profit: 0, kind: opts?.kind ?? "classic",
    };
    setState(s => ({ ...credit(s, acct, -amt), trades: [trade, ...s.trades] }));
    setToast(`${dir} ${a.name} @ ${fmtPrice(price, a.decimals)} · expires in ${fmtExpiry(expiry)}`);
    return true;
  }, [asset, accountId, amount, quote, expiry, credit]);

  // settlement loop + pending triggers
  useEffect(() => {
    const t = setInterval(async () => {
      const s = stateRef.current;
      const due = s.trades.filter(tr => tr.result === "open" && tr.expiresAt <= Date.now());
      for (const tr of due) {
        const q = tr.assetId === assetId && quote?.price != null ? quote : await fetchQuote(tr.assetId);
        if (!q || q.price == null) continue; // wait for a real exit price
        const settled = settleTrade(tr, q.price);
        setState(prev => {
          let next: AppState = { ...prev, trades: prev.trades.map(x => x.id === tr.id ? settled : x) };
          if (settled.result === "win") {
            next = credit(next, tr.accountId, tr.amount + settled.profit);
            const wins = prev.winsTotal + 1;
            next = { ...next, winsTotal: wins, gems: {
              red: prev.gems.red + 1,
              blue: prev.gems.blue + (wins % 5 === 0 ? 1 : 0),
              green: prev.gems.green + (wins % 25 === 0 ? 1 : 0),
            } };
          } else if (settled.result === "tie") next = credit(next, tr.accountId, tr.amount);
          return next;
        });
        setToast(settled.result === "win" ? `WIN ${tr.assetName} +${settled.profit}` : settled.result === "tie" ? `Tie ${tr.assetName} — stake refunded` : `Loss ${tr.assetName} −${tr.amount}`);
      }
      // pending triggers on current asset
      if (quote?.price != null) {
        pending.filter(p => p.assetId === assetId).forEach(p => {
          const hit = p.direction === "BUY" ? quote.price! >= p.trigger : quote.price! <= p.trigger;
          if (hit) {
            setPending(prev => prev.filter(x => x.id !== p.id));
            openTrade(p.direction, { amt: p.amount, acct: p.accountId, price: quote.price!, kind: "pending" });
          }
        });
      }
    }, 1500);
    return () => clearInterval(t);
  }, [assetId, quote, pending, fetchQuote, credit, openTrade]);

  const lagos = new Date(now + 60 * 60 * 1000);
  const clock = `${String(lagos.getUTCHours()).padStart(2, "0")}:${String(lagos.getUTCMinutes()).padStart(2, "0")}:${String(lagos.getUTCSeconds()).padStart(2, "0")}`;
  const age = quote?.updatedAt ? Math.max(0, Math.round((now - quote.updatedAt) / 1000)) : null;
  const amtNum = parseFloat(amount) || 0;

  const express = async (dir: Direction) => {
    const second = ASSETS.find(a => a.id !== assetId && state.favorites.includes(a.id)) ?? assetById("BTC");
    const q2 = await fetchQuote(second.id);
    const half = +(amtNum / 2).toFixed(2);
    const ok1 = openTrade(dir, { amt: half, kind: "express" });
    if (ok1 && q2?.price != null) openTrade(dir, { asset: second, amt: half, price: q2.price, kind: "express" });
    else if (ok1) setToast(`Express second leg (${second.name}) skipped — no live price.`);
  };
  const addPending = (dir: Direction) => {
    const trig = parseFloat(trigger);
    if (!trig) { setToast("Enter a trigger price for the pending trade."); return; }
    setPending(p => [...p, { id: uid(), assetId, direction: dir, amount: amtNum, trigger: trig, accountId }]);
    setToast(`Pending ${dir} ${asset.name} at ${fmtPrice(trig, asset.decimals)}`);
  };

  if (authChecked && !user) {
    return <AuthScreen onEnter={(u: { name: string; email: string }) => {
      setUser(u);
      try { localStorage.setItem("mjaytrade-user", JSON.stringify(u)); } catch { /* ignore */ }
    }} />;
  }

  return (
    <div className="fixed inset-0 flex overflow-hidden text-white" style={{ background: gold ? "#141003" : "#060d1a" }}>
      {/* DESKTOP SIDEBAR */}
      <aside className="z-30 hidden w-60 shrink-0 flex-col border-r border-white/10 bg-[#081426] px-4 py-5 lg:flex">
        <div className="mb-1 flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl text-lg font-black text-white" style={{ background: "linear-gradient(135deg,#22c55e,#0e7a3d)" }}>M</span>
          <span className="text-xl font-black tracking-tight">MJAY<span className="text-emerald-400">TRADE</span></span>
        </div>
        <p className="mb-6 pl-1 text-[11px] text-slate-400">Trade. Win. Withdraw.</p>
        <nav className="space-y-1">
          {([["trade", "trade", "Trade"], ["markets", "markets", "Markets"], ["history", "trades", "Trades"], ["insights", "insights", "Insights"], ["wallet", "wallet", "Wallet"], ["profile", "profile", "Profile"]] as const).map(([id, icon, label]) => (
            <button key={id} onClick={() => setScreen(id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold ${screen === id ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40" : "text-slate-300 hover:bg-white/5"}`}>
              <Icon name={icon} size={19} />{label}
              {id === "history" && openTrades.length > 0 && <span className="ml-auto rounded-full bg-red-500 px-1.5 text-[10px] font-black text-white">{openTrades.length}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-2xl bg-white/5 p-3">
          <span className="block text-[11px] text-slate-400">{account.name}</span>
          <b className="block text-lg">{gold ? `G ${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : money(balance)}</b>
          <button onClick={() => setScreen("wallet")} className="mt-2 w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-black text-white">Deposit</button>
          <button onClick={() => setSheet("accounts")} className="mt-1.5 w-full rounded-xl bg-white/10 py-2 text-xs font-bold">Switch account</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
      {/* TOP BAR */}
      <header className="z-20 flex items-center gap-2 px-3 pt-3 pb-2"
        style={{ background: gold ? "linear-gradient(90deg,#3a2c05,#6b5310,#3a2c05)" : "linear-gradient(180deg,rgba(10,22,40,.95),rgba(10,22,40,.75))" }}>
        <button aria-label="Profile" onClick={() => setScreen("profile")} className="relative shrink-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-black text-white"
            style={{ background: "linear-gradient(135deg,#1db954,#0e7a3d)", boxShadow: "0 0 0 2px #1db954" }}>MJ</span>
          <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0a1628] bg-[#1db954]" />
        </button>
        <button aria-label="Bonuses" onClick={() => { setPanel("Bonuses"); setSheet("panel"); }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-amber-300"><Icon name="gift" /></button>
        <button onClick={() => setSheet("accounts")} className="min-w-0 flex-1 rounded-full bg-black/35 px-4 py-1.5 text-left">
          <span className="block truncate text-[11px] leading-tight text-slate-300">{account.name} ▾</span>
          <span className={`block truncate text-base font-bold leading-tight ${gold ? "text-amber-300" : "text-white"}`}>
            {gold ? `G ${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : money(balance)}
          </span>
        </button>
        <button aria-label="Notifications" onClick={() => setSheet("notifications")}
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-200">
          <Icon name="bell" />
          {openTrades.length > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-red-500" />}
        </button>
        <button aria-label="Wallet" onClick={() => setScreen("wallet")}
          className="flex h-10 w-11 shrink-0 items-center justify-center rounded-xl text-lg text-white"
          style={{ background: gold ? "linear-gradient(135deg,#d4af37,#9a7b1c)" : "linear-gradient(135deg,#22c55e,#15803d)" }}>
          <Icon name={gold ? "coin" : "wallet"} />
        </button>
      </header>

      {state.admin.maintenance && (
        <div className="z-20 bg-amber-500 px-3 py-1.5 text-center text-xs font-bold text-black">
          Trading is temporarily paused for maintenance.
        </div>
      )}

      {/* ASSET / CHART TOOLBAR */}
      <div className="z-20 flex items-center gap-2 px-3 py-1.5">
        <button onClick={() => setSheet("assets")} className="flex items-center gap-2 rounded-full bg-white/10 py-1 pl-1 pr-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-black text-white" style={{ background: asset.color }}>{asset.icon}</span>
          <span className="text-sm font-bold">{asset.name}</span>
          <span className="text-xs font-bold text-emerald-400">{payout != null ? `+${payout}%` : "⊘ N/A"}</span>
          <span className="text-slate-400">▾</span>
        </button>
        <button aria-label="Chart menu" onClick={() => setSheet("chartmenu")} className="rounded-full bg-white/10 px-2.5 py-1.5 text-sm"><Icon name="trade" size={17} /></button>
        <button aria-label="Indicators" onClick={() => setSheet("indicators")} className="relative rounded-full bg-white/10 px-2.5 py-1.5 text-sm">
          ƒx
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-500 px-0.5 text-[10px] font-bold text-white">{state.indicators.length}</span>
        </button>
        <div className="ml-auto text-right">
          <div className="text-[11px] font-semibold text-slate-300">UTC+1 {clock}</div>
          <div className="text-[10px]">
            <span className={`rounded px-1.5 py-0.5 font-black ${quote?.status === "LIVE" ? "bg-emerald-500/20 text-emerald-400" : quote?.status === "DELAYED" ? "bg-amber-500/20 text-amber-400" : "bg-red-500/20 text-red-400"}`}>
              {quote?.status ?? "…"}
            </span>{" "}
            <span className="text-slate-400">{quote?.source ?? ""}{age != null ? ` · ${age}s ago` : ""}</span>
          </div>
        </div>
      </div>

      {screen === "trade" && (
        <div className="z-20 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 no-scrollbar">
          {[assetId, ...state.favorites.filter(f => f !== assetId)].slice(0, 6).map(id => {
            const a = assetById(id);
            return (
              <button key={id} onClick={() => setAssetId(id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${id === assetId ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/50" : "bg-white/5 text-slate-300"}`}>
                <span className="flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-black text-white" style={{ background: a.color }}>{a.icon}</span>
                {a.name} <span className="text-emerald-400">+{a.payout ?? "—"}%</span>
              </button>
            );
          })}
          <span className="mx-1 h-4 w-px shrink-0 bg-white/15" />
          {[1, 5, 15].map(m => (
            <button key={m} onClick={() => setTf(m)}
              className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${tf === m ? "bg-white text-black" : "bg-white/5 text-slate-300"}`}>{m}m</button>
          ))}
          {signal && signal.direction !== "NEUTRAL" && (
            <span className="ml-auto flex shrink-0 items-center gap-1.5 text-[10px] font-bold">
              <span className="text-emerald-400">BUY {signal.direction === "BUY" ? signal.agreement : 100 - signal.agreement}%</span>
              <span className="flex h-1.5 w-16 overflow-hidden rounded-full bg-red-500/70">
                <span className="h-full bg-emerald-500" style={{ width: `${signal.direction === "BUY" ? signal.agreement : 100 - signal.agreement}%` }} />
              </span>
              <span className="text-red-400">SELL {signal.direction === "SELL" ? signal.agreement : 100 - signal.agreement}%</span>
            </span>
          )}
        </div>
      )}

      {screen !== "trade" && (
        <main className="relative z-0 min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <div className="mx-auto w-full max-w-3xl">
            {screen === "markets" && <AssetPicker state={state} setState={setState} current={assetId}
              onPick={(id: string) => { setAssetId(id); setScreen("trade"); }} />}
            {screen === "history" && <TradesSheet state={state} pending={pending} setPending={setPending} now={now}
              onReset={() => { setState(s => ({ ...s, balances: { ...s.balances, demo: 10000 } })); setToast("Demo balance reset to $10,000."); }} />}
            {screen === "insights" && <Insights fetchQuote={fetchQuote} copies={state.copies}
              onCopy={(a: Asset, dir: Direction) => {
                setAssetId(a.id); setAmount(gold ? "10" : "1"); setExpiry(60); setHighlight(dir);
                setState(s => ({ ...s, copies: s.copies + 1, items: [...s.items, { id: uid(), name: "Insight token", value: 15, icon: "✦" }] })); 
                setScreen("trade"); setToast(`Insight copied: ${dir} ${a.name} — confirm with ${dir} when ready.`);
              }} />}
            {screen === "wallet" && <WalletScreen state={state} accountId={accountId}
              onAccounts={() => setSheet("accounts")} onGoldTopUp={() => setSheet("goldtopup")}
              onDemo={() => { setState(s => credit(s, "demo", 1000)); setAccountId("demo"); setToast("Demo topped up +$1,000."); }} />}
            {screen === "profile" && <>
              <div className="mb-2 grid grid-cols-2 gap-2">
                <button onClick={() => setScreen("insights")} className="rounded-2xl bg-white/5 p-3 text-left font-bold"><span className="mb-1 flex text-emerald-400"><Icon name="insights" /></span>Insights<span className="block text-xs font-normal text-slate-400">Live indicator signals</span></button>
                <button onClick={() => setSheet("social")} className="rounded-2xl bg-white/5 p-3 text-left font-bold"><span className="mb-1 flex text-emerald-400"><Icon name="users" /></span>Social Trading<span className="block text-xs font-normal text-slate-400">Copy top traders</span></button>
              </div>
              <MoreSheet state={state} stats={stats} todayStats={todayStats} user={user} settings={settings}
                onSettings={(next: any) => { setSettings(next); try { localStorage.setItem("mjaytrade-settings", JSON.stringify(next)); } catch { /* ignore */ } }}
                onLogout={() => { setUser(null); try { localStorage.removeItem("mjaytrade-user"); } catch { /* ignore */ } }}
                onPanel={(p: string) => { setPanel(p); setSheet("panel"); }}
                onSheet={(sh: string) => sh === "deposit" ? setScreen("wallet") : setSheet(sh as Sheet)} />
            </>}
          </div>
        </main>
      )}

      {/* CHART */}
      {screen === "trade" && (<>
      <main className="relative z-0 min-h-[34dvh] flex-1">
        <Chart candles={aggregate(quote?.candles ?? [], tf)} price={quote?.price ?? null} decimals={asset.decimals}
          indicators={state.indicators} settings={state.indicatorSettings} gold={gold} chartType={chartType}
          openTrades={openTrades.filter(t => t.assetId === assetId)} />
        {(mode === "Pro" || mode === "AI Trader") && signal && (
          <div className="absolute left-2 top-2 z-10 max-w-[78%] rounded-xl bg-black/55 px-3 py-2 text-xs backdrop-blur">
            <b className={signal.direction === "BUY" ? "text-emerald-400" : signal.direction === "SELL" ? "text-red-400" : "text-slate-300"}>
              Signal: {signal.direction}{signal.direction !== "NEUTRAL" ? ` · ${signal.agreement}% of indicators agree` : ""}
            </b>
            <div className="mt-0.5 line-clamp-2 text-slate-300">{signal.votes.map(v => `${v.indicator}: ${v.reason}`).join(" · ")}</div>
            <div className="text-[10px] text-slate-500">Indicator read for education only — no outcome is guaranteed.</div>
          </div>
        )}
      </main>

      {/* TRADE CARD */}
      <section className={`z-20 mx-2 mb-1 rounded-2xl p-3 lg:mx-auto lg:mb-3 lg:w-[600px] ${gold ? "bg-gradient-to-b from-[#2a2006] to-[#171204] ring-1 ring-amber-500/40" : "bg-[#0d1b30] ring-1 ring-white/10"}`}>
        <div className="mb-2 flex gap-1 text-xs font-bold">
          {([["classic", "Trade"], ["pending", `Pending${pending.length ? ` (${pending.length})` : ""}`], ["express", "Express"]] as const).map(([t, label]) => (
            <button key={t} onClick={() => setTradeTab(t)}
              className={`rounded-full px-3 py-1 ${tradeTab === t ? "bg-emerald-500 text-white" : "bg-white/10 text-slate-300"}`}>{label}</button>
          ))}
          <button onClick={() => setSheet("modes")}
            className="ml-auto flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-black text-slate-200">
            <Icon name="tools" size={13} /> {mode === "Classic" ? "Tools" : mode}
          </button>
        </div>
        <div className="flex gap-2">
          <label className="flex-1"><span className="text-[11px] text-slate-400">Time</span>
            <select value={expiry} onChange={e => setExpiry(+e.target.value)}
              className="w-full rounded-xl bg-black/40 px-3 py-2.5 text-base font-bold text-white">
              {EXPIRIES.map(sec => <option key={sec} value={sec}>{fmtExpiry(sec)}</option>)}
            </select></label>
          <label className="flex-1"><span className="text-[11px] text-slate-400">Amount ({gold ? "G" : "$"})</span>
            <input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
              className="w-full rounded-xl bg-black/40 px-3 py-2.5 text-base font-bold text-white" /></label>
          {tradeTab === "pending" && (
            <label className="flex-1"><span className="text-[11px] text-slate-400">Trigger price</span>
              <input inputMode="decimal" value={trigger} onChange={e => setTrigger(e.target.value.replace(/[^0-9.]/g, ""))}
                placeholder={quote?.price != null ? fmtPrice(quote.price, asset.decimals) : ""}
                className="w-full rounded-xl bg-black/40 px-3 py-2.5 text-base font-bold text-white" /></label>
          )}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {[5, 10, 25, 50, 100].map(v => (
            <button key={v} onClick={() => setAmount(String(v))} className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold">{gold ? "G" : "$"}{v}</button>
          ))}
          {[1, 2, 5].map(pct => (
            <button key={pct} onClick={() => setAmount(String(Math.max(1, Math.round(balance * pct / 100))))}
              className="rounded-full bg-white/5 px-2 py-1 text-[11px] font-bold text-slate-300">{pct}%</button>
          ))}
          <span className="ml-auto text-xs text-slate-300">
            Profit: <b className="text-emerald-400">+{gold ? "G" : "$"}{payout != null ? potentialProfit(amtNum, payout).toFixed(2) : "—"}</b>
            {payout != null ? ` · Return ${gold ? "G" : "$"}${(amtNum + potentialProfit(amtNum, payout)).toFixed(2)}` : ""}
          </span>
        </div>
        {tradeTab === "express" && <p className="mt-1 text-[11px] text-slate-400">Express splits your amount across {asset.name} + your next favourite (or Bitcoin), same direction.</p>}
        <div className="mt-2 flex gap-2">
          <button disabled={!canTrade && tradeTab === "classic"}
            onClick={() => tradeTab === "pending" ? addPending("BUY") : tradeTab === "express" ? express("BUY") : openTrade("BUY")}
            className={`flex-1 rounded-xl py-3.5 text-lg font-black text-white disabled:opacity-40 ${highlight === "BUY" ? "ring-4 ring-emerald-300" : ""}`}
            style={{ background: "linear-gradient(180deg,#22c55e,#15803d)" }}>
            BUY {payout != null ? <span className="text-sm font-bold opacity-90">+{payout}%</span> : ""}
          </button>
          <button disabled={!canTrade && tradeTab === "classic"}
            onClick={() => tradeTab === "pending" ? addPending("SELL") : tradeTab === "express" ? express("SELL") : openTrade("SELL")}
            className={`flex-1 rounded-xl py-3.5 text-lg font-black text-white disabled:opacity-40 ${highlight === "SELL" ? "ring-4 ring-red-300" : ""}`}
            style={{ background: "linear-gradient(180deg,#ef4444,#b91c1c)" }}>
            SELL {payout != null ? <span className="text-sm font-bold opacity-90">+{payout}%</span> : ""}
          </button>
        </div>
        {!canTrade && tradeTab === "classic" && (
          <p className="mt-1.5 text-center text-[11px] text-amber-400">
            {account.real ? "Top up your real account to start trading."
              : disabled ? "This asset is temporarily unavailable."
              : state.admin.maintenance ? "Maintenance mode is on."
              : payout == null ? "This asset is temporarily unavailable."
              : "Connecting to market…"}
          </p>
        )}
      </section>

        {openTrades.length > 0 && (
          <section className="z-20 mx-2 mb-1 rounded-2xl bg-[#0d1b30] px-3 py-2 ring-1 ring-white/10 lg:mx-auto lg:w-[600px]">
            {openTrades.slice(0, 2).map(t => {
              const left = Math.max(0, Math.ceil((t.expiresAt - now) / 1000));
              const cur = t.assetId === assetId ? quote?.price ?? null : null;
              const winning = cur == null ? null : t.direction === "BUY" ? cur > t.entry : cur < t.entry;
              return (
                <button key={t.id} onClick={() => setScreen("history")}
                  className="flex w-full items-center gap-2 py-1 text-left text-sm">
                  <span className={`rounded px-1.5 py-0.5 text-[11px] font-black text-white ${t.direction === "BUY" ? "bg-emerald-600" : "bg-red-600"}`}>{t.direction}</span>
                  <b>{t.assetName}</b>
                  <span className="text-slate-300">{accountById(t.accountId).currency}{t.amount}</span>
                  {winning != null && <b className={`text-xs ${winning ? "text-emerald-400" : "text-red-400"}`}>{winning ? "WINNING" : "LOSING"}</b>}
                  <span className="ml-auto font-black tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span>
                  <span className="text-slate-500">›</span>
                </button>
              );
            })}
            {openTrades.length > 2 && (
              <button onClick={() => setScreen("history")} className="w-full py-1 text-center text-xs font-bold text-emerald-400">
                View all {openTrades.length} open trades
              </button>
            )}
          </section>
        )}
      </>)}

      {/* BOTTOM NAV */}
      <nav className="z-20 flex items-end justify-around px-1 pb-3 pt-1 lg:hidden" style={{ background: "rgba(8,17,32,.96)" }}>
        <NavBtn icon="trade" label="Trade" active={screen === "trade"} onClick={() => setScreen("trade")} />
        <NavBtn icon="markets" label="Markets" active={screen === "markets"} onClick={() => setScreen("markets")} />
        <NavBtn icon="trades" label="Trades" active={screen === "history"} onClick={() => setScreen("history")} badge={openTrades.length || undefined} />
        <NavBtn icon="wallet" label="Wallet" active={screen === "wallet"} onClick={() => setScreen("wallet")} />
        <NavBtn icon="profile" label="Profile" active={screen === "profile"} onClick={() => setScreen("profile")} />
      </nav>

      {toast && <div className="fixed left-1/2 top-16 z-50 w-[92%] max-w-md -translate-x-1/2 rounded-xl bg-black/85 px-4 py-2.5 text-center text-sm font-semibold ring-1 ring-white/20">{toast}</div>}

      {sheet && (
        <div className="fixed inset-0 z-40 flex items-end bg-black/60 lg:items-center lg:p-6" onClick={() => setSheet(null)}>
          <div className="sheet mx-auto max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl lg:max-h-[90dvh] lg:rounded-3xl bg-[#0c1a2e] p-4 pb-8 no-scrollbar"
            onClick={e => e.stopPropagation()}>
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-white/25" />
            {sheet === "assets" && <AssetPicker state={state} setState={setState} current={assetId}
              onPick={(id: string) => { setAssetId(id); setSheet(null); }} />}
            {sheet === "accounts" && <Accounts state={state} setState={setState} current={accountId}
              onPick={(id: string) => { setAccountId(id); if (id === "gold") setAmount("10"); setSheet(null); }}
              onGoldTopUp={() => setSheet("goldtopup")} onSafe={() => setSheet("safe")} onDeposit={() => setSheet("deposit")} />}
            {sheet === "indicators" && <IndicatorManager state={state} setState={setState} />}
            {sheet === "modes" && (
              <div>
                <SheetTitle>Trading tools</SheetTitle>
                <div className="mb-4 grid grid-cols-4 gap-2 text-center">
                  {([["indicators", "Indicators", "fx"], ["insights", "Insights", "insights"], ["chartmenu", "Chart", "chart"], ["social", "Social", "social"]] as const).map(([sh, label, icon]) => (
                    <button key={sh} onClick={() => setSheet(sh as Sheet)} className="rounded-2xl bg-white/5 py-3">
                      <span className="mx-auto mb-1 flex justify-center text-emerald-400"><Icon name={icon} size={20} /></span>
                      <span className="text-[11px] font-bold">{label}</span>
                    </button>
                  ))}
                </div>
                <p className="mb-2 text-xs font-black uppercase text-slate-400">Trading mode</p>
                {([["Classic", "Standard Time/Amount trading."], ["Pro", "Signal strip + indicator votes on chart."], ["AI Trader", "AI signal read highlighted; you confirm every trade."], ["Dynamic", "30s expiry, amount set to 1% of balance."]] as const).map(([m, d]) => (
                  <button key={m} onClick={() => {
                    setMode(m); setSheet(null);
                    if (m === "Dynamic") { setExpiry(30); setAmount(String(Math.max(1, Math.round(balance * 0.01)))); }
                    if (m === "AI Trader" && signal && signal.direction !== "NEUTRAL") setHighlight(signal.direction);
                  }} className={`mb-2 w-full rounded-2xl p-3 text-left ${mode === m ? "bg-emerald-500/20 ring-1 ring-emerald-400" : "bg-white/5"}`}>
                    <b>{m}</b><span className="block text-xs text-slate-400">{d}</span>
                  </button>
                ))}
              </div>
            )}
            {sheet === "chartmenu" && (
              <div>
                <SheetTitle>Chart</SheetTitle>
                <p className="mb-2 text-xs font-black uppercase text-slate-400">Chart type</p>
                <div className="mb-4 grid grid-cols-5 gap-1.5">
                  {([["candles", "Candles"], ["line", "Line"], ["area", "Area"], ["bars", "Bars"], ["heikin", "Heikin"]] as const).map(([id, label]) => (
                    <button key={id} onClick={() => setChartType(id)}
                      className={`rounded-xl py-2.5 text-xs font-bold ${chartType === id ? "bg-emerald-600 text-white" : "bg-white/10"}`}>{label}</button>
                  ))}
                </div>
                <p className="mb-2 text-xs font-black uppercase text-slate-400">Timeframe</p>
                <div className="mb-4 flex gap-1.5">
                  {[1, 5, 15].map(m => (
                    <button key={m} onClick={() => setTf(m)}
                      className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${tf === m ? "bg-emerald-600 text-white" : "bg-white/10"}`}>{m} minute{m > 1 ? "s" : ""}</button>
                  ))}
                </div>
                <button className="w-full rounded-xl bg-white/10 py-3 font-bold" onClick={() => setSheet("indicators")}>Indicators ({state.indicators.length} on)</button>
                <button className="mt-2 w-full rounded-xl bg-white/10 py-3 font-bold" onClick={() => { setSheet(null); setScreen("markets"); }}>Change asset</button>
              </div>
            )}
            {sheet === "trades" && <TradesSheet state={state} pending={pending} setPending={setPending} now={now}
              onReset={() => { setState(s => ({ ...s, balances: { ...s.balances, demo: 10000 } })); setToast("Demo balance reset to $10,000."); }} />}
            {sheet === "insights" && <Insights fetchQuote={fetchQuote} copies={state.copies}
              onCopy={(a: Asset, dir: Direction) => {
                setAssetId(a.id); setAmount(gold ? "10" : "1"); setExpiry(60); setHighlight(dir);
                setState(s => ({ ...s, copies: s.copies + 1, items: [...s.items, { id: uid(), name: "Insight token", value: 15, icon: "✦" }] }));
                setSheet(null); setToast(`Insight copied: ${dir} ${a.name} — confirm with ${dir} when ready.`);
              }} />}
            {sheet === "social" && (
              <div>
                <SheetTitle>Social Trading</SheetTitle>
                <p className="text-sm text-slate-300">Top traders will appear here soon. Meanwhile, use <b>Insights</b> for live indicator signals you can copy in one tap. You have copied {state.copies} insight(s) so far.</p>
                <button className="mt-3 w-full rounded-xl bg-emerald-600 py-3 font-bold" onClick={() => setSheet("insights")}>Open Insights</button>
              </div>
            )}
            {sheet === "more" && <MoreSheet state={state} stats={stats} todayStats={todayStats} user={user} settings={settings}
              onSettings={(next: any) => { setSettings(next); try { localStorage.setItem("mjaytrade-settings", JSON.stringify(next)); } catch { /* ignore */ } }}
              onLogout={() => { setUser(null); setSheet(null); try { localStorage.removeItem("mjaytrade-user"); } catch { /* ignore */ } }}
              onPanel={(p: string) => { setPanel(p); setSheet("panel"); }}
              onSheet={(s: string) => setSheet(s as Sheet)} />}
            {sheet === "panel" && <Panel name={panel} state={state} stats={stats} todayStats={todayStats}
              onSheet={(s: string) => setSheet(s as Sheet)} onToast={setToast} />}
            {sheet === "topup" && <QuickTopUp onDeposit={() => setSheet("deposit")}
              onDemo={() => { setState(s => credit(s, "demo", 1000)); setAccountId("demo"); setSheet(null); setToast("Demo topped up +$1,000."); }} />}
            {sheet === "goldtopup" && <GoldTopUp state={state} setState={setState} onDeposit={() => setSheet("deposit")}
              onMarket={() => setSheet("market")} onToast={setToast} />}
            {sheet === "market" && <Market state={state} setState={setState} onToast={setToast} />}
            {sheet === "safe" && <Safe state={state} setState={setState} onToast={setToast} />}
            {sheet === "deposit" && <DepositPlan />}
            {sheet === "notifications" && (
              <div>
                <SheetTitle>Notifications</SheetTitle>
                {state.trades.slice(0, 8).map(t => (
                  <div key={t.id} className="flex gap-3 border-b border-white/5 py-3 text-sm">
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${t.result === "win" ? "bg-emerald-500/20 text-emerald-400" : t.result === "loss" ? "bg-red-500/20 text-red-400" : "bg-white/10 text-slate-300"}`}>
                      <Icon name="trades" size={16} />
                    </span>
                    <span className="flex-1">
                      <b>{t.result === "open" ? "Trade opened" : t.result === "win" ? "Trade won" : t.result === "loss" ? "Trade lost" : "Trade closed"}</b>
                      <span className="block text-xs text-slate-400">{t.direction} {t.assetName} · {accountById(t.accountId).currency}{t.amount} · entry {t.entry}{t.exit != null ? ` → exit ${t.exit}` : ""}</span>
                    </span>
                    <span className="text-[11px] text-slate-500">{new Date(t.openedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</span>
                  </div>
                ))}
                {!state.trades.length && <p className="py-6 text-center text-sm text-slate-400">No notifications yet. Trade results will appear here.</p>}
              </div>
            )}
            {sheet === "help" && <HelpSheet />}
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

function NavBtn({ icon, label, onClick, badge, active }: { icon: string; label: string; onClick: () => void; badge?: number; active?: boolean }) {
  return (
    <button onClick={onClick} className={`relative flex w-16 flex-col items-center gap-0.5 ${active ? "text-emerald-400" : "text-slate-300"}`}>
      <Icon name={icon} size={22} />
      <span className="text-[11px] font-semibold">{label}</span>
      {badge ? <span className="absolute right-2 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-0.5 text-[10px] font-bold text-white">{badge}</span> : null}
    </button>
  );
}
function SheetTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-lg font-black">{children}</h2>;
}
function Row({ label, value, onClick }: { label: string; value?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center justify-between border-b border-white/5 py-3 text-left">
      <span className="text-sm font-semibold">{label}</span>
      <span className="text-sm text-slate-400">{value ?? ""} {onClick ? "›" : ""}</span>
    </button>
  );
}

function AssetPicker({ state, setState, current, onPick }: { state: AppState; setState: any; current: string; onPick: (id: string) => void }) {
  const [prices, setPrices] = useState<Record<string, { price: number; change: number }>>({});
  const [cat, setCat] = useState<Category>("Currencies");
  const [q, setQ] = useState("");
  const [favOnly, setFavOnly] = useState(false);
  const [sortRevenue, setSortRevenue] = useState(false);
  let list = ASSETS.filter(a => a.category === cat && a.name.toLowerCase().includes(q.toLowerCase()));
  if (favOnly) list = list.filter(a => state.favorites.includes(a.id));
  if (sortRevenue) list = [...list].sort((a, b) => (b.payout ?? -1) - (a.payout ?? -1));
  useEffect(() => {
    let alive = true;
    const ids = ASSETS.filter(a => a.category === cat).map(a => a.id);
    (async () => {
      for (const id of ids) {
        try {
          const r = await fetch(`/api/prices?asset=${id}`, { cache: "no-store" });
          const q = await r.json();
          if (alive && q?.price != null && q.candles?.length > 10) {
            const first = q.candles[0].c;
            setPrices(prev => ({ ...prev, [id]: { price: q.price, change: ((q.price - first) / first) * 100 } }));
          }
        } catch { /* ignore */ }
      }
    })();
    return () => { alive = false; };
  }, [cat]);
  const toggleFav = (id: string) => setState((s: AppState) => ({
    ...s, favorites: s.favorites.includes(id) ? s.favorites.filter(f => f !== id) : [...s.favorites, id],
  }));
  return (
    <div>
      <SheetTitle>Assets</SheetTitle>
      <div className="mb-2 flex gap-1 overflow-x-auto no-scrollbar">
        {CATEGORIES.map(c => (
          <button key={c} onClick={() => setCat(c)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${cat === c ? "bg-emerald-500 text-white" : "bg-white/10 text-slate-300"}`}>{c}</button>
        ))}
      </div>
      <div className="mb-2 flex items-center gap-2">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search assets…"
          className="flex-1 rounded-xl bg-black/40 px-3 py-2.5 text-sm text-white" />
        <button onClick={() => setFavOnly(f => !f)} className={`rounded-xl px-3 py-2.5 text-sm ${favOnly ? "bg-orange-500 text-white" : "bg-white/10"}`}>★</button>
        <button onClick={() => setSortRevenue(s => !s)} className={`rounded-xl px-3 py-2.5 text-xs font-bold ${sortRevenue ? "bg-emerald-600 text-white" : "bg-white/10"}`}>Revenue</button>
        <button title="Market calendar" className="rounded-xl bg-white/10 px-3 py-2.5 text-sm"
          onClick={() => alert("Market hours (UTC): Forex & gold closed Fri 22:00 – Sun 22:00. Crypto trades 24/7. Stocks/indices follow exchange hours; delayed quotes are labelled DELAYED.")}><Icon name="calendar" size={17} /></button>
      </div>
      <div>
        {list.map(a => {
          const pay = state.admin.payoutOverrides[a.id] ?? a.payout;
          const dis = state.admin.disabled.includes(a.id);
          return (
            <div key={a.id} className={`flex items-center gap-3 rounded-2xl px-2 py-2.5 ${a.id === current ? "bg-emerald-500/15 ring-1 ring-emerald-500/50" : ""}`}>
              <button aria-label="Favourite" onClick={() => toggleFav(a.id)}
                className={`text-lg ${state.favorites.includes(a.id) ? "text-orange-400" : "text-slate-600"}`}>★</button>
              <button onClick={() => onPick(a.id)} className="flex flex-1 items-center gap-3 text-left">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[11px] font-black text-white" style={{ background: a.color }}>{a.icon}</span>
                <span className="flex-1">
                  <span className="block text-sm font-bold">{a.name}</span>
                  <span className="block text-[11px] text-slate-400">{a.symbol} · {a.source === "yahoo" ? "delayed" : a.source}</span>
                </span>
                {prices[a.id] && (
                  <span className="text-right">
                    <span className="block text-sm font-bold tabular-nums">{fmtPrice(prices[a.id].price, a.decimals)}</span>
                    <span className={`block text-[11px] font-bold ${prices[a.id].change >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                      {prices[a.id].change >= 0 ? "+" : ""}{prices[a.id].change.toFixed(2)}%
                    </span>
                  </span>
                )}
                {dis ? <span className="text-xs font-bold text-amber-400">disabled</span>
                  : pay != null ? <span className="text-sm font-black text-emerald-400">+{pay}%</span>
                  : <span className="text-sm font-bold text-slate-500">⊘ N/A</span>}
              </button>
            </div>
          );
        })}
        {!list.length && <p className="py-6 text-center text-sm text-slate-400">No assets match.</p>}
      </div>
    </div>
  );
}

function Accounts({ state, current, onPick, onGoldTopUp, onSafe, onDeposit }: any) {
  const [showForex, setShowForex] = useState(false);
  const card = (id: string) => {
    const a = accountById(id);
    const bal = state.balances[id] ?? 0;
    const isGold = id === "gold";
    return (
      <div key={id} className={`mb-2 flex items-center gap-3 rounded-2xl p-3 ${current === id ? "ring-2 ring-emerald-400" : ""}`}
        style={{ background: isGold ? "linear-gradient(120deg,#4a3808,#8a6d1f)" : "rgba(255,255,255,.06)" }}>
        <button onClick={() => onPick(id)} className="flex-1 text-left">
          <span className="block text-sm font-black">{a.name}</span>
          <span className="block text-lg font-bold">{isGold ? `G ${bal.toLocaleString("en-US", { minimumFractionDigits: 2 })}` : money(bal)}</span>
          
          {isGold && <span className="block text-[11px] text-amber-200">92% payout on every trade</span>}
        </button>
        {isGold && <button onClick={onGoldTopUp} className="rounded-xl bg-amber-400 px-3 py-2 text-sm font-black text-black">Get Gold</button>}
        {a.real && <button onClick={onDeposit} className="rounded-xl bg-white/15 px-3 py-2 text-sm font-bold">Deposit</button>}
      </div>
    );
  };
  return (
    <div>
      <SheetTitle>Accounts</SheetTitle>
      {card("gold")}{card("real")}{card("demo")}
      <button onClick={() => setShowForex(f => !f)} className="mb-2 w-full rounded-2xl bg-white/5 p-3 text-left font-bold">
        Forex {showForex ? "▾" : "▸"} <span className="text-xs font-normal text-slate-400">MT5 · MT4 · Shares</span>
      </button>
      {showForex && <>{card("mt5real")}{card("mt5demo")}{card("mt4real")}{card("mt4demo")}{card("sharesreal")}{card("sharesdemo")}</>}
      <div className="mt-2 flex items-center gap-3 rounded-2xl bg-white/5 p-3">
        <span className="flex-1"><b className="flex items-center gap-1.5"><Icon name="shield" size={16} /> My Safe</b>
          <span className="block text-xs text-slate-400">{money(state.safeDemo)} demo · G {state.safeGold.toFixed(2)} gold stored</span></span>
        <button onClick={onSafe} className="rounded-xl bg-emerald-600 px-4 py-2 font-bold">Open</button>
      </div>
    </div>
  );
}

function IndicatorManager({ state, setState }: { state: AppState; setState: any }) {
  const [q, setQ] = useState("");
  const toggle = (id: string) => setState((s: AppState) => ({
    ...s, indicators: s.indicators.includes(id) ? s.indicators.filter(i => i !== id) : [...s.indicators, id],
  }));
  const setSetting = (k: string, v: number) => setState((s: AppState) => ({ ...s, indicatorSettings: { ...s.indicatorSettings, [k]: v } }));
  const cats = ["Trend", "Momentum", "Volatility", "Volume"];
  return (
    <div>
      <SheetTitle>Indicators ({state.indicators.length} on)</SheetTitle>
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search indicators…"
        className="mb-3 w-full rounded-xl bg-black/40 px-3 py-2.5 text-sm text-white" />
      {cats.map(cat => {
        const items = INDICATORS.filter(i => i.cat === cat && i.name.toLowerCase().includes(q.toLowerCase()));
        if (!items.length) return null;
        return (
          <div key={cat} className="mb-3">
            <div className="mb-1 text-xs font-black uppercase tracking-wide text-slate-400">{cat}</div>
            {items.map(i => {
              const on = state.indicators.includes(i.id);
              const settingKey = i.id === "ma" ? "ma" : i.id === "ema" ? "ema" : i.id === "rsi" ? "rsi" : i.id === "bollinger" ? "bb" : null;
              return (
                <div key={i.id} className="flex items-center gap-3 border-b border-white/5 py-2.5">
                  <span className="flex-1"><b className="text-sm">{i.name}</b>
                    <span className="block text-[11px] text-slate-400">{i.desc}</span></span>
                  {on && settingKey && (
                    <input type="number" min={2} max={100} value={state.indicatorSettings[settingKey] ?? 20}
                      onChange={e => setSetting(settingKey, Math.max(2, +e.target.value || 2))}
                      className="w-16 rounded-lg bg-black/40 px-2 py-1 text-center text-sm text-white" />
                  )}
                  <button onClick={() => toggle(i.id)} aria-label={`Toggle ${i.name}`}
                    className={`h-7 w-12 rounded-full p-1 transition ${on ? "bg-emerald-500" : "bg-white/15"}`}>
                    <span className={`block h-5 w-5 rounded-full bg-white transition ${on ? "translate-x-5" : ""}`} />
                  </button>
                </div>
              );
            })}
          </div>
        );
      })}
      
    </div>
  );
}

function TradesSheet({ state, pending, setPending, now, onReset }: any) {
  const [tab, setTab] = useState<"open" | "history">("open");
  const [expanded, setExpanded] = useState<string | null>(null);
  const stats = tradeStats(state.trades);
  const open = state.trades.filter((t: Trade) => t.result === "open");
  const closed = state.trades.filter((t: Trade) => t.result !== "open");
  const shown = tab === "open" ? open : closed;
  const fmtT = (ms: number) => new Date(ms).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  return (
    <div>
      <SheetTitle>Trades</SheetTitle>
      <div className="mb-3 grid grid-cols-4 gap-2 text-center text-xs">
        {[["Open", stats.open], ["Wins", stats.wins], ["Losses", stats.losses], ["Win rate", stats.winRate + "%"]].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-white/5 py-2"><b className="block text-base">{v}</b>{k}</div>
        ))}
      </div>
      <div className="mb-3 flex gap-1 rounded-full bg-white/5 p-1">
        {([["open", `Open (${open.length})`], ["history", `History (${closed.length})`]] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex-1 rounded-full py-2 text-sm font-black ${tab === t ? "bg-emerald-600 text-white" : "text-slate-300"}`}>{label}</button>
        ))}
      </div>
      {pending.length > 0 && tab === "open" && <>
        <div className="mb-1 text-xs font-black uppercase text-slate-400">Pending orders</div>
        {pending.map((p: Pending) => (
          <div key={p.id} className="mb-2 flex items-center gap-2 rounded-xl bg-white/5 p-3 text-sm">
            <span className={`rounded px-1.5 py-0.5 text-[11px] font-black text-white ${p.direction === "BUY" ? "bg-emerald-600" : "bg-red-600"}`}>{p.direction}</span>
            <span className="flex-1"><b>{assetById(p.assetId).name}</b>
              <span className="block text-[11px] text-slate-400">Amount {p.amount} · Trigger {p.trigger}</span></span>
            <button className="font-bold text-red-400" onClick={() => setPending((prev: Pending[]) => prev.filter(x => x.id !== p.id))}>Cancel</button>
          </div>
        ))}
      </>}
      {shown.slice(0, 50).map((t: Trade) => {
        const dec = assetById(t.assetId).decimals;
        const cur = accountById(t.accountId).currency;
        const left = Math.max(0, Math.ceil((t.expiresAt - now) / 1000));
        return (
          <div key={t.id} className="mb-2 rounded-2xl bg-white/5 p-3">
            <button className="flex w-full items-center gap-2 text-left" onClick={() => setExpanded(expanded === t.id ? null : t.id)}>
              <span className={`rounded px-1.5 py-0.5 text-[11px] font-black text-white ${t.direction === "BUY" ? "bg-emerald-600" : "bg-red-600"}`}>{t.direction}</span>
              <b className="text-sm">{t.assetName}</b>
              <span className="text-[11px] uppercase text-slate-400">{t.kind}</span>
              <b className={`ml-auto ${t.result === "win" ? "text-emerald-400" : t.result === "loss" ? "text-red-400" : "text-slate-200"}`}>
                {t.result === "open" ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left`
                  : t.result === "win" ? `+${cur}${t.profit.toFixed(2)}`
                  : t.result === "tie" ? "Tie · refunded"
                  : t.result === "cancelled" ? "Refunded" : `-${cur}${Math.abs(t.profit).toFixed(2)}`}
              </b>
              <span className="text-slate-500">{expanded === t.id ? "▾" : "›"}</span>
            </button>
            {expanded === t.id && (
            <div className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 border-t border-white/5 pt-2 text-[11px]">
              {[["Amount", `${cur}${t.amount.toFixed(2)}`], ["Payout", `+${t.payout}%`],
                ["Potential return", `${cur}${(t.amount + potentialProfit(t.amount, t.payout)).toFixed(2)}`],
                ["Entry price", fmtPrice(t.entry, dec)],
                ["Exit price", t.exit != null ? fmtPrice(t.exit, dec) : "—"],
                ["Account", accountById(t.accountId).name],
                ["Opened", fmtT(t.openedAt)], ["Expiry", fmtT(t.expiresAt)],
                ["Trade ID", t.id.slice(0, 8).toUpperCase()]].map(([k, v]) => (
                <span key={k}><span className="block text-slate-500">{k}</span><b className="text-slate-200">{v}</b></span>
              ))}
            </div>
            )}
          </div>
        );
      })}
      {!shown.length && <p className="py-8 text-center text-sm text-slate-400">
        {tab === "open" ? "No open trades. Place a BUY or SELL and it will appear here with live countdown." : "No closed trades yet."}
      </p>}
      <button onClick={onReset} className="mt-4 w-full rounded-xl bg-white/10 py-3 font-bold">Reset demo balance to $10,000</button>
    </div>
  );
}

function Insights({ fetchQuote, copies, onCopy }: any) {
  const [tab, setTab] = useState<"Updates" | "All">("Updates");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatedAt, setGeneratedAt] = useState(Date.now());
  const [tick, setTick] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(t); }, []);
  const load = useCallback(async () => {
    setLoading(true);
    const ids = ["EURUSD", "GBPUSD", "BTC", "ETH", "GOLD", "SOL", "USDJPY", "AMZN"];
    const out: any[] = [];
    for (const id of ids) {
      const q = await fetchQuote(id);
      if (q?.candles?.length > 35) {
        const sig = computeSignal(q.candles);
        if (sig.direction !== "NEUTRAL") out.push({ asset: assetById(id), sig, price: q.price, status: q.status });
      }
    }
    setRows(out.sort((a, b) => b.sig.agreement - a.sig.agreement));
    setGeneratedAt(Date.now()); setLoading(false);
  }, [fetchQuote]);
  useEffect(() => { load(); }, [load]);
  const remain = Math.max(0, 60 - Math.floor((tick - generatedAt) / 1000));
  const shown = tab === "Updates" ? rows.slice(0, 5) : rows;
  return (
    <div>
      <div className="mb-3 flex items-center">
        <h2 className="flex-1 text-lg font-black">Insights</h2>
        <button className="mr-2 rounded-full bg-white/10 px-3 py-1.5 text-sm" onClick={load}>↻ Refresh</button>
        <span className="text-slate-300"><Icon name="gear" /></span>
      </div>
      <div className="mb-3 flex gap-1">
        {(["Updates", "All"] as const).map(t => (
          <button key={t} onClick={() => setTab(t)} className={`rounded-full px-4 py-1.5 text-sm font-bold ${tab === t ? "bg-emerald-500 text-white" : "bg-white/10"}`}>{t}</button>
        ))}
        <span className="ml-auto self-center text-xs text-slate-400">You copied {copies}×</span>
      </div>
      {loading && <p className="py-6 text-center text-sm text-slate-400">Reading live indicators…</p>}
      {!loading && !shown.length && <p className="py-6 text-center text-sm text-slate-400">No clear signal right now — indicators disagree or feeds are closed. Refresh in a minute.</p>}
      {shown.map((r, i) => (
        <div key={r.asset.id} className="mb-2 rounded-2xl bg-white/5 p-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full text-[11px] font-black text-white" style={{ background: r.asset.color }}>{r.asset.icon}</span>
            <span className="flex-1">
              <b className="text-sm">{r.asset.name}</b>
              <span className="block text-[11px] text-slate-400">$1 · {r.status} · {Math.floor((tick - generatedAt) / 1000)}s ago</span>
            </span>
            <span className={`text-xl ${r.sig.direction === "BUY" ? "text-emerald-400" : "text-red-400"}`}>{r.sig.direction === "BUY" ? "↗" : "↘"}</span>
            <span className="text-sm font-black">{r.sig.direction === "BUY" ? "+" : "−"}{r.sig.agreement}%</span>
            <span className="text-xs tabular-nums text-slate-300">{String(Math.floor(remain / 60)).padStart(2, "0")}:{String(remain % 60).padStart(2, "0")}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className={`h-full ${r.sig.direction === "BUY" ? "bg-emerald-500" : "bg-red-500"}`} style={{ width: `${r.sig.agreement}%` }} />
          </div>
          <p className="mt-1.5 line-clamp-2 text-[11px] text-slate-400">{r.sig.votes.map((v: any) => `${v.indicator} ${v.direction}`).join(" · ")}</p>
          <button onClick={() => onCopy(r.asset, r.sig.direction)} className="mt-2 w-full rounded-xl bg-emerald-600 py-2.5 font-black text-white">Copy Insight</button>
        </div>
      ))}
      <p className="text-[11px] text-slate-500">Signals are transparent indicator votes on live data — not financial advice, no profit is guaranteed.</p>
    </div>
  );
}

function MoreSheet({ state, stats, todayStats, onPanel, onSheet, user, settings, onSettings, onLogout }: any) {
  const rows: [string, string][] = [
    ["Trading", ""], ["Finance", ""], ["Profile", ""], ["Market", ""], ["Activities", ""],
    ["Chat", ""], ["Help", ""], ["Settings", ""], ["Language", "English"], ["Support", ""], ["Logout", ""],
  ];
  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-14 w-14 items-center justify-center rounded-full text-lg font-black text-white" style={{ background: "linear-gradient(135deg,#1db954,#0e7a3d)" }}>MJ</span>
        <span className="flex-1">
          <b className="block">{user?.name ?? "Trader"}</b><span className="block text-[11px] text-slate-400">{user?.email ?? ""}</span>
          <span className="text-xs text-emerald-400">● Beginner</span>
        </span>
      </div>
      <div className="mb-2 rounded-2xl bg-white/5 p-3">
        <b className="text-sm">Your Progress</b>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-emerald-500" style={{ width: `${Math.min(100, stats.settled * 4)}%` }} />
        </div>
        <span className="text-[11px] text-slate-400">{stats.settled} settled trades · {state.winsTotal} wins · level up at 25 settled</span>
      </div>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
        {[["Today trades", todayStats.total], ["Today wins", todayStats.wins], ["Today net", todayStats.netProfit]].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-white/5 py-2"><b className="block text-base">{v}</b>{k}</div>
        ))}
      </div>
      <Row label="Gold Top-Up / Gems / Market" onClick={() => onSheet("goldtopup")} />
      <Row label="Deposit" onClick={() => onSheet("deposit")} />
      {rows.filter(([label]) => label !== "Logout" && label !== "Help").map(([label, value]) => (
        <Row key={label} label={label} value={value} onClick={() => label === "Market" ? onSheet("market") : label === "Finance" ? onSheet("deposit") : onPanel(label)} />
      ))}
      <div className="mt-4 rounded-2xl bg-white/5 p-3">
        <b className="mb-2 block text-sm">Settings</b>
        {([["sound", "Trade sounds"], ["oneClick", "One-click trading"], ["notifications", "Notifications"]] as const).map(([k, label]) => (
          <div key={k} className="flex items-center justify-between py-2 text-sm">
            <span>{label}</span>
            <button aria-label={label} onClick={() => onSettings({ ...settings, [k]: !settings[k] })}
              className={`h-7 w-12 rounded-full p-1 transition ${settings[k] ? "bg-emerald-500" : "bg-white/15"}`}>
              <span className={`block h-5 w-5 rounded-full bg-white transition ${settings[k] ? "translate-x-5" : ""}`} />
            </button>
          </div>
        ))}
      </div>
      <Row label="Help centre" onClick={() => onSheet("help")} />
      <button onClick={onLogout} className="mt-3 w-full rounded-xl bg-red-500/15 py-3 font-black text-red-400">Log out</button>
    </div>
  );
}

function Panel({ name, state, stats, todayStats, onSheet, onToast }: any) {
  const content: Record<string, React.ReactNode> = {
    Trading: <p>Open trades: {stats.open} · Settled: {stats.settled} · Win rate: {stats.winRate}% · Net: {stats.netProfit}. Manage everything from the Trades tab.</p>,
    Profile: <p>Muhammed — forex trader & software developer.</p>,
    Activities: <p>{state.activityDays.length} active day(s) · {state.copies} insights copied · {state.winsTotal} total wins · gems: red {state.gems.red} · blue {state.gems.blue} · green {state.gems.green}.</p>,
    Chat: <p>Community chat is coming soon.</p>,
    Help: <p>BUY wins if price is higher at expiry, SELL wins if lower; tie refunds your stake. Payout % is profit on top of stake. Feeds pause trading when stale or markets are closed — prices are never invented.</p>,
    Settings: <p>Your indicators, favourites and balances are saved on this device.</p>,
    Language: <p>English (selected).</p>,
    Support: <p>Need help? Check the Help section, or reach us on WhatsApp.</p>,
    Logout: <p>You are signed in on this device.</p>,
    Bonuses: <p>Earn gems by winning trades (red every win, blue every 5 wins, green every 25), items from daily activity and copying insights. Exchange gems for Gold in Gold Top-Up.</p>,
  };
  return (
    <div>
      <SheetTitle>{name}</SheetTitle>
      <div className="text-sm leading-relaxed text-slate-300">{content[name] ?? <p>Coming soon.</p>}</div>
      {name === "Trading" && <button className="mt-3 w-full rounded-xl bg-emerald-600 py-3 font-bold" onClick={() => onSheet("trades")}>Open Trades</button>}
      {name === "Bonuses" && <button className="mt-3 w-full rounded-xl bg-amber-500 py-3 font-black text-black" onClick={() => onSheet("goldtopup")}>Open Gold Top-Up</button>}
    </div>
  );
}

function QuickTopUp({ onDeposit, onDemo }: any) {
  const [method, setMethod] = useState("Bank Transfer (NGN)");
  const [amt, setAmt] = useState("30");
  const [promo, setPromo] = useState(false);
  const [code, setCode] = useState("");
  return (
    <div>
      <SheetTitle>Top up account</SheetTitle>
      <label className="mb-3 block">
        <span className="text-xs text-slate-400">Payment Method</span>
        <select value={method} onChange={e => setMethod(e.target.value)} className="w-full rounded-xl bg-black/40 px-3 py-3 font-bold text-white">
          {["Bank Transfer (NGN)", "Card (Verve/Visa/Mastercard)", "USSD", "Mobile Money / OPay / PalmPay", "Crypto USDT (TRC20/BEP20)", "International Card (USD)"].map(m =>
            <option key={m}>{m}</option>)}
        </select>
      </label>
      <label className="mb-3 block">
        <span className="text-xs text-slate-400">Amount</span>
        <span className="flex items-center rounded-xl bg-black/40 px-3">
          <input inputMode="decimal" value={amt} onChange={e => setAmt(e.target.value.replace(/[^0-9.]/g, ""))}
            className="flex-1 bg-transparent py-3 text-lg font-black text-white" />
          <span className="font-black text-slate-400">$</span>
        </span>
      </label>
      <label className="mb-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={promo} onChange={e => setPromo(e.target.checked)} className="h-4 w-4 accent-emerald-500" />
        I have a promo code
      </label>
      {promo && <input value={code} onChange={e => setCode(e.target.value)} placeholder="Promo code"
        className="mb-3 w-full rounded-xl bg-black/40 px-3 py-3 text-white" />}
      <button onClick={onDeposit} className="w-full rounded-xl bg-emerald-600 py-3.5 text-lg font-black text-white">
        Continue · ${amt || "0"}
      </button>
      <p className="mt-2 text-center text-[11px] text-slate-400">Secure payment · Instant credit after confirmation</p>
      <button onClick={onDemo} className="mt-2 w-full rounded-xl bg-white/10 py-3 font-bold">Top up demo instead (+$1,000)</button>
    </div>
  );
}

function GoldTopUp({ state, setState, onDeposit, onMarket, onToast }: any) {
  const [tab, setTab] = useState<"bags" | "gems" | "sell">("bags");
  const bags: [number, number][] = [[1000, 10], [5000, 50], [10000, 100], [30000, 300], [50000, 500], [100000, 1000]];
  const rates = { red: 8, blue: 40, green: 200 } as const;
  const totalGold = state.gems.red * 8 + state.gems.blue * 40 + state.gems.green * 200;
  const itemsValue = state.items.reduce((a: number, i: any) => a + i.value, 0);
  const exchange = () => {
    if (!totalGold) return;
    setState((s: AppState) => ({ ...s, gems: { red: 0, blue: 0, green: 0 },
      balances: { ...s.balances, gold: +(s.balances.gold + totalGold).toFixed(2) } }));
    onToast(`Exchanged gems for G${totalGold}.`);
  };
  return (
    <div>
      <SheetTitle>Gold Top-Up</SheetTitle>
      <div className="mb-3 flex gap-1">
        {([["bags", "Gold bags"], ["gems", "Gem exchange"], ["sell", "Sell items"]] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-full py-2 text-sm font-bold ${tab === t ? "bg-amber-500 text-black" : "bg-white/10"}`}>{label}</button>
        ))}
      </div>
      {tab === "bags" && (
        <div>
          <p className="mb-1 text-sm font-bold">Buy Gold Bags right now</p>
          <p className="mb-3 text-xs text-slate-400">Your balance: $0 real · G{state.balances.gold.toFixed(2)} gold. Trade Gold at 92% payout.</p>
          <div className="grid grid-cols-2 gap-2">
            {bags.map(([g, usd]) => (
              <div key={g} className="rounded-2xl bg-gradient-to-b from-[#3a2c05] to-[#1c1503] p-3 text-center ring-1 ring-amber-500/30">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-400/20 text-amber-300"><Icon name="coin" size={28} /></div>
                <b className="block text-amber-300">{g.toLocaleString()} Gold</b>
                <button onClick={onDeposit} className="mt-2 w-full rounded-xl bg-amber-500 py-2 font-black text-black">Deposit ${usd}</button>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">Gold is credited instantly after payment confirmation.</p>
        </div>
      )}
      {tab === "gems" && (
        <div>
          {([["red", "Red gem", 8], ["blue", "Blue gem", 40], ["green", "Green gem", 200]] as const).map(([k, label, rate]) => (
            <div key={k} className="flex items-center gap-3 border-b border-white/5 py-3">
              <span className="flex-1"><b>{label}</b><span className="block text-xs text-slate-400">1 = {rate} Gold</span></span>
              <b>× {state.gems[k]}</b>
              <span className="w-20 text-right text-amber-300">G{state.gems[k] * rate}</span>
            </div>
          ))}
          <p className="mt-2 text-sm">Total: <b className="text-amber-300">G{totalGold}</b></p>
          <button disabled={!totalGold} onClick={exchange}
            className="mt-3 w-full rounded-xl bg-amber-500 py-3.5 font-black text-black disabled:opacity-40">Exchange all gems</button>
          <p className="mt-2 text-[11px] text-slate-500">Earn: red gem every win, blue every 5 wins, green every 25 wins.</p>
        </div>
      )}
      {tab === "sell" && (
        <div>
          <p className="text-sm text-slate-300">Your Market items are worth <b className="text-amber-300">G{itemsValue}</b> ({state.items.length} item{state.items.length === 1 ? "" : "s"}).</p>
          <p className="mt-1 text-xs text-slate-400">Earn items from daily activity and copying insights, then sell them for Gold.</p>
          <button onClick={onMarket} className="mt-3 w-full rounded-xl bg-emerald-600 py-3.5 font-black text-white">Go to the Market</button>
        </div>
      )}
    </div>
  );
}

function Market({ state, setState, onToast }: any) {
  const sell = (id: string) => {
    const item = state.items.find((i: any) => i.id === id);
    if (!item) return;
    setState((s: AppState) => ({ ...s, items: s.items.filter(i => i.id !== id),
      balances: { ...s.balances, gold: +(s.balances.gold + item.value).toFixed(2) } }));
    onToast(`Sold ${item.name} for G${item.value}.`);
  };
  const sellAll = () => {
    const total = state.items.reduce((a: number, i: any) => a + i.value, 0);
    if (!total) return;
    setState((s: AppState) => ({ ...s, items: [], balances: { ...s.balances, gold: +(s.balances.gold + total).toFixed(2) } }));
    onToast(`Sold all items for G${total}.`);
  };
  return (
    <div>
      <SheetTitle>Market</SheetTitle>
      <p className="mb-3 text-xs text-slate-400">Earn rules: daily activity token G25 · insight token G15 per copied insight · gems from wins exchange in Gold Top-Up.</p>
      {state.items.map((i: any) => (
        <div key={i.id} className="flex items-center gap-3 border-b border-white/5 py-3">
          <span className="text-2xl">{i.icon}</span>
          <span className="flex-1"><b className="text-sm">{i.name}</b><span className="block text-xs text-amber-300">G{i.value}</span></span>
          <button onClick={() => sell(i.id)} className="rounded-xl bg-emerald-600 px-4 py-2 font-bold">Sell</button>
        </div>
      ))}
      {!state.items.length && <p className="py-4 text-center text-sm text-slate-400">No items yet — trade, copy an insight, or come back tomorrow.</p>}
      {state.items.length > 1 && <button onClick={sellAll} className="mt-3 w-full rounded-xl bg-amber-500 py-3 font-black text-black">Sell all</button>}
    </div>
  );
}

function Safe({ state, setState, onToast }: any) {
  const [kind, setKind] = useState<"gold" | "demo">("gold");
  const [amt, setAmt] = useState("100");
  const isGold = kind === "gold";
  const available = isGold ? state.balances.gold : state.balances.demo;
  const saved = isGold ? state.safeGold : state.safeDemo;
  const fmt = (v: number) => isGold ? `G${v.toFixed(2)}` : money(v);
  const move = (dir: 1 | -1) => {
    const v = parseFloat(amt) || 0;
    if (v <= 0) { onToast("Enter an amount first."); return; }
    if (dir === 1 && available < v) { onToast(`Not enough ${isGold ? "Gold" : "demo balance"} — you have ${fmt(available)}.`); return; }
    if (dir === -1 && saved < v) { onToast(`Not enough in Safe — you saved ${fmt(saved)}.`); return; }
    setState((s: AppState) => isGold
      ? { ...s, safeGold: +(s.safeGold + dir * v).toFixed(2), balances: { ...s.balances, gold: +(s.balances.gold - dir * v).toFixed(2) } }
      : { ...s, safeDemo: +(s.safeDemo + dir * v).toFixed(2), balances: { ...s.balances, demo: +(s.balances.demo - dir * v).toFixed(2) } });
    onToast(dir === 1 ? `Saved ${fmt(v)} to Safe.` : `Moved ${fmt(v)} back to your ${isGold ? "Gold" : "demo"} account.`);
  };
  return (
    <div>
      <SheetTitle>My Safe</SheetTitle>
      <p className="mb-3 text-sm text-slate-400">Keep money aside so you don't trade it by mistake. Move it back anytime.</p>
      <div className="mb-3 flex gap-1 rounded-full bg-white/5 p-1">
        {([["gold", "Gold"], ["demo", "Demo"]] as const).map(([k, label]) => (
          <button key={k} onClick={() => setKind(k)}
            className={`flex-1 rounded-full py-2.5 text-sm font-black ${kind === k ? (k === "gold" ? "bg-amber-500 text-black" : "bg-emerald-600 text-white") : "text-slate-300"}`}>{label}</button>
        ))}
      </div>
      <div className="mb-3 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-white/5 p-3">
          <span className="block text-[11px] text-slate-400">In your {isGold ? "Gold" : "demo"} account</span>
          <b className={`block text-lg ${isGold ? "text-amber-300" : ""}`}>{fmt(available)}</b>
        </div>
        <div className="rounded-2xl bg-white/5 p-3 ring-1 ring-emerald-500/40">
          <span className="block text-[11px] text-slate-400">Saved in Safe</span>
          <b className="block text-lg text-emerald-400">{fmt(saved)}</b>
        </div>
      </div>
      <p className="mb-1 text-xs font-bold text-slate-400">Amount {isGold ? "(Gold)" : "($)"}</p>
      <div className="mb-2 flex items-center gap-2 rounded-xl bg-black/40 p-2 ring-1 ring-white/10">
        <input inputMode="decimal" value={amt} onChange={e => setAmt(e.target.value.replace(/[^0-9.]/g, ""))}
          className="w-full bg-transparent px-2 text-lg font-black text-white outline-none" />
        <button onClick={() => setAmt(String(available))} className="rounded-lg bg-white/10 px-2 py-1 text-xs font-bold">MAX</button>
      </div>
      <div className="mb-3 flex gap-1.5">
        {[10, 50, 100, 500].map(v => (
          <button key={v} onClick={() => setAmt(String(v))}
            className={`flex-1 rounded-full py-1.5 text-xs font-bold ${amt === String(v) ? "bg-white text-black" : "bg-white/10"}`}>{isGold ? "G" : "$"}{v}</button>
        ))}
      </div>
      <button onClick={() => move(1)}
        className={`w-full rounded-xl py-3.5 text-base font-black ${isGold ? "bg-amber-500 text-black" : "bg-emerald-600 text-white"}`}>
        Save {fmt(parseFloat(amt) || 0)} to Safe
      </button>
      <button onClick={() => move(-1)} className="mt-2 w-full rounded-xl bg-white/10 py-3 font-bold">
        Move back to {isGold ? "Gold" : "demo"} account
      </button>
    </div>
  );
}

function DepositPlan() {
  const [method, setMethod] = useState(0);
  const [amt, setAmt] = useState("30");
  const [msg, setMsg] = useState("");
  const methods: [string, string, string][] = [
    ["bank", "Bank Transfer", "NGN · Instant"],
    ["card", "Card", "Verve / Visa / Mastercard"],
    ["phone", "USSD", "All Nigerian banks"],
    ["wallet", "OPay / PalmPay", "Mobile money"],
    ["coin", "Crypto USDT", "TRC20 / BEP20"],
  ];
  return (
    <div>
      <SheetTitle>Deposit</SheetTitle>
      <p className="mb-3 text-sm text-slate-400">Choose a payment method</p>
      <div className="space-y-2">
        {methods.map(([icon, name, sub], i) => (
          <button key={name} onClick={() => setMethod(i)}
            className={`flex w-full items-center gap-3 rounded-2xl p-3.5 text-left ring-1 ${method === i ? "bg-emerald-500/10 ring-emerald-500" : "bg-white/5 ring-white/10"}`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 text-emerald-400"><Icon name={icon} /></span>
            <span className="flex-1"><b className="block">{name}</b><span className="text-xs text-slate-400">{sub}</span></span>
            <span className={`h-5 w-5 rounded-full border-2 ${method === i ? "border-emerald-400 bg-emerald-400" : "border-slate-500"}`} />
          </button>
        ))}
      </div>
      <p className="mb-2 mt-4 text-sm text-slate-400">Amount (USD)</p>
      <div className="flex items-center gap-2 rounded-2xl bg-white/5 p-2 ring-1 ring-white/10">
        <span className="pl-2 text-lg font-black text-slate-400">$</span>
        <input value={amt} onChange={e => setAmt(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal"
          className="w-full bg-transparent text-xl font-black outline-none" />
      </div>
      <div className="mt-2 flex gap-2">
        {[10, 30, 50, 100, 500].map(v => (
          <button key={v} onClick={() => setAmt(String(v))}
            className={`flex-1 rounded-xl py-2 text-sm font-bold ${amt === String(v) ? "bg-emerald-600 text-white" : "bg-white/10"}`}>${v}</button>
        ))}
      </div>
      <button onClick={() => setMsg("Deposits are temporarily unavailable. Please try again later.")}
        className="mt-4 w-full rounded-xl bg-emerald-600 py-3.5 text-lg font-black text-white">
        Deposit ${amt || "0"}
      </button>
      {msg && <p className="mt-2 text-center text-sm text-amber-300">{msg}</p>}
      <p className="mt-2 text-center text-[11px] text-slate-500">Secure payment · Minimum deposit $10</p>
    </div>
  );
}

function WalletScreen({ state, accountId, onAccounts, onGoldTopUp, onDemo }: any) {
  const [tab, setTab] = useState<"deposit" | "withdraw" | "transactions">("deposit");
  const [wAmt, setWAmt] = useState("");
  const [wMsg, setWMsg] = useState("");
  const real = state.balances.real ?? 0;
  return (
    <div>
      <SheetTitle>Wallet</SheetTitle>
      <div className="mb-3 grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-600 to-emerald-800 p-3">
          <span className="block text-[11px] text-emerald-100">Real account</span>
          <b className="block text-lg">{money(real)}</b>
        </div>
        <div className="rounded-2xl bg-white/5 p-3">
          <span className="block text-[11px] text-slate-400">Demo</span>
          <b className="block text-lg">{money(state.balances.demo ?? 0)}</b>
        </div>
        <button onClick={onGoldTopUp} className="rounded-2xl bg-gradient-to-br from-[#4a3808] to-[#8a6d1f] p-3 text-left">
          <span className="block text-[11px] text-amber-200">Gold</span>
          <b className="block text-lg text-amber-300">G {(state.balances.gold ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}</b>
        </button>
      </div>
      <div className="mb-4 flex gap-1 rounded-full bg-white/5 p-1">
        {([["deposit", "Deposit"], ["withdraw", "Withdrawal"], ["transactions", "Transactions"]] as const).map(([t, label]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`flex-1 rounded-full py-2.5 text-sm font-black ${tab === t ? "bg-emerald-600 text-white" : "text-slate-300"}`}>{label}</button>
        ))}
      </div>
      {tab === "transactions" ? (
        <div>
          {state.trades.slice(0, 20).map((t: Trade) => (
            <div key={t.id} className="flex items-center gap-3 border-b border-white/5 py-2.5 text-sm">
              <span className={`flex h-9 w-9 items-center justify-center rounded-full ${t.result === "win" ? "bg-emerald-500/20 text-emerald-400" : t.result === "loss" ? "bg-red-500/20 text-red-400" : "bg-white/10 text-slate-300"}`}>
                <Icon name="trades" size={17} />
              </span>
              <span className="flex-1"><b>{t.direction} {t.assetName}</b>
                <span className="block text-[11px] text-slate-400">{new Date(t.openedAt).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })} · {accountById(t.accountId).name}</span></span>
              <b className={t.result === "win" ? "text-emerald-400" : t.result === "loss" ? "text-red-400" : "text-slate-300"}>
                {t.result === "open" ? `-${accountById(t.accountId).currency}${t.amount}` : t.result === "win" ? `+${accountById(t.accountId).currency}${(t.amount + t.profit).toFixed(2)}` : t.result === "tie" ? `+${accountById(t.accountId).currency}${t.amount}` : `${accountById(t.accountId).currency}0`}
              </b>
            </div>
          ))}
          {!state.trades.length && <p className="py-6 text-center text-sm text-slate-400">No transactions yet.</p>}
        </div>
      ) : tab === "deposit" ? <DepositPlan /> : (
        <div>
          <p className="mb-3 text-sm text-slate-400">Withdraw to your bank account. Minimum withdrawal $10.</p>
          <p className="mb-2 text-sm text-slate-400">Amount (USD)</p>
          <div className="flex items-center gap-2 rounded-2xl bg-white/5 p-2 ring-1 ring-white/10">
            <span className="pl-2 text-lg font-black text-slate-400">$</span>
            <input value={wAmt} onChange={e => setWAmt(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="0.00"
              className="w-full bg-transparent text-xl font-black outline-none" />
            <button onClick={() => setWAmt(String(real))} className="rounded-lg bg-white/10 px-2 py-1 text-xs font-bold">MAX</button>
          </div>
          <p className="mt-1 text-xs text-slate-400">Available: {money(real)}</p>
          <button onClick={() => setWMsg(real <= 0 ? "Your real balance is $0 — make a deposit first." : "Withdrawals are temporarily unavailable. Please try again later.")}
            className="mt-4 w-full rounded-xl bg-emerald-600 py-3.5 text-lg font-black text-white">Withdraw</button>
          {wMsg && <p className="mt-2 text-center text-sm text-amber-300">{wMsg}</p>}
        </div>
      )}
      <div className="mt-5 space-y-2">
        <button onClick={onAccounts} className="w-full rounded-xl bg-white/10 py-3 font-bold">Switch account</button>
        <button onClick={onDemo} className="w-full rounded-xl bg-white/5 py-3 font-bold text-slate-300">Top up demo +$1,000</button>
      </div>
    </div>
  );
}

function aggregate(candles: { t: number; o: number; h: number; l: number; c: number }[], tf: number) {
  if (tf <= 1 || candles.length < tf) return candles;
  const out: typeof candles = [];
  for (let i = 0; i < candles.length; i += tf) {
    const chunk = candles.slice(i, i + tf);
    out.push({ t: chunk[0].t, o: chunk[0].o, h: Math.max(...chunk.map(c => c.h)), l: Math.min(...chunk.map(c => c.l)), c: chunk[chunk.length - 1].c });
  }
  return out;
}

function AuthScreen({ onEnter }: { onEnter: (u: { name: string; email: string }) => void }) {
  const [tab, setTab] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { setErr("Enter a valid email address."); return; }
    if (password.length < 6) { setErr("Password must be at least 6 characters."); return; }
    const sb = supabaseBrowser();
    if (!sb) { onEnter({ name: name.trim() || email.split("@")[0], email }); return; }
    setBusy(true); setErr("");
    try {
      if (tab === "register") {
        const { data, error } = await sb.auth.signUp({
          email, password,
          options: { data: { display_name: name.trim() || email.split("@")[0] } },
        });
        if (error) throw error;
        if (!data.session) { setErr("Account created. Check your email to confirm, then log in."); setTab("login"); return; }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
      onEnter({ name: name.trim() || email.split("@")[0], email });
    } catch (e: any) {
      setErr(e?.message ?? "Authentication failed. Try again.");
    } finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 overflow-y-auto text-white" style={{ background: "radial-gradient(1000px 600px at 80% -10%, rgba(34,197,94,.25), transparent), linear-gradient(180deg,#0a1a30,#050c17)" }}>
      <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-5 py-6 lg:flex-row lg:items-center lg:gap-16">
        <div className="flex-1 py-8">
          <div className="mb-8 flex items-center gap-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl text-xl font-black" style={{ background: "linear-gradient(135deg,#22c55e,#0e7a3d)" }}>M</span>
            <span className="text-2xl font-black tracking-tight">MJAY<span className="text-emerald-400">TRADE</span></span>
          </div>
          <h1 className="max-w-lg text-4xl font-black leading-tight lg:text-5xl">Trade currencies, crypto, gold and stocks. <span className="text-emerald-400">Up to 92% payout.</span></h1>
          <p className="mt-4 max-w-md text-slate-300">Start with a free $10,000 demo account. Live market prices, professional charts and indicators, deposits from $10.</p>
          <div className="mt-8 grid max-w-md grid-cols-3 gap-3 text-center">
            {[["92%", "Max payout"], ["$10", "Min deposit"], ["$1", "Min trade"]].map(([v, k]) => (
              <div key={k} className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10"><b className="block text-xl text-emerald-400">{v}</b><span className="text-[11px] text-slate-400">{k}</span></div>
            ))}
          </div>
          <div className="mt-6 space-y-2 text-sm text-slate-300">
            {["Live prices on 50+ assets", "14 professional indicators", "Bank transfer, card, USSD and crypto deposits"].map(x => (
              <p key={x} className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400"><Icon name="shield" size={13} /></span>{x}</p>
            ))}
          </div>
        </div>
        <div className="w-full max-w-md shrink-0 rounded-3xl bg-[#0c1a2e] p-6 ring-1 ring-white/10">
          <div className="mb-5 flex gap-1 rounded-full bg-white/5 p-1">
            {([["register", "Sign up"], ["login", "Log in"]] as const).map(([t, label]) => (
              <button key={t} onClick={() => setTab(t)}
                className={`flex-1 rounded-full py-2.5 text-sm font-black ${tab === t ? "bg-emerald-600 text-white" : "text-slate-300"}`}>{label}</button>
            ))}
          </div>
          {tab === "register" && (
            <label className="mb-3 block"><span className="mb-1 block text-xs font-bold text-slate-400">Full name</span>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name"
                className="w-full rounded-xl bg-black/40 px-3 py-3 text-white outline-none ring-1 ring-white/10 focus:ring-emerald-500" /></label>
          )}
          <label className="mb-3 block"><span className="mb-1 block text-xs font-bold text-slate-400">Email</span>
            <input value={email} onChange={e => setEmail(e.target.value)} placeholder="you@email.com" type="email"
              className="w-full rounded-xl bg-black/40 px-3 py-3 text-white outline-none ring-1 ring-white/10 focus:ring-emerald-500" /></label>
          <label className="mb-3 block"><span className="mb-1 block text-xs font-bold text-slate-400">Password</span>
            <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimum 6 characters" type="password"
              className="w-full rounded-xl bg-black/40 px-3 py-3 text-white outline-none ring-1 ring-white/10 focus:ring-emerald-500" /></label>
          {err && <p className="mb-3 text-sm text-red-400">{err}</p>}
          <button onClick={submit} disabled={busy} className="w-full rounded-xl bg-emerald-600 py-3.5 text-lg font-black text-white disabled:opacity-50">
            {busy ? "Please wait…" : tab === "register" ? "Create free account" : "Log in"}
          </button>
          <button onClick={() => onEnter({ name: "Guest Trader", email: "demo@mjaytrade" })}
            className="mt-2 w-full rounded-xl bg-white/10 py-3.5 font-black">Try free demo — $10,000</button>
          <p className="mt-4 text-center text-[11px] leading-relaxed text-slate-500">
            Trading involves risk. You can lose your invested capital. Demo trading uses virtual funds.
          </p>
        </div>
      </div>
    </div>
  );
}

function HelpSheet() {
  const faqs: [string, string][] = [
    ["How does trading work?", "Choose an asset, set the time and amount, then press BUY if you expect the price to rise or SELL if you expect it to fall. If you are right at expiry, you receive your stake plus the payout percentage."],
    ["What is the minimum deposit?", "Minimum deposit is $10. Minimum trade is $1."],
    ["How do withdrawals work?", "Withdrawals go to your bank account or crypto wallet from the Wallet screen. Minimum withdrawal is $10."],
    ["What is the demo account?", "A free $10,000 virtual account on live prices. Top it up anytime from Wallet."],
    ["Why is an asset unavailable?", "Markets close on weekends and outside exchange hours. Crypto trades 24/7."],
  ];
  const [open, setOpen] = useState(0);
  return (
    <div>
      <SheetTitle>Help centre</SheetTitle>
      {faqs.map(([q, a], i) => (
        <div key={q} className="border-b border-white/5">
          <button onClick={() => setOpen(open === i ? -1 : i)} className="flex w-full items-center justify-between py-3 text-left text-sm font-bold">
            {q}<span className="text-slate-400">{open === i ? "−" : "+"}</span>
          </button>
          {open === i && <p className="pb-3 text-sm leading-relaxed text-slate-300">{a}</p>}
        </div>
      ))}
      <p className="mt-4 rounded-xl bg-white/5 p-3 text-xs leading-relaxed text-slate-400">
        Risk warning: fixed-time trading carries a high level of risk and may not be suitable for all investors. Never trade money you cannot afford to lose.
      </p>
    </div>
  );
}
