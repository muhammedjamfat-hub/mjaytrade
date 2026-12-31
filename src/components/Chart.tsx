"use client";
import { useEffect, useRef, useState } from "react";
import {
  adx, alligator, awesomeOscillator, bollinger, chaosBands, ema, fractals, ichimoku,
  macd, parabolicSar, rsi, sma, stochastic, vwap, type Candle, type Series,
} from "@/lib/indicators";
import { fmtPrice } from "@/lib/assets";
import type { Trade } from "@/lib/trades";

interface Props {
  candles: Candle[]; price: number | null; decimals: number;
  indicators: string[]; settings: Record<string, number>; chartType?: string;
  gold: boolean; openTrades: Trade[];
}
const OSC = ["rsi", "macd", "stochastic", "ao", "adx"];

export default function Chart({ candles, price, decimals, indicators, settings, gold, openTrades, chartType = "candles" }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(0); // 0 = auto by screen width
  const [back, setBack] = useState(0); // candles panned into history
  const [cross, setCross] = useState<number | null>(null);
  const dragRef = useRef<{ x: number; back: number; moved: boolean } | null>(null);

  useEffect(() => {
    const canvas = ref.current, wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const draw = () => {
      const W = wrap.clientWidth, H = wrap.clientHeight;
      if (!W || !H) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      const ctx = canvas.getContext("2d"); if (!ctx) return;
      ctx.scale(dpr, dpr);
      // background
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      if (gold) { bg.addColorStop(0, "#1a1405"); bg.addColorStop(1, "#0d0a02"); }
      else { bg.addColorStop(0, "#0a1628"); bg.addColorStop(1, "#060d1a"); }
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const axisW = 58, timeH = 20;
      const oscId = OSC.find(o => indicators.includes(o));
      const oscH = oscId ? Math.round(H * 0.20) : 0;
      const plotW = W - axisW, plotH = H - timeH - oscH;
      const autoVisible = W < 520 ? 26 : W < 900 ? 36 : 48;
      const count = visible || autoVisible;
      const end = Math.max(count, candles.length - back);
      let view = candles.slice(Math.max(0, end - count), end);
      if (chartType === "heikin") {
        const ha: typeof view = [];
        view.forEach((cd, i) => {
          const close = (cd.o + cd.h + cd.l + cd.c) / 4;
          const open = i === 0 ? (cd.o + cd.c) / 2 : (ha[i - 1].o + ha[i - 1].c) / 2;
          ha.push({ t: cd.t, o: open, c: close, h: Math.max(cd.h, open, close), l: Math.min(cd.l, open, close) });
        });
        view = ha;
      }
      const offset = Math.max(0, end - count);
      if (!view.length) {
        ctx.fillStyle = "#8aa0b8"; ctx.font = "14px system-ui"; ctx.textAlign = "center";
        ctx.fillText("Waiting for real market data…", W / 2, H / 2);
        return;
      }
      // overlay series (full length, sliced to view)
      const closes = candles.map(c => c.c);
      const overlays: { s: Series; color: string; width?: number; dash?: number[] }[] = [];
      const has = (id: string) => indicators.includes(id);
      if (has("alligator")) { const a = alligator(candles); overlays.push({ s: a.jaw, color: "#3182ce" }, { s: a.teeth, color: "#e53e3e" }, { s: a.lips, color: "#38a169" }); }
      if (has("chaos")) { const b = chaosBands(candles); overlays.push({ s: b.upper, color: "rgba(160,120,220,0.7)", dash: [4, 4] }, { s: b.lower, color: "rgba(160,120,220,0.7)", dash: [4, 4] }); }
      if (has("ma")) overlays.push({ s: sma(closes, settings.ma || 20), color: "#ecc94b" });
      if (has("ema")) overlays.push({ s: ema(closes, settings.ema || 21), color: "#ed64a6" });
      if (has("bollinger")) { const b = bollinger(candles, settings.bb || 20); overlays.push({ s: b.mid, color: "rgba(99,179,237,0.8)" }, { s: b.upper, color: "rgba(99,179,237,0.45)" }, { s: b.lower, color: "rgba(99,179,237,0.45)" }); }
      if (has("ichimoku")) { const i = ichimoku(candles); overlays.push({ s: i.tenkan, color: "#fc8181" }, { s: i.kijun, color: "#63b3ed" }, { s: i.senkouA, color: "rgba(72,187,120,0.6)" }, { s: i.senkouB, color: "rgba(245,101,101,0.6)" }); }
      if (has("vwap")) overlays.push({ s: vwap(candles), color: "#b794f4", dash: [6, 3] });

      let min = Math.min(...view.map(c => c.l)), max = Math.max(...view.map(c => c.h));
      // Scale to price action: indicators far outside the candle range must not
      // squash the candles into half the chart (they simply draw off-plot).
      const range = max - min || max * 0.001;
      const loBound = min - range * 0.35, hiBound = max + range * 0.35;
      overlays.forEach(o => o.s.slice(offset).forEach(v => {
        if (v != null && isFinite(v) && v >= loBound && v <= hiBound) { min = Math.min(min, v); max = Math.max(max, v); }
      }));
      if (price != null) { min = Math.min(min, price); max = Math.max(max, price); }
      const pad = (max - min) * 0.12 || max * 0.001;
      min -= pad; max += pad;
      const x = (i: number) => (i + 0.5) * (plotW / view.length);
      const y = (v: number) => plotH - ((v - min) / (max - min)) * plotH;
      // grid + price axis
      ctx.font = "10px system-ui"; ctx.textAlign = "left";
      for (let g = 0; g <= 5; g++) {
        const v = min + (max - min) * g / 5, yy = y(v);
        ctx.strokeStyle = "rgba(120,150,190,0.12)"; ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke();
        ctx.fillStyle = "#7d93ad"; ctx.fillText(fmtPrice(v, decimals), plotW + 5, yy + 3);
      }
      for (let g = 0; g < view.length; g += 12) {
        ctx.strokeStyle = "rgba(120,150,190,0.07)"; ctx.beginPath(); ctx.moveTo(x(g), 0); ctx.lineTo(x(g), plotH); ctx.stroke();
      }
      // time axis
      ctx.textAlign = "center";
      view.forEach((c, i) => {
        if (i % 12 !== 0) return;
        const d = new Date(c.t);
        ctx.fillStyle = "#7d93ad";
        ctx.fillText(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, x(i), H - 6);
      });
      // high/low labels
      const hi = view.reduce((a, c) => c.h > a.h ? c : a, view[0]);
      const lo = view.reduce((a, c) => c.l < a.l ? c : a, view[0]);
      ctx.fillStyle = "#a8c0da"; ctx.textAlign = "left";
      ctx.fillText("▲ " + fmtPrice(hi.h, decimals), 8, Math.max(12, y(hi.h) - 6));
      ctx.fillText("▼ " + fmtPrice(lo.l, decimals), 8, Math.min(plotH - 4, y(lo.l) + 14));
      // overlay lines
      const drawLine = (s: Series, color: string, width = 1.4, dash: number[] = []) => {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
        let started = false;
        s.slice(offset).forEach((v, i) => {
          if (v == null || !isFinite(v)) { started = false; return; }
          if (!started) { ctx.moveTo(x(i), y(v)); started = true; } else ctx.lineTo(x(i), y(v));
        });
        ctx.stroke(); ctx.setLineDash([]);
      };
      overlays.forEach(o => drawLine(o.s, o.color, o.width, o.dash));
      // candles
      const cw = Math.max(3, (plotW / view.length) * 0.66);
      if (chartType === "line" || chartType === "area") {
        const grad = ctx.createLinearGradient(0, 0, 0, plotH);
        grad.addColorStop(0, gold ? "rgba(212,175,55,0.35)" : "rgba(34,197,94,0.35)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        if (chartType === "area") {
          ctx.beginPath();
          view.forEach((c, i) => { if (i === 0) ctx.moveTo(x(i), y(c.c)); else ctx.lineTo(x(i), y(c.c)); });
          ctx.lineTo(x(view.length - 1), plotH); ctx.lineTo(x(0), plotH); ctx.closePath();
          ctx.fillStyle = grad; ctx.fill();
        }
        ctx.beginPath();
        view.forEach((c, i) => { if (i === 0) ctx.moveTo(x(i), y(c.c)); else ctx.lineTo(x(i), y(c.c)); });
        ctx.strokeStyle = gold ? "#d4af37" : "#22c55e"; ctx.lineWidth = 2; ctx.stroke();
        const last = view[view.length - 1];
        ctx.beginPath(); ctx.arc(x(view.length - 1), y(last.c), 3.5, 0, Math.PI * 2);
        ctx.fillStyle = gold ? "#d4af37" : "#22c55e"; ctx.fill();
      } else view.forEach((c, i) => {
        const up = c.c >= c.o;
        const col = gold && i === view.length - 1 ? "#f0c850" : up ? "#1db954" : "#e63b4e";
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = chartType === "bars" ? 2 : 1;
        ctx.beginPath(); ctx.moveTo(x(i), y(c.h)); ctx.lineTo(x(i), y(c.l)); ctx.stroke();
        if (chartType === "bars") {
          ctx.beginPath(); ctx.moveTo(x(i) - cw / 2, y(c.o)); ctx.lineTo(x(i), y(c.o)); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(x(i), y(c.c)); ctx.lineTo(x(i) + cw / 2, y(c.c)); ctx.stroke();
        } else {
          const top = y(Math.max(c.o, c.c)), bot = y(Math.min(c.o, c.c));
          ctx.fillRect(x(i) - cw / 2, top, cw, Math.max(1.5, bot - top));
        }
      });
      // fractals
      if (has("fractals")) {
        const fr = fractals(candles);
        ctx.fillStyle = "#f6ad55";
        fr.up.slice(offset).forEach((v, i) => { if (v != null) { ctx.beginPath(); ctx.moveTo(x(i), y(v) - 10); ctx.lineTo(x(i) - 4, y(v) - 3); ctx.lineTo(x(i) + 4, y(v) - 3); ctx.fill(); } });
        fr.down.slice(offset).forEach((v, i) => { if (v != null) { ctx.beginPath(); ctx.moveTo(x(i), y(v) + 10); ctx.lineTo(x(i) - 4, y(v) + 3); ctx.lineTo(x(i) + 4, y(v) + 3); ctx.fill(); } });
      }
      // parabolic SAR dots
      if (has("sar")) {
        ctx.fillStyle = "#fbd38d";
        parabolicSar(candles).slice(offset).forEach((v, i) => { if (v != null) { ctx.beginPath(); ctx.arc(x(i), y(v), 1.8, 0, Math.PI * 2); ctx.fill(); } });
      }
      // open trade entry lines
      openTrades.forEach(t => {
        ctx.strokeStyle = t.direction === "BUY" ? "rgba(29,185,84,0.8)" : "rgba(230,59,78,0.8)";
        ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(0, y(t.entry)); ctx.lineTo(plotW, y(t.entry)); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = t.direction === "BUY" ? "#1db954" : "#e63b4e";
        ctx.fillText(`${t.direction} ${fmtPrice(t.entry, decimals)}`, 8, y(t.entry) - 4);
      });
      // current price line + pill + dashed vertical
      if (price != null) {
        const yy = y(price);
        const lastUp = view[view.length - 1].c >= view[view.length - 1].o;
        const col = gold ? "#d4af37" : lastUp ? "#1db954" : "#e63b4e";
        ctx.strokeStyle = col; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x(view.length - 1), 0); ctx.lineTo(x(view.length - 1), plotH); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        const label = fmtPrice(price, decimals);
        ctx.beginPath(); ctx.roundRect(plotW + 2, yy - 10, axisW - 4, 20, 5); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
        ctx.fillText(label, plotW + axisW / 2, yy + 3.5);
      }
      // crosshair (touch / drag inspection)
      if (cross != null && view[cross]) {
        const c = view[cross];
        ctx.strokeStyle = "rgba(226,232,240,0.55)"; ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x(cross), 0); ctx.lineTo(x(cross), plotH); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, y(c.c)); ctx.lineTo(plotW, y(c.c)); ctx.stroke();
        ctx.setLineDash([]);
        const d = new Date(c.t);
        const label = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}  O ${fmtPrice(c.o, decimals)}  H ${fmtPrice(c.h, decimals)}  L ${fmtPrice(c.l, decimals)}  C ${fmtPrice(c.c, decimals)}`;
        ctx.font = "bold 10px system-ui";
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = "rgba(2,10,24,0.92)";
        ctx.beginPath(); ctx.roundRect(Math.min(Math.max(4, x(cross) - tw / 2), Math.max(4, plotW - tw - 4)), 6, tw, 22, 6); ctx.fill();
        ctx.fillStyle = c.c >= c.o ? "#4ade80" : "#f87171"; ctx.textAlign = "center";
        ctx.fillText(label, Math.min(Math.max(4 + tw / 2, x(cross)), Math.max(4 + tw / 2, plotW - tw / 2 - 4)), 20);
      }
      if (back > 0) {
        ctx.fillStyle = "rgba(2,10,24,0.85)";
        ctx.beginPath(); ctx.roundRect(8, plotH - 30, 118, 22, 11); ctx.fill();
        ctx.fillStyle = "#fbbf24"; ctx.font = "bold 10px system-ui"; ctx.textAlign = "center";
        ctx.fillText("Viewing history", 67, plotH - 16);
      }
      // oscillator panel
      if (oscId && oscH > 30) {
        const top = plotH + 2, h = oscH - 6;
        ctx.strokeStyle = "rgba(120,150,190,0.25)"; ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(plotW, top); ctx.stroke();
        let series: { s: Series; color: string }[] = [], loV = 0, hiV = 100, label = "";
        if (oscId === "rsi") { series = [{ s: rsi(candles, settings.rsi || 14), color: "#b794f4" }]; label = `RSI ${settings.rsi || 14}`; }
        else if (oscId === "stochastic") { const s = stochastic(candles); series = [{ s: s.k, color: "#63b3ed" }, { s: s.d, color: "#f6ad55" }]; label = "Stochastic 14·3·3"; }
        else if (oscId === "macd") {
          const m = macd(candles); series = [{ s: m.line, color: "#63b3ed" }, { s: m.signal, color: "#f6ad55" }];
          const vals = [...m.line, ...m.signal, ...m.hist].filter(v => v != null) as number[];
          loV = Math.min(...vals, 0); hiV = Math.max(...vals, 0); label = "MACD 12·26·9";
          const zeroY = top + h - ((0 - loV) / (hiV - loV || 1)) * h;
          m.hist.slice(offset).forEach((v, i) => {
            if (v == null) return;
            const yy = top + h - ((v - loV) / (hiV - loV || 1)) * h;
            ctx.fillStyle = v >= 0 ? "rgba(29,185,84,0.6)" : "rgba(230,59,78,0.6)";
            ctx.fillRect(x(i) - cw / 2, Math.min(yy, zeroY), cw, Math.abs(zeroY - yy));
          });
        } else if (oscId === "ao") {
          const s = awesomeOscillator(candles); series = [{ s, color: "#4fd1c5" }];
          const vals = s.filter(v => v != null) as number[];
          loV = Math.min(...vals, 0); hiV = Math.max(...vals, 0); label = "Awesome Oscillator";
        } else if (oscId === "adx") {
          const a = adx(candles); series = [{ s: a.adx, color: "#ecc94b" }, { s: a.pdi, color: "#48bb78" }, { s: a.mdi, color: "#fc8181" }];
          label = "ADX 14";
        }
        if (oscId === "rsi" || oscId === "stochastic") {
          [30, 70].forEach(v => {
            const yy = top + h - (v / 100) * h;
            ctx.strokeStyle = "rgba(120,150,190,0.3)"; ctx.setLineDash([3, 4]);
            ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(plotW, yy); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = "#7d93ad"; ctx.textAlign = "left"; ctx.font = "9px system-ui";
            ctx.fillText(String(v), plotW + 5, yy + 3);
          });
        }
        series.forEach(({ s, color }) => {
          ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.beginPath();
          let started = false;
          s.slice(offset).forEach((v, i) => {
            if (v == null || !isFinite(v)) { started = false; return; }
            const yy = top + h - ((v - loV) / (hiV - loV || 1)) * h;
            if (!started) { ctx.moveTo(x(i), yy); started = true; } else ctx.lineTo(x(i), yy);
          });
          ctx.stroke();
        });
        const cur = series[0]?.s.filter(v => v != null).pop();
        ctx.fillStyle = "#a8c0da"; ctx.font = "10px system-ui"; ctx.textAlign = "left";
        ctx.fillText(label + (cur != null ? `  ${cur.toFixed(2)}` : "  needs more candles"), 8, top + 12);
      }
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [candles, price, decimals, indicators, settings, gold, openTrades, chartType, visible, back, cross]);

  const pickIndex = (clientX: number) => {
    const wrap = wrapRef.current; if (!wrap) return null;
    const rect = wrap.getBoundingClientRect();
    const W = rect.width, axisW = 58;
    const autoVisible = W < 520 ? 26 : W < 900 ? 36 : 48;
    const count = visible || autoVisible;
    const i = Math.floor(((clientX - rect.left) / (W - axisW)) * count);
    return Math.max(0, Math.min(count - 1, i));
  };
  return (
    <div ref={wrapRef} className="absolute inset-0 touch-none select-none"
      onPointerDown={e => { dragRef.current = { x: e.clientX, back, moved: false }; setCross(pickIndex(e.clientX)); }}
      onPointerMove={e => {
        if (!dragRef.current) return;
        const dx = e.clientX - dragRef.current.x;
        if (Math.abs(dx) > 14) {
          dragRef.current.moved = true;
          const per = 9;
          setBack(Math.max(0, Math.min(Math.max(0, candles.length - 20), dragRef.current.back + Math.round(dx / per))));
          setCross(null);
        } else setCross(pickIndex(e.clientX));
      }}
      onPointerUp={() => { dragRef.current = null; }}
      onPointerLeave={() => { dragRef.current = null; setCross(null); }}>
      <canvas ref={ref} />
      <div className="absolute left-2 top-2 z-20 flex flex-col gap-1">
        <button aria-label="Zoom in" onClick={() => setVisible(v => Math.max(14, (v || (wrapRef.current && wrapRef.current.clientWidth < 520 ? 26 : 48)) - 8))}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0d1b30]/90 text-lg font-black text-white ring-1 ring-white/25 backdrop-blur">+</button>
        <button aria-label="Zoom out" onClick={() => setVisible(v => Math.min(90, (v || (wrapRef.current && wrapRef.current.clientWidth < 520 ? 26 : 48)) + 10))}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0d1b30]/90 text-lg font-black text-white ring-1 ring-white/25 backdrop-blur">−</button>
        {back > 0 && (
          <button onClick={() => { setBack(0); setCross(null); }}
            className="rounded-full bg-emerald-600 px-3 text-xs font-black text-white">Live</button>
        )}
      </div>
    </div>
  );
}
