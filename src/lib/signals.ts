import { alligator, adx, awesomeOscillator, bollinger, ema, lastVal, macd, parabolicSar, rsi, stochastic, type Candle } from "./indicators";
export interface Vote { indicator: string; direction: "BUY" | "SELL"; reason: string }
export interface Signal { direction: "BUY" | "SELL" | "NEUTRAL"; score: number; agreement: number; votes: Vote[] }
const f = (v: number) => v.toFixed(5).replace(/0+$/, "").replace(/\.$/, "");
export function computeSignal(cs: Candle[]): Signal {
  const votes: Vote[] = [];
  if (cs.length < 35) return { direction: "NEUTRAL", score: 0, agreement: 0, votes };
  const price = cs[cs.length - 1].c;
  const c = cs.map(x => x.c);
  const e9 = lastVal(ema(c, 9)), e21 = lastVal(ema(c, 21));
  if (e9 != null && e21 != null && e9 !== e21) votes.push({ indicator: "EMA 9/21", direction: e9 > e21 ? "BUY" : "SELL", reason: `EMA9 ${f(e9)} ${e9 > e21 ? "above" : "below"} EMA21 ${f(e21)}` });
  const r = lastVal(rsi(cs));
  if (r != null) votes.push({ indicator: "RSI 14", direction: r >= 50 ? "BUY" : "SELL", reason: `RSI ${r.toFixed(1)}` });
  const m = macd(cs), hist = lastVal(m.hist);
  if (hist != null && hist !== 0) votes.push({ indicator: "MACD", direction: hist > 0 ? "BUY" : "SELL", reason: `Histogram ${hist.toFixed(5)}` });
  const bb = bollinger(cs), mid = lastVal(bb.mid);
  if (mid != null && price !== mid) votes.push({ indicator: "Bollinger", direction: price > mid ? "BUY" : "SELL", reason: `Price ${price > mid ? "above" : "below"} mid-band` });
  const st = stochastic(cs), k = lastVal(st.k), d = lastVal(st.d);
  if (k != null && d != null && k !== d) votes.push({ indicator: "Stochastic", direction: k > d ? "BUY" : "SELL", reason: `%K ${k.toFixed(1)} vs %D ${d.toFixed(1)}` });
  const ao = lastVal(awesomeOscillator(cs));
  if (ao != null && ao !== 0) votes.push({ indicator: "Awesome Oscillator", direction: ao > 0 ? "BUY" : "SELL", reason: `AO ${ao.toFixed(5)}` });
  const al = alligator(cs), lips = lastVal(al.lips), jaw = lastVal(al.jaw);
  if (lips != null && jaw != null && lips !== jaw) votes.push({ indicator: "Alligator", direction: lips > jaw ? "BUY" : "SELL", reason: lips > jaw ? "Lips > Jaw (uptrend)" : "Lips < Jaw (downtrend)" });
  const sar = lastVal(parabolicSar(cs));
  if (sar != null && price !== sar) votes.push({ indicator: "Parabolic SAR", direction: price > sar ? "BUY" : "SELL", reason: `Price ${price > sar ? "above" : "below"} SAR ${f(sar)}` });
  const ax = adx(cs), pdi = lastVal(ax.pdi), mdi = lastVal(ax.mdi), adxv = lastVal(ax.adx);
  if (pdi != null && mdi != null && pdi !== mdi) votes.push({ indicator: "ADX 14", direction: pdi > mdi ? "BUY" : "SELL", reason: `ADX ${adxv?.toFixed(1) ?? "—"}, +DI ${pdi.toFixed(1)} / −DI ${mdi.toFixed(1)}` });
  const buys = votes.filter(v => v.direction === "BUY").length;
  const sells = votes.length - buys;
  if (!votes.length || buys === sells) return { direction: "NEUTRAL", score: 0, agreement: votes.length ? 50 : 0, votes };
  const win = Math.max(buys, sells);
  return { direction: buys > sells ? "BUY" : "SELL", score: Math.round(win / votes.length * 100), agreement: Math.round(win / votes.length * 100), votes };
}
