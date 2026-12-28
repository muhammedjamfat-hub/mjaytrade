import { describe, expect, it } from "vitest";
import { ASSETS, getAsset, isTradable, payoutLabel } from "./assets";
import { canTrade, feedStatus, isMarketClosed, parseKrakenTicker } from "./feeds";
import { profitFor, settleTrade, tradeStats, validateTradeInput } from "./trades";
import { generateSignal } from "./signals";
import type { Candle } from "./indicators";

describe("asset catalog", () => {
  it("has all five categories and the spec payouts", () => {
    expect(new Set(ASSETS.map((a) => a.category)).size).toBe(5);
    expect(getAsset("eurusd")?.payoutPct).toBe(92);
    expect(getAsset("btc")?.payoutPct).toBe(52);
    expect(getAsset("eth")?.payoutPct).toBe(41);
    expect(getAsset("xau")?.payoutPct).toBe(80);
    expect(getAsset("aapl")?.payoutPct).toBe(84);
    expect(getAsset("aus200")?.payoutPct).toBe(67);
  });
  it("WTI and XAG/EUR are N/A and untradable", () => {
    for (const id of ["wti", "xageur"]) {
      const a = getAsset(id)!;
      expect(a.payoutPct).toBeNull();
      expect(isTradable(a)).toBe(false);
      expect(payoutLabel(a)).toBe("⊘ N/A");
    }
  });
  it("no asset is labelled OTC", () => {
    expect(ASSETS.some((a) => /otc/i.test(a.name + a.symbol))).toBe(false);
  });
});

describe("feeds", () => {
  const eurusd = getAsset("eurusd")!;
  const btc = getAsset("btc")!;
  const monday = Date.UTC(2026, 11, 28, 12, 0); // Mon 28 Dec 2026
  it("fresh Kraken quote is LIVE and tradable", () => {
    expect(feedStatus(eurusd, monday - 1000, monday)).toBe("LIVE");
    expect(canTrade("LIVE")).toBe(true);
  });
  it("stale quote goes OFFLINE and pauses trading", () => {
    expect(feedStatus(eurusd, monday - 120_000, monday)).toBe("OFFLINE");
    expect(canTrade("OFFLINE")).toBe(false);
  });
  it("forex closed Fri 22:00 UTC to Sun 22:00 UTC; crypto 24/7", () => {
    const saturday = new Date(Date.UTC(2027, 0, 2, 12, 0)); // Sat
    expect(isMarketClosed(eurusd, saturday)).toBe(true);
    expect(isMarketClosed(btc, saturday)).toBe(false);
    const sundayEvening = new Date(Date.UTC(2027, 0, 3, 23, 0)); // Sun 23:00 UTC
    expect(isMarketClosed(eurusd, sundayEvening)).toBe(false);
  });
  it("delayed Yahoo quote is DELAYED, not LIVE", () => {
    const aapl = getAsset("aapl")!;
    expect(feedStatus(aapl, monday - 15 * 60_000, monday)).toBe("DELAYED");
  });
  it("parses Kraken ticker payloads", () => {
    const json = { error: [], result: { XXBTZUSD: { c: ["97000.5", "0.01"] } } };
    expect(parseKrakenTicker(json)).toEqual({ XXBTZUSD: 97000.5 });
    expect(parseKrakenTicker({})).toEqual({});
  });
});

describe("settlement", () => {
  it("BUY win pays stake + payout %", () => {
    expect(profitFor(10, 92)).toBe(9.2);
    const s = settleTrade({ direction: "BUY", amount: 10, payoutPct: 92, entryPrice: 1.1 }, 1.2);
    expect(s).toEqual({ outcome: "win", credit: 19.2, pnl: 9.2 });
  });
  it("SELL loss forfeits stake; tie refunds it", () => {
    expect(settleTrade({ direction: "SELL", amount: 10, payoutPct: 92, entryPrice: 1.1 }, 1.2).outcome).toBe("loss");
    expect(settleTrade({ direction: "SELL", amount: 10, payoutPct: 92, entryPrice: 1.1 }, 1.1))
      .toEqual({ outcome: "tie", credit: 10, pnl: 0 });
  });
  it("refuses to settle without a real exit price", () => {
    expect(() => settleTrade({ direction: "BUY", amount: 1, payoutPct: 92, entryPrice: 1 }, NaN)).toThrow();
  });
  it("validates amount, balance, N/A and paused feeds", () => {
    expect(validateTradeInput({ amount: 5, balance: 100, payoutPct: 92, feedCanTrade: true }).ok).toBe(true);
    expect(validateTradeInput({ amount: 500, balance: 100, payoutPct: 92, feedCanTrade: true }).ok).toBe(false);
    expect(validateTradeInput({ amount: 5, balance: 100, payoutPct: null, feedCanTrade: true }).ok).toBe(false);
    expect(validateTradeInput({ amount: 5, balance: 100, payoutPct: 92, feedCanTrade: false }).ok).toBe(false);
  });
  it("stats handle the empty case honestly", () => {
    expect(tradeStats([]).winRatePct).toBeNull();
  });
});

describe("signal engine", () => {
  const up: Candle[] = Array.from({ length: 80 }, (_, i) => {
    const close = 100 + i;
    return { time: i * 60_000, open: close, high: close + 0.5, low: close - 0.5, close, volume: 10 };
  });
  it("leans BUY in a clear uptrend with visible votes", () => {
    const s = generateSignal("btc", up);
    expect(s.direction).toBe("BUY");
    expect(s.votes.length).toBeGreaterThanOrEqual(7);
    expect(s.disclaimer).toMatch(/no outcome is guaranteed/i);
  });
  it("is NEUTRAL with too little data instead of inventing a signal", () => {
    expect(generateSignal("btc", up.slice(0, 10)).direction).toBe("NEUTRAL");
  });
});
