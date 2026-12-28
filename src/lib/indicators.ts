/**
 * Technical indicators — pure functions over OHLC candles.
 * Every series is aligned to the input length; values that cannot be
 * computed yet (warm-up period) are `null`, never fabricated.
 */

export interface Candle {
  time: number; // epoch ms
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export type Series = (number | null)[];

const closes = (c: Candle[]) => c.map((x) => x.close);
const median = (c: Candle) => (c.high + c.low) / 2;

/** Simple moving average. */
export function sma(values: number[], period: number): Series {
  if (period < 1) throw new Error("period must be >= 1");
  const out: Series = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/** Exponential moving average, seeded with the SMA of the first period. */
export function ema(values: number[], period: number): Series {
  if (period < 1) throw new Error("period must be >= 1");
  const out: Series = Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

/** Wilder's smoothed moving average (SMMA), used by Alligator/ADX/RSI. */
export function smma(values: number[], period: number): Series {
  const out: Series = Array(values.length).fill(null);
  if (values.length < period) return out;
  let prev = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = (prev * (period - 1) + values[i]) / period;
    out[i] = prev;
  }
  return out;
}

/** Relative Strength Index (Wilder). 0–100. */
export function rsi(candles: Candle[], period = 14): Series {
  const v = closes(candles);
  const out: Series = Array(v.length).fill(null);
  if (v.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = v[i] - v[i - 1];
    if (d > 0) gain += d;
    else loss -= d;
  }
  gain /= period;
  loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}

export interface MacdResult { macd: Series; signal: Series; histogram: Series }

/** MACD (default 12, 26, 9). */
export function macd(candles: Candle[], fast = 12, slow = 26, signalPeriod = 9): MacdResult {
  const v = closes(candles);
  const f = ema(v, fast);
  const s = ema(v, slow);
  const line: Series = v.map((_, i) => (f[i] != null && s[i] != null ? (f[i] as number) - (s[i] as number) : null));
  const firstIdx = line.findIndex((x) => x != null);
  const sig: Series = Array(v.length).fill(null);
  if (firstIdx >= 0) {
    const tail = line.slice(firstIdx) as number[];
    const sigTail = ema(tail, signalPeriod);
    sigTail.forEach((x, i) => { sig[firstIdx + i] = x; });
  }
  const histogram: Series = line.map((x, i) => (x != null && sig[i] != null ? x - (sig[i] as number) : null));
  return { macd: line, signal: sig, histogram };
}

export interface BollingerResult { upper: Series; middle: Series; lower: Series }

/** Bollinger Bands (default 20, 2σ, population stdev). */
export function bollinger(candles: Candle[], period = 20, mult = 2): BollingerResult {
  const v = closes(candles);
  const middle = sma(v, period);
  const upper: Series = Array(v.length).fill(null);
  const lower: Series = Array(v.length).fill(null);
  for (let i = period - 1; i < v.length; i++) {
    const slice = v.slice(i - period + 1, i + 1);
    const mean = middle[i] as number;
    const sd = Math.sqrt(slice.reduce((a, x) => a + (x - mean) ** 2, 0) / period);
    upper[i] = mean + mult * sd;
    lower[i] = mean - mult * sd;
  }
  return { upper, middle, lower };
}

export interface StochasticResult { k: Series; d: Series }

/** Stochastic oscillator %K/%D (default 14, 3). */
export function stochastic(candles: Candle[], period = 14, smoothK = 3): StochasticResult {
  const raw: Series = Array(candles.length).fill(null);
  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const hh = Math.max(...slice.map((c) => c.high));
    const ll = Math.min(...slice.map((c) => c.low));
    raw[i] = hh === ll ? 50 : ((candles[i].close - ll) / (hh - ll)) * 100;
  }
  const smooth = (s: Series, p: number): Series => {
    const out: Series = Array(s.length).fill(null);
    for (let i = 0; i < s.length; i++) {
      const slice = s.slice(i - p + 1, i + 1);
      if (slice.length === p && slice.every((x) => x != null)) {
        out[i] = (slice as number[]).reduce((a, b) => a + b, 0) / p;
      }
    }
    return out;
  };
  const k = smooth(raw, smoothK);
  return { k, d: smooth(k, 3) };
}

/** Awesome Oscillator: SMA5(median) − SMA34(median). */
export function awesomeOscillator(candles: Candle[]): Series {
  const m = candles.map(median);
  const a = sma(m, 5);
  const b = sma(m, 34);
  return m.map((_, i) => (a[i] != null && b[i] != null ? (a[i] as number) - (b[i] as number) : null));
}

export interface AdxResult { adx: Series; plusDi: Series; minusDi: Series }

/** Average Directional Index (Wilder, default 14). */
export function adx(candles: Candle[], period = 14): AdxResult {
  const n = candles.length;
  const out: AdxResult = {
    adx: Array(n).fill(null), plusDi: Array(n).fill(null), minusDi: Array(n).fill(null),
  };
  if (n <= period * 2) return out;
  const tr: number[] = [0];
  const plusDm: number[] = [0];
  const minusDm: number[] = [0];
  for (let i = 1; i < n; i++) {
    const c = candles[i];
    const p = candles[i - 1];
    tr.push(Math.max(c.high - c.low, Math.abs(c.high - p.close), Math.abs(c.low - p.close)));
    const up = c.high - p.high;
    const down = p.low - c.low;
    plusDm.push(up > down && up > 0 ? up : 0);
    minusDm.push(down > up && down > 0 ? down : 0);
  }
  const smooth = (arr: number[]) => {
    const s: (number | null)[] = Array(n).fill(null);
    let sum = arr.slice(1, period + 1).reduce((a, b) => a + b, 0);
    s[period] = sum;
    for (let i = period + 1; i < n; i++) {
      sum = sum - sum / period + arr[i];
      s[i] = sum;
    }
    return s;
  };
  const trS = smooth(tr);
  const pS = smooth(plusDm);
  const mS = smooth(minusDm);
  const dx: Series = Array(n).fill(null);
  for (let i = period; i < n; i++) {
    if (!trS[i]) continue;
    const pdi = (100 * (pS[i] as number)) / (trS[i] as number);
    const mdi = (100 * (mS[i] as number)) / (trS[i] as number);
    out.plusDi[i] = pdi;
    out.minusDi[i] = mdi;
    dx[i] = pdi + mdi === 0 ? 0 : (100 * Math.abs(pdi - mdi)) / (pdi + mdi);
  }
  const dxValues = dx.slice(period).filter((x): x is number => x != null);
  if (dxValues.length >= period) {
    let prev = dxValues.slice(0, period).reduce((a, b) => a + b, 0) / period;
    out.adx[period + period - 1] = prev;
    for (let i = period; i < dxValues.length; i++) {
      prev = (prev * (period - 1) + dxValues[i]) / period;
      out.adx[period + i] = prev;
    }
  }
  return out;
}

/** Parabolic SAR (step 0.02, max 0.2). */
export function parabolicSar(candles: Candle[], step = 0.02, max = 0.2): Series {
  const n = candles.length;
  const out: Series = Array(n).fill(null);
  if (n < 2) return out;
  let long = candles[1].close >= candles[0].close;
  let sar = long ? candles[0].low : candles[0].high;
  let ep = long ? candles[0].high : candles[0].low;
  let af = step;
  out[0] = sar;
  for (let i = 1; i < n; i++) {
    sar = sar + af * (ep - sar);
    if (long) {
      sar = Math.min(sar, candles[i - 1].low, i > 1 ? candles[i - 2].low : candles[i - 1].low);
      if (candles[i].low < sar) {
        long = false; sar = ep; ep = candles[i].low; af = step;
      } else if (candles[i].high > ep) {
        ep = candles[i].high; af = Math.min(af + step, max);
      }
    } else {
      sar = Math.max(sar, candles[i - 1].high, i > 1 ? candles[i - 2].high : candles[i - 1].high);
      if (candles[i].high > sar) {
        long = true; sar = ep; ep = candles[i].high; af = step;
      } else if (candles[i].low < ep) {
        ep = candles[i].low; af = Math.min(af + step, max);
      }
    }
    out[i] = sar;
  }
  return out;
}

export interface AlligatorResult { jaw: Series; teeth: Series; lips: Series }

/**
 * Bill Williams Alligator: SMMA of median price, 13/8/5,
 * shifted forward 8/5/3 bars respectively.
 */
export function alligator(candles: Candle[]): AlligatorResult {
  const m = candles.map(median);
  const shift = (s: Series, by: number): Series => {
    const out: Series = Array(s.length).fill(null);
    s.forEach((x, i) => { if (i + by < s.length) out[i + by] = x; });
    return out;
  };
  return {
    jaw: shift(smma(m, 13), 8),
    teeth: shift(smma(m, 8), 5),
    lips: shift(smma(m, 5), 3),
  };
}

export interface Fractal { index: number; type: "up" | "down"; price: number }

/** Bill Williams fractals (5-bar pattern). */
export function fractals(candles: Candle[]): Fractal[] {
  const out: Fractal[] = [];
  for (let i = 2; i < candles.length - 2; i++) {
    const h = candles[i].high;
    const l = candles[i].low;
    if (h > candles[i - 1].high && h > candles[i - 2].high && h > candles[i + 1].high && h > candles[i + 2].high) {
      out.push({ index: i, type: "up", price: h });
    }
    if (l < candles[i - 1].low && l < candles[i - 2].low && l < candles[i + 1].low && l < candles[i + 2].low) {
      out.push({ index: i, type: "down", price: l });
    }
  }
  return out;
}

export interface IchimokuResult {
  tenkan: Series; kijun: Series; senkouA: Series; senkouB: Series; chikou: Series;
}

/** Ichimoku Kinko Hyo (9, 26, 52), cloud displaced 26 bars forward. */
export function ichimoku(candles: Candle[]): IchimokuResult {
  const n = candles.length;
  const mid = (period: number): Series => {
    const out: Series = Array(n).fill(null);
    for (let i = period - 1; i < n; i++) {
      const slice = candles.slice(i - period + 1, i + 1);
      out[i] = (Math.max(...slice.map((c) => c.high)) + Math.min(...slice.map((c) => c.low))) / 2;
    }
    return out;
  };
  const tenkan = mid(9);
  const kijun = mid(26);
  const senkouBraw = mid(52);
  const senkouA: Series = Array(n).fill(null);
  const senkouB: Series = Array(n).fill(null);
  const chikou: Series = Array(n).fill(null);
  for (let i = 0; i < n; i++) {
    if (i + 26 < n && tenkan[i] != null && kijun[i] != null) {
      senkouA[i + 26] = ((tenkan[i] as number) + (kijun[i] as number)) / 2;
    }
    if (i + 26 < n && senkouBraw[i] != null) senkouB[i + 26] = senkouBraw[i];
    if (i - 26 >= 0) chikou[i - 26] = candles[i].close;
  }
  return { tenkan, kijun, senkouA, senkouB, chikou };
}

/** Volume-weighted average price (cumulative over the supplied window). */
export function vwap(candles: Candle[]): Series {
  const out: Series = Array(candles.length).fill(null);
  let pv = 0;
  let vol = 0;
  candles.forEach((c, i) => {
    const typical = (c.high + c.low + c.close) / 3;
    const v = c.volume ?? 0;
    pv += typical * v;
    vol += v;
    out[i] = vol > 0 ? pv / vol : null;
  });
  return out;
}

/** Fractal Chaos Bands: rolling max/min of fractal prices (default lookback 30). */
export function fractalChaosBands(candles: Candle[], lookback = 30): { upper: Series; lower: Series } {
  const fr = fractals(candles);
  const upper: Series = Array(candles.length).fill(null);
  const lower: Series = Array(candles.length).fill(null);
  let lastUp: number | null = null;
  let lastDown: number | null = null;
  const byIndex = new Map<number, Fractal[]>();
  fr.forEach((f) => byIndex.set(f.index + 2, [...(byIndex.get(f.index + 2) ?? []), f])); // confirmed 2 bars later
  for (let i = 0; i < candles.length; i++) {
    for (const f of byIndex.get(i) ?? []) {
      if (f.type === "up") lastUp = f.price;
      else lastDown = f.price;
    }
    // Expire stale bands beyond lookback without a fresh fractal.
    const recent = fr.some((f) => f.index + 2 <= i && i - (f.index + 2) <= lookback);
    upper[i] = recent ? lastUp : null;
    lower[i] = recent ? lastDown : null;
  }
  return { upper, lower };
}

export const INDICATOR_CATALOG = [
  { id: "alligator", name: "Alligator", params: "13 · 8 · 5" },
  { id: "fractals", name: "Fractals", params: "5-bar" },
  { id: "chaos-bands", name: "Fractal Chaos Bands", params: "30" },
  { id: "ma", name: "Moving Average", params: "SMA 20" },
  { id: "ema", name: "EMA", params: "9 / 21" },
  { id: "rsi", name: "RSI", params: "14" },
  { id: "macd", name: "MACD", params: "12 · 26 · 9" },
  { id: "bollinger", name: "Bollinger Bands", params: "20 · 2σ" },
  { id: "stochastic", name: "Stochastic", params: "14 · 3 · 3" },
  { id: "ao", name: "Awesome Oscillator", params: "5 · 34" },
  { id: "adx", name: "ADX", params: "14" },
  { id: "sar", name: "Parabolic SAR", params: "0.02 · 0.2" },
  { id: "ichimoku", name: "Ichimoku", params: "9 · 26 · 52" },
  { id: "vwap", name: "VWAP", params: "session" },
] as const;
