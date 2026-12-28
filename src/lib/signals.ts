/**
 * Transparent indicator-vote signal engine (Insights / AI Trader).
 *
 * Each indicator casts a visible vote with its reason. The combined
 * score is shown to the user — there are no profit guarantees, no
 * fabricated traders, and no invented "copied N times" social proof.
 */

import {
  adx, alligator, awesomeOscillator, bollinger, ema, macd, parabolicSar,
  rsi, stochastic, type Candle,
} from "./indicators";
import type { Direction } from "./trades";

export interface IndicatorVote {
  indicator: string;
  vote: -1 | 0 | 1; // -1 sell, 0 neutral, +1 buy
  reason: string;
}

export interface Signal {
  assetId: string;
  direction: Direction | "NEUTRAL";
  /** -100 … +100, average vote strength. */
  score: number;
  /** 0 … 100, share of indicators agreeing with the direction. */
  confidence: number;
  votes: IndicatorVote[];
  generatedAt: number;
  disclaimer: string;
}

export const SIGNAL_DISCLAIMER =
  "Indicator-based signal for education only. Trading involves risk; no outcome is guaranteed.";

const last = (s: (number | null)[]): number | null => {
  for (let i = s.length - 1; i >= 0; i--) if (s[i] != null) return s[i];
  return null;
};
const prev = (s: (number | null)[]): number | null => {
  let seen = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] != null && ++seen === 2) return s[i];
  }
  return null;
};

export function generateSignal(assetId: string, candles: Candle[], now = Date.now()): Signal {
  const votes: IndicatorVote[] = [];
  if (candles.length < 35) {
    return {
      assetId, direction: "NEUTRAL", score: 0, confidence: 0,
      votes: [{ indicator: "Data", vote: 0, reason: `Only ${candles.length} candles — need 35+ for a signal` }],
      generatedAt: now, disclaimer: SIGNAL_DISCLAIMER,
    };
  }
  const price = candles[candles.length - 1].close;

  // EMA 9/21 trend
  const closes = candles.map((c) => c.close);
  const e9 = last(ema(closes, 9));
  const e21 = last(ema(closes, 21));
  if (e9 != null && e21 != null) {
    votes.push({
      indicator: "EMA 9/21",
      vote: e9 > e21 ? 1 : e9 < e21 ? -1 : 0,
      reason: `EMA9 ${e9.toFixed(5)} ${e9 > e21 ? "above" : "below"} EMA21 ${e21.toFixed(5)}`,
    });
  }

  // RSI momentum / extremes
  const r = last(rsi(candles, 14));
  if (r != null) {
    votes.push({
      indicator: "RSI 14",
      vote: r >= 70 ? -1 : r <= 30 ? 1 : r > 50 ? 1 : r < 50 ? -1 : 0,
      reason: `RSI ${r.toFixed(1)}${r >= 70 ? " (overbought)" : r <= 30 ? " (oversold)" : ""}`,
    });
  }

  // MACD histogram
  const m = macd(candles);
  const h = last(m.histogram);
  const hPrev = prev(m.histogram);
  if (h != null) {
    votes.push({
      indicator: "MACD",
      vote: h > 0 ? 1 : h < 0 ? -1 : 0,
      reason: `Histogram ${h.toFixed(5)}${hPrev != null ? (h > hPrev ? ", rising" : ", falling") : ""}`,
    });
  }

  // Bollinger position
  const bb = bollinger(candles);
  const upper = last(bb.upper);
  const lower = last(bb.lower);
  const middle = last(bb.middle);
  if (upper != null && lower != null && middle != null) {
    votes.push({
      indicator: "Bollinger",
      vote: price >= upper ? -1 : price <= lower ? 1 : price > middle ? 1 : -1,
      reason: price >= upper ? "Price at upper band" : price <= lower ? "Price at lower band" : `Price ${price > middle ? "above" : "below"} mid-band`,
    });
  }

  // Stochastic
  const st = stochastic(candles);
  const k = last(st.k);
  const d = last(st.d);
  if (k != null && d != null) {
    votes.push({
      indicator: "Stochastic",
      vote: k >= 80 ? -1 : k <= 20 ? 1 : k > d ? 1 : k < d ? -1 : 0,
      reason: `%K ${k.toFixed(1)} vs %D ${d.toFixed(1)}`,
    });
  }

  // Awesome Oscillator
  const ao = last(awesomeOscillator(candles));
  if (ao != null) {
    votes.push({ indicator: "Awesome Oscillator", vote: ao > 0 ? 1 : ao < 0 ? -1 : 0, reason: `AO ${ao.toFixed(5)}` });
  }

  // Alligator alignment
  const al = alligator(candles);
  const lips = last(al.lips);
  const teeth = last(al.teeth);
  const jaw = last(al.jaw);
  if (lips != null && teeth != null && jaw != null) {
    const bullish = lips > teeth && teeth > jaw;
    const bearish = lips < teeth && teeth < jaw;
    votes.push({
      indicator: "Alligator",
      vote: bullish ? 1 : bearish ? -1 : 0,
      reason: bullish ? "Lips > Teeth > Jaw (uptrend)" : bearish ? "Lips < Teeth < Jaw (downtrend)" : "Lines intertwined (ranging)",
    });
  }

  // Parabolic SAR position
  const sar = last(parabolicSar(candles));
  if (sar != null) {
    votes.push({
      indicator: "Parabolic SAR",
      vote: price > sar ? 1 : price < sar ? -1 : 0,
      reason: `Price ${price > sar ? "above" : "below"} SAR ${sar.toFixed(5)}`,
    });
  }

  // ADX trend strength (direction from +DI/−DI, only when trend is real)
  const a = adx(candles);
  const adxVal = last(a.adx);
  const pdi = last(a.plusDi);
  const mdi = last(a.minusDi);
  if (adxVal != null && pdi != null && mdi != null) {
    votes.push({
      indicator: "ADX 14",
      vote: adxVal < 20 ? 0 : pdi > mdi ? 1 : -1,
      reason: `ADX ${adxVal.toFixed(1)}${adxVal < 20 ? " (weak trend)" : ""}, +DI ${pdi.toFixed(1)} / −DI ${mdi.toFixed(1)}`,
    });
  }

  const sum = votes.reduce((acc, v) => acc + v.vote, 0);
  const score = votes.length ? Math.round((sum / votes.length) * 100) : 0;
  const direction: Signal["direction"] = score >= 20 ? "BUY" : score <= -20 ? "SELL" : "NEUTRAL";
  const agreeing = votes.filter((v) =>
    direction === "BUY" ? v.vote === 1 : direction === "SELL" ? v.vote === -1 : v.vote === 0,
  ).length;
  const confidence = votes.length ? Math.round((agreeing / votes.length) * 100) : 0;

  return { assetId, direction, score, confidence, votes, generatedAt: now, disclaimer: SIGNAL_DISCLAIMER };
}
