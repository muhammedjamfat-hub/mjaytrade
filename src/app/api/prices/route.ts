import { NextRequest, NextResponse } from "next/server";
import { parseKrakenTicker } from "@/lib/feeds";

/**
 * Public price proxy — no API keys needed.
 * GET /api/prices?pairs=XBTUSD,EURUSD,ETHUSD   → Kraken last-trade prices
 * GET /api/prices?ohlc=XBTUSD&interval=1       → Kraken 1-minute candles
 *
 * Failures return a structured error; the client then shows OFFLINE and
 * pauses trading rather than inventing prices.
 */

const KRAKEN = "https://api.kraken.com/0/public";
const PAIR_RE = /^[A-Z0-9]{5,12}$/;

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const ohlcPair = searchParams.get("ohlc");

  try {
    if (ohlcPair) {
      if (!PAIR_RE.test(ohlcPair)) {
        return NextResponse.json({ error: "Invalid pair" }, { status: 400 });
      }
      const interval = [1, 5, 15, 60].includes(Number(searchParams.get("interval")))
        ? Number(searchParams.get("interval"))
        : 1;
      const res = await fetch(`${KRAKEN}/OHLC?pair=${ohlcPair}&interval=${interval}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Kraken OHLC HTTP ${res.status}`);
      const json = await res.json();
      if (Array.isArray(json.error) && json.error.length) throw new Error(json.error.join(", "));
      const key = Object.keys(json.result ?? {}).find((k) => k !== "last");
      const rows: unknown[][] = key ? json.result[key] : [];
      const candles = rows.slice(-120).map((r) => ({
        time: Number(r[0]) * 1000,
        open: Number(r[1]), high: Number(r[2]), low: Number(r[3]),
        close: Number(r[4]), volume: Number(r[6]),
      })).filter((c) => Number.isFinite(c.close));
      return NextResponse.json({
        source: "kraken", pair: ohlcPair, interval, candles,
        fetchedAt: Date.now(),
      });
    }

    const pairsParam = searchParams.get("pairs") ?? "XBTUSD,EURUSD,ETHUSD,GBPUSD,AUDUSD";
    const pairs = pairsParam.split(",").map((p) => p.trim().toUpperCase()).filter((p) => PAIR_RE.test(p));
    if (!pairs.length) {
      return NextResponse.json({ error: "No valid pairs supplied" }, { status: 400 });
    }
    const res = await fetch(`${KRAKEN}/Ticker?pair=${pairs.join(",")}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`Kraken Ticker HTTP ${res.status}`);
    const json = await res.json();
    if (Array.isArray(json.error) && json.error.length) throw new Error(json.error.join(", "));
    return NextResponse.json({
      source: "kraken",
      prices: parseKrakenTicker(json),
      fetchedAt: Date.now(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: "Price feed unavailable",
        detail: err instanceof Error ? err.message : "Unknown error",
        fetchedAt: Date.now(),
      },
      { status: 502 },
    );
  }
}
