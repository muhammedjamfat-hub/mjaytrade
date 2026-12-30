import type { Asset } from "./assets";
import type { Candle } from "./indicators";

export type FeedStatus = "LIVE" | "DELAYED" | "OFFLINE" | "MARKET CLOSED" | "N/A";
export interface Quote {
  assetId: string; price: number | null; candles: Candle[];
  status: FeedStatus; source: string; updatedAt: number | null; note?: string;
}

/**
 * Kraken returns result keys in its own canonical form, NOT the pair you
 * requested: EURUSD -> "ZEURZUSD", XBTUSD -> "XXBTZUSD", XDGUSD -> "XXDGZUSD",
 * GBPUSD -> "ZGBPZUSD", AUDUSD -> "ZAUDZUSD", ETHUSD -> "XETHZUSD".
 * Looking up result[requestedPair] therefore misses and yields no price —
 * that was the v1 "OFFLINE with candles loaded" bug. Always take the single
 * result entry (or match by suffix) instead of assuming the key.
 */
export function krakenResult<T>(result: Record<string, T> | undefined | null, requestedPair: string): T | null {
  if (!result) return null;
  if (result[requestedPair]) return result[requestedPair];
  const keys = Object.keys(result).filter(k => k !== "last");
  if (keys.length === 1) return result[keys[0]];
  const norm = (s: string) => s.replace(/^[XZ]/, "").replace(/Z(USD|EUR|GBP|JPY)$/, "$1");
  const match = keys.find(k => norm(k) === norm(requestedPair) || k.endsWith(requestedPair.slice(-3)));
  return match ? result[match] : null;
}

export function isMarketClosed(asset: Asset, now = new Date()): boolean {
  if (asset.crypto247) return false;
  const day = now.getUTCDay(), hour = now.getUTCHours();
  // Forex/gold/stocks/indices: closed Fri 22:00 UTC -> Sun 22:00 UTC
  if (day === 5 && hour >= 22) return true;
  if (day === 6) return true;
  if (day === 0 && hour < 22) return true;
  return false;
}

export function deriveStatus(asset: Asset, price: number | null, updatedAt: number | null, now = Date.now()): FeedStatus {
  if (asset.payout == null || asset.source === "none") return "N/A";
  if (price == null || updatedAt == null) return isMarketClosed(asset, new Date(now)) ? "MARKET CLOSED" : "OFFLINE";
  const ageSec = (now - updatedAt) / 1000;
  if (asset.source === "yahoo") return ageSec > 30 * 60 ? "MARKET CLOSED" : "DELAYED";
  if (ageSec > 180) return isMarketClosed(asset, new Date(now)) ? "MARKET CLOSED" : "OFFLINE";
  return "LIVE";
}

/** Price falls back to latest candle close so a ticker hiccup never blanks the price. */
export function resolvePrice(tickerPrice: number | null, candles: Candle[]): number | null {
  if (tickerPrice != null && isFinite(tickerPrice) && tickerPrice > 0) return tickerPrice;
  const last = candles[candles.length - 1];
  return last && isFinite(last.c) && last.c > 0 ? last.c : null;
}

export const tradable = (q: Quote | null) => !!q && q.price != null && (q.status === "LIVE" || q.status === "DELAYED");
