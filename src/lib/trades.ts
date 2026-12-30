export type Direction = "BUY" | "SELL";
export type TradeResult = "open" | "win" | "loss" | "tie" | "cancelled";
export interface Trade {
  id: string; accountId: string; assetId: string; assetName: string;
  direction: Direction; amount: number; payout: number;
  entry: number; exit: number | null;
  openedAt: number; expiresAt: number; result: TradeResult; profit: number;
  kind: "classic" | "pending" | "express";
}
export function settleTrade(t: Trade, exitPrice: number | null): Trade {
  if (exitPrice == null || !isFinite(exitPrice)) return t; // never invent an exit price
  if (exitPrice === t.entry) return { ...t, exit: exitPrice, result: "tie", profit: 0 };
  const won = t.direction === "BUY" ? exitPrice > t.entry : exitPrice < t.entry;
  return { ...t, exit: exitPrice, result: won ? "win" : "loss", profit: won ? +(t.amount * t.payout / 100).toFixed(2) : -t.amount };
}
export const potentialProfit = (amount: number, payout: number) => +(amount * payout / 100).toFixed(2);
export function tradeStats(trades: Trade[]) {
  const settled = trades.filter(t => t.result === "win" || t.result === "loss" || t.result === "tie");
  const wins = settled.filter(t => t.result === "win").length;
  const losses = settled.filter(t => t.result === "loss").length;
  return {
    total: trades.length, open: trades.filter(t => t.result === "open").length,
    settled: settled.length, wins, losses,
    winRate: wins + losses ? Math.round(wins / (wins + losses) * 100) : 0,
    staked: +trades.reduce((a, t) => a + t.amount, 0).toFixed(2),
    netProfit: +settled.reduce((a, t) => a + t.profit, 0).toFixed(2),
  };
}
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
