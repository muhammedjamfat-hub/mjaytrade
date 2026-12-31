import { NextRequest, NextResponse } from "next/server";
import { ASSETS, assetById, type Asset } from "@/lib/assets";
import { deriveStatus, krakenResult, resolvePrice, type Quote } from "@/lib/feeds";
import type { Candle } from "@/lib/indicators";

export const dynamic = "force-dynamic";
const UA = { "User-Agent": "Mozilla/5.0 MJAYTRADE/2.0", Accept: "application/json" };

async function getJson(url: string, timeoutMs = 8000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { headers: UA, signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function kraken(asset: Asset): Promise<{ price: number | null; candles: Candle[]; updatedAt: number }> {
  const pair = asset.feedSymbol;
  const [ohlc, ticker] = await Promise.allSettled([
    getJson(`https://api.kraken.com/0/public/OHLC?pair=${pair}&interval=1`),
    getJson(`https://api.kraken.com/0/public/Ticker?pair=${pair}`),
  ]);
  let candles: Candle[] = [];
  if (ohlc.status === "fulfilled" && !ohlc.value?.error?.length) {
    const rows = krakenResult<any[]>(ohlc.value.result, pair) ?? [];
    candles = rows.slice(-180).map((r: any[]) => ({ t: r[0] * 1000, o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[6] }));
  }
  let tickerPrice: number | null = null;
  if (ticker.status === "fulfilled" && !ticker.value?.error?.length) {
    const t = krakenResult<any>(ticker.value.result, pair);
    if (t?.c?.[0]) tickerPrice = parseFloat(t.c[0]);
  }
  if (!candles.length && tickerPrice == null) throw new Error("Kraken returned no data");
  // Live-update last candle with ticker price
  const price = resolvePrice(tickerPrice, candles);
  if (price != null && candles.length) {
    const last = candles[candles.length - 1];
    candles[candles.length - 1] = { ...last, c: price, h: Math.max(last.h, price), l: Math.min(last.l, price) };
  }
  return { price, candles, updatedAt: Date.now() };
}

async function truefx(asset: Asset): Promise<{ price: number | null; candles: Candle[]; updatedAt: number }> {
  const res = await fetch(`https://webrates.truefx.com/rates/connect.html?f=csv&c=${encodeURIComponent(asset.feedSymbol)}`,
    { headers: UA, cache: "no-store" });
  if (!res.ok) throw new Error(`TrueFX HTTP ${res.status}`);
  const row = (await res.text()).trim().split(",");
  if (row.length < 6) throw new Error("TrueFX returned no data");
  const bid = parseFloat(row[2] + row[3]), ask = parseFloat(row[4] + row[5]);
  const price = (bid + ask) / 2;
  const ts = parseInt(row[1], 10) || Date.now();
  // Single real tick; client accumulates ticks into candles. Seed with Yahoo history if available.
  let candles: Candle[] = [];
  try { candles = (await yahoo(asset.feedSymbol.replace("/", "") + "=X")).candles; } catch { /* tick-only */ }
  if (candles.length) {
    const last = candles[candles.length - 1];
    candles[candles.length - 1] = { ...last, c: price, h: Math.max(last.h, price), l: Math.min(last.l, price) };
  } else {
    candles = [{ t: ts, o: price, h: price, l: price, c: price }];
  }
  return { price, candles, updatedAt: ts };
}

async function metals(asset: Asset): Promise<{ price: number | null; candles: Candle[]; updatedAt: number }> {
  const data = await getJson(`https://api.gold-api.com/price/${asset.feedSymbol}`);
  const price = typeof data?.price === "number" ? data.price : null;
  if (price == null) throw new Error("Metals feed returned no price");
  const yahooSym = asset.feedSymbol === "XAU" ? "GC=F" : asset.feedSymbol === "XAG" ? "SI=F" : asset.feedSymbol === "XPD" ? "PA=F" : "PL=F";
  let candles: Candle[] = [];
  try { candles = (await yahoo(yahooSym)).candles; } catch { /* tick-only */ }
  if (candles.length) {
    const last = candles[candles.length - 1];
    candles[candles.length - 1] = { ...last, c: price, h: Math.max(last.h, price), l: Math.min(last.l, price) };
  } else candles = [{ t: Date.now(), o: price, h: price, l: price, c: price }];
  return { price, candles, updatedAt: Date.now() };
}

async function yahoo(symbol: string): Promise<{ price: number | null; candles: Candle[]; updatedAt: number }> {
  const data = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1m&range=1d`);
  const res = data?.chart?.result?.[0];
  if (!res) throw new Error("Yahoo returned no data");
  const ts: number[] = res.timestamp ?? [];
  const q = res.indicators?.quote?.[0] ?? {};
  const candles: Candle[] = [];
  ts.forEach((t, i) => {
    const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close?.[i];
    if ([o, h, l, c].every(v => typeof v === "number" && isFinite(v)))
      candles.push({ t: t * 1000, o, h, l, c, v: q.volume?.[i] ?? 0 });
  });
  const metaPrice = typeof res.meta?.regularMarketPrice === "number" ? res.meta.regularMarketPrice : null;
  const price = resolvePrice(metaPrice, candles);
  const updatedAt = res.meta?.regularMarketTime ? res.meta.regularMarketTime * 1000 : (candles.length ? candles[candles.length - 1].t : Date.now());
  return { price, candles: candles.slice(-180), updatedAt };
}

// Best-effort per-instance rate limit (edge/serverless instances are ephemeral;
// production should also enable Vercel Firewall / WAF rate limiting).
const hits = new Map<string, { n: number; reset: number }>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || now > h.reset) { hits.set(ip, { n: 1, reset: now + 60_000 }); return false; }
  h.n += 1;
  return h.n > 240; // 240 req/min/IP — app polls ~20/min + markets burst
}

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const id = req.nextUrl.searchParams.get("asset") ?? "EURUSD";
  if (!/^[A-Z0-9]{2,12}$/.test(id) || !ASSETS.some(a => a.id === id)) {
    return NextResponse.json({ error: "Unknown asset" }, { status: 400 });
  }
  const asset = assetById(id);
  if (asset.source === "none" || asset.payout == null) {
    const q: Quote = { assetId: asset.id, price: null, candles: [], status: "N/A", source: "none", updatedAt: null, note: "No reliable real feed — not tradable" };
    return NextResponse.json(q, { headers: { "Cache-Control": "no-store" } });
  }
  try {
    const r = asset.source === "kraken" ? await kraken(asset)
      : asset.source === "truefx" ? await truefx(asset)
      : asset.source === "metals" ? await metals(asset)
      : await yahoo(asset.feedSymbol);
    const price = resolvePrice(r.price, r.candles);
    const q: Quote = {
      assetId: asset.id, price, candles: r.candles,
      status: deriveStatus(asset, price, r.updatedAt),
      source: asset.source, updatedAt: r.updatedAt,
    };
    return NextResponse.json(q);
  } catch (e: any) {
    const q: Quote = {
      assetId: asset.id, price: null, candles: [],
      status: deriveStatus(asset, null, null), source: asset.source,
      updatedAt: null, note: e?.message ?? "Feed unavailable",
    };
    return NextResponse.json(q, { status: 200 });
  }
}
