export interface Candle { t: number; o: number; h: number; l: number; c: number; v?: number }
export type Series = (number | null)[];
const closes = (cs: Candle[]) => cs.map(c => c.c);

export function sma(vals: number[], period: number): Series {
  return vals.map((_, i) => i < period - 1 ? null : vals.slice(i - period + 1, i + 1).reduce((a, b) => a + b, 0) / period);
}
export function ema(vals: number[], period: number): Series {
  const k = 2 / (period + 1); const out: Series = []; let prev: number | null = null;
  vals.forEach((v, i) => {
    if (i < period - 1) { out.push(null); return; }
    if (prev == null) prev = vals.slice(0, period).reduce((a, b) => a + b, 0) / period;
    else prev = v * k + prev * (1 - k);
    out.push(prev);
  });
  return out;
}
function smma(vals: number[], period: number): Series { // Wilder smoothing
  const out: Series = []; let prev: number | null = null;
  vals.forEach((v, i) => {
    if (i < period - 1) { out.push(null); return; }
    if (prev == null) prev = vals.slice(0, period).reduce((a, b) => a + b, 0) / period;
    else prev = (prev * (period - 1) + v) / period;
    out.push(prev);
  });
  return out;
}
const shift = (s: Series, n: number): Series => s.map((_, i) => i - n >= 0 ? s[i - n] : null);
const median = (cs: Candle[]) => cs.map(c => (c.h + c.l) / 2);

export function alligator(cs: Candle[]) {
  const m = median(cs);
  return { jaw: shift(smma(m, 13), 8), teeth: shift(smma(m, 8), 5), lips: shift(smma(m, 5), 3) };
}
export function fractals(cs: Candle[]) {
  const up: Series = cs.map(() => null), down: Series = cs.map(() => null);
  for (let i = 2; i < cs.length - 2; i++) {
    if (cs[i].h > cs[i-1].h && cs[i].h > cs[i-2].h && cs[i].h > cs[i+1].h && cs[i].h > cs[i+2].h) up[i] = cs[i].h;
    if (cs[i].l < cs[i-1].l && cs[i].l < cs[i-2].l && cs[i].l < cs[i+1].l && cs[i].l < cs[i+2].l) down[i] = cs[i].l;
  }
  return { up, down };
}
export function chaosBands(cs: Candle[], period = 30) {
  const upper: Series = [], lower: Series = [];
  cs.forEach((_, i) => {
    if (i < 2) { upper.push(null); lower.push(null); return; }
    const w = cs.slice(Math.max(0, i - period + 1), i + 1);
    upper.push(Math.max(...w.map(c => c.h))); lower.push(Math.min(...w.map(c => c.l)));
  });
  return { upper, lower };
}
export function bollinger(cs: Candle[], period = 20, mult = 2) {
  const c = closes(cs), mid = sma(c, period);
  const upper: Series = [], lower: Series = [];
  c.forEach((_, i) => {
    const m = mid[i];
    if (m == null) { upper.push(null); lower.push(null); return; }
    const w = c.slice(i - period + 1, i + 1);
    const sd = Math.sqrt(w.reduce((a, v) => a + (v - m) ** 2, 0) / period);
    upper.push(m + mult * sd); lower.push(m - mult * sd);
  });
  return { mid, upper, lower };
}
export function rsi(cs: Candle[], period = 14): Series {
  const c = closes(cs); const out: Series = cs.map(() => null);
  if (c.length <= period) return out;
  let gain = 0, loss = 0;
  for (let i = 1; i <= period; i++) { const d = c[i] - c[i-1]; if (d > 0) gain += d; else loss -= d; }
  gain /= period; loss /= period;
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  for (let i = period + 1; i < c.length; i++) {
    const d = c[i] - c[i-1];
    gain = (gain * (period - 1) + Math.max(d, 0)) / period;
    loss = (loss * (period - 1) + Math.max(-d, 0)) / period;
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
  }
  return out;
}
export function macd(cs: Candle[], fast = 12, slow = 26, signal = 9) {
  const c = closes(cs), ef = ema(c, fast), es = ema(c, slow);
  const line: Series = c.map((_, i) => ef[i] != null && es[i] != null ? (ef[i] as number) - (es[i] as number) : null);
  const vals = line.map(v => v ?? 0);
  const firstIdx = line.findIndex(v => v != null);
  const sigRaw = ema(vals.slice(Math.max(0, firstIdx)), signal);
  const sig: Series = c.map((_, i) => i - firstIdx >= 0 ? sigRaw[i - firstIdx] : null);
  const hist: Series = c.map((_, i) => line[i] != null && sig[i] != null ? (line[i] as number) - (sig[i] as number) : null);
  return { line, signal: sig, hist };
}
export function stochastic(cs: Candle[], kPeriod = 14, dPeriod = 3) {
  const k: Series = cs.map((c, i) => {
    if (i < kPeriod - 1) return null;
    const w = cs.slice(i - kPeriod + 1, i + 1);
    const hh = Math.max(...w.map(x => x.h)), ll = Math.min(...w.map(x => x.l));
    return hh === ll ? 50 : ((c.c - ll) / (hh - ll)) * 100;
  });
  const d: Series = k.map((_, i) => {
    const w = k.slice(i - dPeriod + 1, i + 1);
    return w.length === dPeriod && w.every(v => v != null) ? (w as number[]).reduce((a, b) => a + b, 0) / dPeriod : null;
  });
  return { k, d };
}
export function awesomeOscillator(cs: Candle[]): Series {
  const m = median(cs), f = sma(m, 5), s = sma(m, 34);
  return m.map((_, i) => f[i] != null && s[i] != null ? (f[i] as number) - (s[i] as number) : null);
}
export function adx(cs: Candle[], period = 14) {
  const n = cs.length;
  const tr: number[] = [0], pdm: number[] = [0], mdm: number[] = [0];
  for (let i = 1; i < n; i++) {
    tr.push(Math.max(cs[i].h - cs[i].l, Math.abs(cs[i].h - cs[i-1].c), Math.abs(cs[i].l - cs[i-1].c)));
    const up = cs[i].h - cs[i-1].h, dn = cs[i-1].l - cs[i].l;
    pdm.push(up > dn && up > 0 ? up : 0); mdm.push(dn > up && dn > 0 ? dn : 0);
  }
  const smooth = (vals: number[]) => {
    const out: Series = vals.map(() => null); let prev: number | null = null;
    vals.forEach((v, i) => {
      if (i < period) return;
      if (prev == null) prev = vals.slice(1, period + 1).reduce((a, b) => a + b, 0);
      else prev = prev - prev / period + v;
      out[i] = prev;
    });
    return out;
  };
  const str = smooth(tr), sp = smooth(pdm), sm = smooth(mdm);
  const pdi: Series = cs.map((_, i) => str[i] && sp[i] != null ? ((sp[i] as number) / (str[i] as number)) * 100 : null);
  const mdi: Series = cs.map((_, i) => str[i] && sm[i] != null ? ((sm[i] as number) / (str[i] as number)) * 100 : null);
  const dx: Series = cs.map((_, i) => pdi[i] != null && mdi[i] != null && ((pdi[i] as number) + (mdi[i] as number)) > 0
    ? (Math.abs((pdi[i] as number) - (mdi[i] as number)) / ((pdi[i] as number) + (mdi[i] as number))) * 100 : null);
  const adxOut: Series = cs.map(() => null);
  const dxVals = dx.filter(v => v != null) as number[];
  if (dxVals.length >= period) {
    let prev = dxVals.slice(0, period).reduce((a, b) => a + b, 0) / period;
    let count = 0;
    dx.forEach((v, i) => {
      if (v == null) return;
      count++;
      if (count === period) adxOut[i] = prev;
      else if (count > period) { prev = (prev * (period - 1) + v) / period; adxOut[i] = prev; }
    });
  }
  return { adx: adxOut, pdi, mdi };
}
export function parabolicSar(cs: Candle[], step = 0.02, max = 0.2): Series {
  const out: Series = cs.map(() => null);
  if (cs.length < 2) return out;
  let up = cs[1].c >= cs[0].c, af = step, ep = up ? cs[0].h : cs[0].l, sar = up ? cs[0].l : cs[0].h;
  out[0] = sar;
  for (let i = 1; i < cs.length; i++) {
    sar = sar + af * (ep - sar);
    if (up) {
      sar = Math.min(sar, cs[i-1].l, i > 1 ? cs[i-2].l : cs[i-1].l);
      if (cs[i].l < sar) { up = false; sar = ep; ep = cs[i].l; af = step; }
      else if (cs[i].h > ep) { ep = cs[i].h; af = Math.min(af + step, max); }
    } else {
      sar = Math.max(sar, cs[i-1].h, i > 1 ? cs[i-2].h : cs[i-1].h);
      if (cs[i].h > sar) { up = true; sar = ep; ep = cs[i].h; af = step; }
      else if (cs[i].l < ep) { ep = cs[i].l; af = Math.min(af + step, max); }
    }
    out[i] = sar;
  }
  return out;
}
export function ichimoku(cs: Candle[]) {
  const mid = (i: number, p: number) => {
    if (i < p - 1) return null;
    const w = cs.slice(i - p + 1, i + 1);
    return (Math.max(...w.map(c => c.h)) + Math.min(...w.map(c => c.l))) / 2;
  };
  const tenkan = cs.map((_, i) => mid(i, 9));
  const kijun = cs.map((_, i) => mid(i, 26));
  const senkouA = shift(cs.map((_, i) => tenkan[i] != null && kijun[i] != null ? ((tenkan[i] as number) + (kijun[i] as number)) / 2 : null), 26);
  const senkouB = shift(cs.map((_, i) => mid(i, 52)), 26);
  const chikou = shift(closes(cs), -26).map((v, i) => i + 26 < cs.length ? cs[i + 26].c : null);
  return { tenkan, kijun, senkouA, senkouB, chikou };
}
export function vwap(cs: Candle[]): Series {
  let pv = 0, vol = 0;
  return cs.map(c => {
    const tp = (c.h + c.l + c.c) / 3, v = c.v && c.v > 0 ? c.v : 1;
    pv += tp * v; vol += v;
    return pv / vol;
  });
}
export const lastVal = (s: Series): number | null => { for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return s[i]; return null; };
