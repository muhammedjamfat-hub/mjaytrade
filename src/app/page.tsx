"use client";

/**
 * MJAYTRADE mobile trading shell (repo scaffold).
 * Real: asset catalog, Kraken live quotes/candles via /api/prices,
 * demo balance + settlement via src/lib/trades.ts, signal votes from
 * src/lib/signals.ts. The full Space UI (Gold, gems, Market, modes,
 * Insights, profile sheets) is ported per docs/MIGRATION.md.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ASSETS, CATEGORIES, payoutLabel, type Asset, type AssetCategory } from "@/lib/assets";
import { ageLabel, canTrade, feedStatus } from "@/lib/feeds";
import { INDICATOR_CATALOG, type Candle } from "@/lib/indicators";
import { generateSignal } from "@/lib/signals";
import { profitFor, settleTrade, validateTradeInput, type Direction, type Trade } from "@/lib/trades";

const KRAKEN_ASSETS = ASSETS.filter((a) => a.feed === "kraken" && a.feedSymbol);

function priceFor(prices: Record<string, number>, asset: Asset): number | null {
  if (!asset.feedSymbol) return null;
  if (prices[asset.feedSymbol] != null) return prices[asset.feedSymbol];
  // Kraken returns canonical keys (e.g. XXBTZUSD for XBTUSD, XETHZUSD for ETHUSD).
  const hit = Object.entries(prices).find(([k]) =>
    k.replace(/^X/, "").replace(/ZUSD$/, "USD") === asset.feedSymbol!.replace(/^X/, ""),
  );
  return hit ? hit[1] : null;
}

export default function Home() {
  const [category, setCategory] = useState<AssetCategory>("Currencies");
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [favOnly, setFavOnly] = useState(false);
  const [selected, setSelected] = useState<Asset>(ASSETS.find((a) => a.id === "eurusd")!);
  const [prices, setPrices] = useState<Record<string, number>>({});
  const [fetchedAt, setFetchedAt] = useState<number | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [candles, setCandles] = useState<Candle[]>([]);
  const [amount, setAmount] = useState(10);
  const [expirySec, setExpirySec] = useState(60);
  const [balance, setBalance] = useState(10_000);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const settling = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      const b = localStorage.getItem("mjay-demo-balance");
      if (b) setBalance(Number(b));
      const f = localStorage.getItem("mjay-favorites");
      if (f) setFavorites(JSON.parse(f));
    } catch { /* first run */ }
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const refreshPrices = useCallback(async () => {
    try {
      const pairs = KRAKEN_ASSETS.map((a) => a.feedSymbol).join(",");
      const res = await fetch(`/api/prices?pairs=${pairs}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.detail ?? json.error ?? "Feed error");
      setPrices(json.prices);
      setFetchedAt(json.fetchedAt);
      setFeedError(null);
      return json.prices as Record<string, number>;
    } catch (e) {
      setFeedError(e instanceof Error ? e.message : "Feed unavailable");
      return null;
    }
  }, []);

  useEffect(() => {
    refreshPrices();
    const t = setInterval(refreshPrices, 5000);
    return () => clearInterval(t);
  }, [refreshPrices]);

  useEffect(() => {
    if (selected.feed !== "kraken" || !selected.feedSymbol) { setCandles([]); return; }
    let cancelled = false;
    fetch(`/api/prices?ohlc=${selected.feedSymbol}&interval=1`)
      .then((r) => r.json())
      .then((j) => { if (!cancelled && Array.isArray(j.candles)) setCandles(j.candles); })
      .catch(() => { if (!cancelled) setCandles([]); });
    return () => { cancelled = true; };
  }, [selected]);

  const selectedPrice = priceFor(prices, selected);
  const status = feedError
    ? "OFFLINE"
    : feedStatus(selected, selectedPrice != null ? fetchedAt : null, now);
  const tradableNow = canTrade(status) && selectedPrice != null;

  const signal = useMemo(
    () => (candles.length ? generateSignal(selected.id, candles) : null),
    [candles, selected.id],
  );

  const visible = ASSETS.filter((a) =>
    (favOnly ? favorites.includes(a.id) : a.category === category) &&
    (a.name + a.symbol).toLowerCase().includes(search.toLowerCase()),
  );

  function toggleFavorite(id: string) {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem("mjay-favorites", JSON.stringify(next));
      return next;
    });
  }

  function placeTrade(direction: Direction) {
    const check = validateTradeInput({
      amount, balance, payoutPct: selected.payoutPct, feedCanTrade: tradableNow,
    });
    if (!check.ok) { setNotice(check.reason); return; }
    const trade: Trade = {
      id: crypto.randomUUID(),
      assetId: selected.id, direction, kind: "classic", account: "demo",
      amount, payoutPct: selected.payoutPct!, entryPrice: selectedPrice!,
      openedAt: Date.now(), expiresAt: Date.now() + expirySec * 1000,
    };
    const nextBalance = Math.round((balance - amount) * 100) / 100;
    setBalance(nextBalance);
    localStorage.setItem("mjay-demo-balance", String(nextBalance));
    setTrades((t) => [trade, ...t]);
    setNotice(`${direction} ${selected.symbol} · $${amount} · entry ${selectedPrice!.toFixed(selected.decimals)}`);
  }

  // Settle expired trades against a fresh real quote; if the feed is
  // down the trade stays open and we retry — never invent an exit price.
  useEffect(() => {
    const due = trades.filter((t) => !t.outcome && t.expiresAt <= now && !settling.current.has(t.id));
    if (!due.length) return;
    due.forEach((t) => settling.current.add(t.id));
    (async () => {
      const fresh = await refreshPrices();
      setTrades((prev) => prev.map((t) => {
        if (t.outcome || t.expiresAt > Date.now()) return t;
        const asset = ASSETS.find((a) => a.id === t.assetId);
        const exit = fresh && asset ? priceFor(fresh, asset) : null;
        if (exit == null) { settling.current.delete(t.id); return t; }
        const s = settleTrade(t, exit);
        if (s.credit > 0) {
          setBalance((b) => {
            const nb = Math.round((b + s.credit) * 100) / 100;
            localStorage.setItem("mjay-demo-balance", String(nb));
            return nb;
          });
        }
        return { ...t, exitPrice: exit, settledAt: Date.now(), outcome: s.outcome, pnl: s.pnl };
      }));
    })();
  }, [now, trades, refreshPrices]);

  const min = candles.length ? Math.min(...candles.map((c) => c.low)) : 0;
  const max = candles.length ? Math.max(...candles.map((c) => c.high)) : 1;
  const y = (p: number) => 110 - ((p - min) / Math.max(max - min, 1e-9)) * 100;

  return (
    <main className="mx-auto min-h-screen max-w-md bg-ink pb-24">
      <header className="flex items-center justify-between px-4 py-3">
        <div>
          <p className="text-lg font-black tracking-wide">MJAY<span className="text-gold">TRADE</span></p>
          <p className="text-[11px] text-slate-400">Demo account · real prices, in-app funds</p>
        </div>
        <div className="rounded-full bg-panel px-3 py-1.5 text-sm font-bold">
          ${balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
        </div>
        <a href="/admin" className="rounded-full bg-panel2 px-3 py-1.5 text-xs font-semibold">Admin</a>
      </header>

      <section className="mx-4 rounded-2xl bg-panel p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-bold">{selected.symbol}</p>
            <p className="text-xs text-slate-400">{selected.name} · payout {payoutLabel(selected)}</p>
          </div>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${status === "LIVE" ? "bg-buy/20 text-buy" : status === "DELAYED" ? "bg-gold/20 text-gold" : "bg-sell/20 text-sell"}`}>
            {status}
          </span>
        </div>
        <p className="mt-2 text-3xl font-black">
          {selectedPrice != null ? selectedPrice.toFixed(selected.decimals) : "—"}
        </p>
        <p className="text-[11px] text-slate-400">
          {feedError ? `Feed error: ${feedError} — trading paused` : `Source: ${selected.feed} · updated ${ageLabel(fetchedAt, now)}`}
          {selected.feed !== "kraken" && " · this scaffold proxies Kraken live; other feeds port per MIGRATION.md"}
        </p>

        {candles.length > 1 ? (
          <svg viewBox="0 0 360 120" className="mt-3 w-full rounded-xl bg-ink/60" role="img" aria-label={`${selected.symbol} 1-minute candles`}>
            {candles.slice(-60).map((c, i) => {
              const x = 6 + i * 5.9;
              const up = c.close >= c.open;
              return (
                <g key={c.time} stroke={up ? "#16c784" : "#ea3943"} fill={up ? "#16c784" : "#ea3943"}>
                  <line x1={x + 2} x2={x + 2} y1={y(c.high)} y2={y(c.low)} strokeWidth="1" />
                  <rect x={x} width="4" y={y(Math.max(c.open, c.close))} height={Math.max(1.5, Math.abs(y(c.open) - y(c.close)))} />
                </g>
              );
            })}
          </svg>
        ) : (
          <div className="mt-3 flex h-[120px] items-center justify-center rounded-xl bg-ink/60 text-xs text-slate-500">
            {selected.feed === "kraken" ? "Loading real 1-minute candles…" : "Chart candles for this feed land in the UI port (see MIGRATION.md)"}
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-1.5">
          {INDICATOR_CATALOG.map((i) => (
            <span key={i.id} className="rounded-full bg-panel2 px-2 py-0.5 text-[10px] text-slate-300">{i.name} {i.params}</span>
          ))}
        </div>
        {signal && (
          <p className="mt-3 rounded-xl bg-panel2 p-3 text-xs leading-relaxed">
            <b>Signal: {signal.direction}</b> · score {signal.score} · {signal.confidence}% of indicators agree
            <br /><span className="text-slate-400">{signal.votes.map((v) => `${v.indicator}: ${v.reason}`).join(" · ")}</span>
            <br /><span className="text-slate-500">{signal.disclaimer}</span>
          </p>
        )}
      </section>

      <section className="mx-4 mt-3 rounded-2xl bg-panel p-4">
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs text-slate-400">Time
            <select value={expirySec} onChange={(e) => setExpirySec(Number(e.target.value))} className="mt-1 w-full rounded-xl bg-panel2 p-2.5 text-base font-bold text-white">
              <option value={30}>30s</option><option value={60}>1m</option><option value={300}>5m</option>
            </select>
          </label>
          <label className="text-xs text-slate-400">Amount ($)
            <input type="number" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="mt-1 w-full rounded-xl bg-panel2 p-2.5 text-base font-bold text-white" />
          </label>
        </div>
        {selected.payoutPct != null && (
          <p className="mt-2 text-xs text-slate-400">Potential profit: <b className="text-buy">+${profitFor(amount || 0, selected.payoutPct).toFixed(2)}</b> ({payoutLabel(selected)})</p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-3">
          <button onClick={() => placeTrade("BUY")} disabled={!tradableNow} className="rounded-2xl bg-buy py-4 text-lg font-black text-white disabled:opacity-40">BUY {payoutLabel(selected)}</button>
          <button onClick={() => placeTrade("SELL")} disabled={!tradableNow} className="rounded-2xl bg-sell py-4 text-lg font-black text-white disabled:opacity-40">SELL {payoutLabel(selected)}</button>
        </div>
        {!tradableNow && <p className="mt-2 text-center text-[11px] text-slate-500">Trading paused — {status.toLowerCase()} feed. Prices are never invented.</p>}
        {notice && <p className="mt-2 text-center text-xs text-gold">{notice}</p>}
      </section>

      {trades.length > 0 && (
        <section className="mx-4 mt-3 rounded-2xl bg-panel p-4">
          <h2 className="mb-2 text-sm font-bold">Trades</h2>
          {trades.slice(0, 8).map((t) => (
            <div key={t.id} className="flex justify-between border-b border-line py-2 text-xs last:border-0">
              <span>{t.direction} {ASSETS.find((a) => a.id === t.assetId)?.symbol} · ${t.amount}</span>
              <span className={t.outcome === "win" ? "text-buy" : t.outcome === "loss" ? "text-sell" : "text-slate-400"}>
                {t.outcome ? `${t.outcome} ${t.pnl! >= 0 ? "+" : ""}$${t.pnl!.toFixed(2)}` : `${Math.max(0, Math.ceil((t.expiresAt - now) / 1000))}s left`}
              </span>
            </div>
          ))}
        </section>
      )}

      <section className="mx-4 mt-3 rounded-2xl bg-panel p-4">
        <div className="flex gap-1 overflow-x-auto pb-2">
          {CATEGORIES.map((c) => (
            <button key={c} onClick={() => { setCategory(c); setFavOnly(false); }} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${!favOnly && category === c ? "bg-gold text-black" : "bg-panel2 text-slate-300"}`}>{c}</button>
          ))}
          <button onClick={() => setFavOnly(true)} className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold ${favOnly ? "bg-gold text-black" : "bg-panel2 text-slate-300"}`}>★ Favorites</button>
        </div>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search assets…" className="mb-2 w-full rounded-xl bg-panel2 p-2.5 text-sm text-white placeholder:text-slate-500" />
        {visible.length === 0 && <p className="py-6 text-center text-xs text-slate-500">No assets match. {favOnly && "Tap ☆ on an asset to favorite it."}</p>}
        {visible.map((a) => {
          const p = priceFor(prices, a);
          return (
            <div key={a.id} className={`flex items-center gap-2 rounded-xl px-2 py-2 ${a.id === selected.id ? "bg-panel2" : ""}`}>
              <button onClick={() => toggleFavorite(a.id)} aria-label={`Favorite ${a.symbol}`} className={favorites.includes(a.id) ? "text-gold" : "text-slate-600"}>
                {favorites.includes(a.id) ? "★" : "☆"}
              </button>
              <button onClick={() => setSelected(a)} className="flex flex-1 items-center justify-between text-left">
                <span><b className="text-sm">{a.symbol}</b> <span className="text-xs text-slate-400">{a.name}</span></span>
                <span className="text-right">
                  <span className="block text-sm font-bold">{p != null ? p.toFixed(a.decimals) : "—"}</span>
                  <span className={`text-[11px] font-bold ${a.payoutPct == null ? "text-sell" : "text-buy"}`}>{payoutLabel(a)}</span>
                </span>
              </button>
            </div>
          );
        })}
      </section>

      <footer className="px-4 pt-4 text-center text-[11px] leading-relaxed text-slate-500">
        MJAYTRADE scaffold — demo/in-app funds only. Real-money trading activates only after
        licensing or a white-label broker partner, KYC/AML, and payment-gateway approval.
        Trading involves risk; no outcome is guaranteed.
      </footer>
    </main>
  );
}
