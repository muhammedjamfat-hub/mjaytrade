/**
 * Price-feed adapters and freshness rules.
 *
 * Honesty rules (carried over from the MJAYTRADE Space):
 * - Every quote carries its source and timestamp.
 * - Status is LIVE / DELAYED / OFFLINE / MARKET CLOSED / N/A.
 * - Stale or offline feeds PAUSE trading — prices are never invented,
 *   and settlement waits for a real price instead of faking one.
 * - Nothing is labelled OTC.
 */

import type { Asset, FeedSource } from "./assets";

export type FeedStatus = "LIVE" | "DELAYED" | "OFFLINE" | "MARKET CLOSED" | "N/A";

export interface Quote {
  assetId: string;
  price: number | null;
  source: FeedSource;
  /** Epoch ms when the provider says the price was struck (or fetch time). */
  quotedAt: number | null;
  fetchedAt: number;
  status: FeedStatus;
}

export const FEED_ENDPOINTS = {
  kraken: {
    name: "Kraken public API",
    ticker: "https://api.kraken.com/0/public/Ticker",
    ohlc: "https://api.kraken.com/0/public/OHLC",
    keyRequired: false,
    note: "Crypto + major FX. Real 1-minute candle backfill via OHLC.",
  },
  truefx: {
    name: "TrueFX tick rates",
    ticker: "https://webrates.truefx.com/rates/connect.html",
    keyRequired: false,
    note: "USD/JPY, EUR/JPY, EUR/CHF, USD/CHF tick rates.",
  },
  metals: {
    name: "Gold API (metals)",
    ticker: "https://api.gold-api.com/price",
    keyRequired: false,
    note: "XAU / XAG / XPD / XPT spot. e.g. GET /price/XAU.",
  },
  "yahoo-delayed": {
    name: "Yahoo Finance (delayed)",
    ticker: "https://query1.finance.yahoo.com/v8/finance/chart",
    keyRequired: false,
    note: "Stocks, indices, Brent, exotic crosses. Always labelled DELAYED with age.",
  },
  none: {
    name: "No reliable feed",
    ticker: "",
    keyRequired: false,
    note: "Shown as ⊘ N/A and untradable (WTI, XAG/EUR).",
  },
} as const;

/** Max quote age (ms) before a feed is considered stale/offline, per source. */
export const MAX_AGE_MS: Record<FeedSource, number> = {
  kraken: 30_000,
  truefx: 30_000,
  metals: 60_000,
  "yahoo-delayed": 30 * 60_000, // delayed quotes: usable, but labelled with age
  none: 0,
};

/**
 * Forex/gold market closure: Friday 22:00 UTC → Sunday 22:00 UTC.
 * Crypto trades 24/7. Stocks/indices follow their exchange hours;
 * when their delayed quote goes stale they fall to OFFLINE instead.
 */
export function isMarketClosed(asset: Asset, now = new Date()): boolean {
  if (asset.category === "Cryptocurrencies") return false;
  if (asset.category === "Stocks" || asset.category === "Indices") return false;
  const day = now.getUTCDay(); // 0 Sun … 6 Sat
  const hour = now.getUTCHours();
  if (day === 6) return true; // Saturday
  if (day === 5 && hour >= 22) return true; // Friday from 22:00 UTC
  if (day === 0 && hour < 22) return true; // Sunday until 22:00 UTC
  return false;
}

export function feedStatus(
  asset: Asset,
  quotedAt: number | null,
  now = Date.now(),
): FeedStatus {
  if (asset.feed === "none" || asset.payoutPct == null) return "N/A";
  if (isMarketClosed(asset, new Date(now))) return "MARKET CLOSED";
  if (quotedAt == null) return "OFFLINE";
  const age = now - quotedAt;
  if (age > MAX_AGE_MS[asset.feed]) return "OFFLINE";
  return asset.feed === "yahoo-delayed" ? "DELAYED" : "LIVE";
}

/** A trade may only open on a LIVE or (labelled) DELAYED quote. */
export const canTrade = (status: FeedStatus): boolean =>
  status === "LIVE" || status === "DELAYED";

/** Human age label, e.g. "12s ago", "4m ago". */
export function ageLabel(quotedAt: number | null, now = Date.now()): string {
  if (quotedAt == null) return "no quote yet";
  const sec = Math.max(0, Math.floor((now - quotedAt) / 1000));
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  return `${Math.floor(min / 60)}h ${min % 60}m ago`;
}

/** Parse a Kraken Ticker response into { pair: lastPrice }. */
export function parseKrakenTicker(json: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  const result = (json as { result?: Record<string, { c?: [string, string] }> })?.result;
  if (!result) return out;
  for (const [pair, data] of Object.entries(result)) {
    const last = data?.c?.[0];
    const price = last != null ? Number(last) : NaN;
    if (Number.isFinite(price)) out[pair] = price;
  }
  return out;
}
