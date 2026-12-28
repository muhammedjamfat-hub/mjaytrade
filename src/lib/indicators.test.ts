import { describe, expect, it } from "vitest";
import {
  adx, alligator, awesomeOscillator, bollinger, ema, fractals, ichimoku,
  macd, parabolicSar, rsi, sma, stochastic, vwap, type Candle,
} from "./indicators";

const mk = (closes: number[]): Candle[] =>
  closes.map((close, i) => ({
    time: i * 60_000, open: close, high: close + 0.5, low: close - 0.5, close, volume: 10,
  }));

const ramp = mk(Array.from({ length: 80 }, (_, i) => 100 + i)); // steady uptrend
const flat = mk(Array.from({ length: 80 }, () => 100));

describe("sma/ema", () => {
  it("sma computes trailing average with null warm-up", () => {
    const s = sma([1, 2, 3, 4], 2);
    expect(s).toEqual([null, 1.5, 2.5, 3.5]);
  });
  it("ema seeds from SMA then recurses", () => {
    const e = ema([1, 2, 3, 4, 5], 3);
    expect(e[2]).toBe(2);
    expect(e[3]).toBeCloseTo(3);
    expect(e[4]).toBeCloseTo(4);
  });
});

describe("rsi", () => {
  it("is 100 in a pure uptrend", () => {
    const r = rsi(ramp);
    expect(r[r.length - 1]).toBe(100);
  });
  it("stays within 0..100 on mixed data", () => {
    const mixed = mk(Array.from({ length: 60 }, (_, i) => 100 + Math.sin(i / 3) * 5));
    for (const v of rsi(mixed)) if (v != null) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(100);
  });
});

describe("macd/bollinger/stochastic/ao", () => {
  it("macd histogram is positive in an accelerating uptrend", () => {
    // A perfectly linear ramp makes MACD converge (histogram → 0),
    // so use an accelerating series where momentum is genuinely rising.
    const m = macd(mk(Array.from({ length: 80 }, (_, i) => 100 + i * i * 0.05)));
    expect(m.histogram[m.histogram.length - 1]).toBeGreaterThan(0);
  });
  it("bollinger bands collapse on flat prices", () => {
    const b = bollinger(flat);
    const i = flat.length - 1;
    expect(b.upper[i]).toBe(100);
    expect(b.lower[i]).toBe(100);
  });
  it("stochastic %K is high when closing near highs", () => {
    const s = stochastic(ramp);
    expect(s.k[s.k.length - 1]).toBeGreaterThan(80);
  });
  it("ao is positive in an uptrend, null during warm-up", () => {
    const ao = awesomeOscillator(ramp);
    expect(ao[0]).toBeNull();
    expect(ao[ao.length - 1]).toBeGreaterThan(0);
  });
});

describe("adx/sar/alligator/fractals/ichimoku/vwap", () => {
  it("adx shows +DI above -DI in an uptrend", () => {
    const a = adx(ramp);
    const i = ramp.length - 1;
    expect(a.plusDi[i]).toBeGreaterThan(a.minusDi[i] as number);
    expect(a.adx[i]).not.toBeNull();
  });
  it("sar sits below price in an uptrend", () => {
    const s = parabolicSar(ramp);
    expect(s[s.length - 1]).toBeLessThan(ramp[ramp.length - 1].close);
  });
  it("alligator lips > teeth > jaw in an uptrend", () => {
    const a = alligator(ramp);
    const i = ramp.length - 1;
    expect(a.lips[i]).toBeGreaterThan(a.teeth[i] as number);
    expect(a.teeth[i]).toBeGreaterThan(a.jaw[i] as number);
  });
  it("finds an up fractal at a clear peak", () => {
    const c = mk([1, 2, 5, 2, 1, 2, 3]);
    c[2].high = 10;
    expect(fractals(c)).toContainEqual({ index: 2, type: "up", price: 10 });
  });
  it("ichimoku tenkan above kijun in an uptrend", () => {
    const ich = ichimoku(ramp);
    const i = ramp.length - 1;
    expect(ich.tenkan[i]).toBeGreaterThan(ich.kijun[i] as number);
  });
  it("vwap of flat prices equals the price", () => {
    const v = vwap(flat);
    expect(v[v.length - 1]).toBeCloseTo(100);
  });
  it("vwap is null without volume", () => {
    const noVol = flat.map((c) => ({ ...c, volume: 0 }));
    expect(vwap(noVol)[10]).toBeNull();
  });
});
