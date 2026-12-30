import { describe, expect, it } from "vitest";
import { ema, macd, rsi, sma, type Candle } from "./indicators";
import { krakenResult, resolvePrice, deriveStatus } from "./feeds";
import { settleTrade, type Trade } from "./trades";
import { computeSignal } from "./signals";
import { assetById } from "./assets";

const mk = (n: number, fn: (i: number) => number): Candle[] =>
  Array.from({ length: n }, (_, i) => { const c = fn(i); return { t: i * 60000, o: c, h: c + 0.1, l: c - 0.1, c, v: 10 }; });

describe("indicators", () => {
  it("sma/ema warm-up nulls then values", () => {
    expect(sma([1,2,3,4], 2)).toEqual([null, 1.5, 2.5, 3.5]);
    expect(ema([1,2,3,4,5], 3)[4]).toBeCloseTo(4, 5);
  });
  it("rsi 100 on monotonic rise", () => {
    const r = rsi(mk(30, i => 100 + i));
    expect(r[r.length - 1]).toBe(100);
  });
  it("macd histogram positive on accelerating rise", () => {
    const m = macd(mk(80, i => 100 + i * i * 0.01));
    const h = m.hist.filter(v => v != null) as number[];
    expect(h[h.length - 1]).toBeGreaterThan(0);
  });
});

describe("kraken result-key bug fix", () => {
  it("finds ZEURZUSD when EURUSD requested", () => {
    expect(krakenResult({ ZEURZUSD: { c: ["1.08500"] } }, "EURUSD")?.c[0]).toBe("1.08500");
  });
  it("finds XXBTZUSD when XBTUSD requested", () => {
    expect(krakenResult({ XXBTZUSD: { c: ["97000"] } }, "XBTUSD")?.c[0]).toBe("97000");
  });
  it("ignores OHLC last key", () => {
    expect(krakenResult({ ZEURZUSD: [[1,2]], last: 123 }, "EURUSD")).toEqual([[1,2]]);
  });
  it("price falls back to candle close", () => {
    expect(resolvePrice(null, mk(3, i => 1.08 + i * 0.01))).toBeCloseTo(1.10);
    expect(resolvePrice(1.09, [])).toBe(1.09);
  });
  it("status LIVE with fresh price, OFFLINE without", () => {
    const a = assetById("EURUSD");
    expect(deriveStatus(a, 1.085, Date.now())).toBe("LIVE");
    expect(deriveStatus(assetById("WTI"), null, null)).toBe("N/A");
  });
});

describe("trades + signals", () => {
  const base: Trade = { id: "1", accountId: "demo", assetId: "EURUSD", assetName: "EUR/USD", direction: "BUY", amount: 10, payout: 92, entry: 1.08, exit: null, openedAt: 0, expiresAt: 60000, result: "open", profit: 0, kind: "classic" };
  it("win pays payout %, loss loses stake, tie refunds, null exit stays open", () => {
    expect(settleTrade(base, 1.09)).toMatchObject({ result: "win", profit: 9.2 });
    expect(settleTrade(base, 1.07)).toMatchObject({ result: "loss", profit: -10 });
    expect(settleTrade(base, 1.08)).toMatchObject({ result: "tie", profit: 0 });
    expect(settleTrade(base, null).result).toBe("open");
  });
  it("signal BUY on strong uptrend with votes", () => {
    const s = computeSignal(mk(90, i => 100 + i * 0.5));
    expect(s.direction).toBe("BUY");
    expect(s.votes.length).toBeGreaterThan(3);
  });
});
