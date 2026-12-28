/**
 * Trade types and settlement logic.
 * Settlement uses real feed prices only; if no real exit price exists yet,
 * the trade stays open/pending — an exit price is never invented.
 */

export type Direction = "BUY" | "SELL";
export type TradeKind = "classic" | "pending" | "express";
export type AccountKind =
  | "real"        // $0, not activated until licensing/KYC/gateway approval
  | "gold"        // in-app G currency, not cash, not withdrawable as money
  | "demo"
  | "forex-mt5-demo"
  | "forex-mt4-demo"
  | "shares-demo";

export interface Trade {
  id: string;
  assetId: string;
  direction: Direction;
  kind: TradeKind;
  account: AccountKind;
  /** Stake in account currency (USD for demo, G for gold). */
  amount: number;
  /** Profit % locked in at entry. */
  payoutPct: number;
  entryPrice: number;
  openedAt: number; // epoch ms
  expiresAt: number; // epoch ms
  exitPrice?: number;
  settledAt?: number;
  outcome?: "win" | "loss" | "tie";
  /** Net P/L in account currency once settled. */
  pnl?: number;
}

export interface Settlement {
  outcome: "win" | "loss" | "tie";
  /** Amount credited back to the balance (stake + profit, stake, or 0). */
  credit: number;
  pnl: number;
}

/** Profit on a win, e.g. profitFor(10, 92) === 9.2 */
export const profitFor = (amount: number, payoutPct: number): number =>
  round2((amount * payoutPct) / 100);

export const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Settle a directional (fixed-time) trade.
 * BUY wins when exit > entry; SELL wins when exit < entry; equal = tie (stake back).
 */
export function settleTrade(
  trade: Pick<Trade, "direction" | "amount" | "payoutPct" | "entryPrice">,
  exitPrice: number,
): Settlement {
  if (!Number.isFinite(exitPrice) || exitPrice <= 0) {
    throw new Error("Cannot settle without a real exit price");
  }
  if (exitPrice === trade.entryPrice) {
    return { outcome: "tie", credit: trade.amount, pnl: 0 };
  }
  const won =
    trade.direction === "BUY"
      ? exitPrice > trade.entryPrice
      : exitPrice < trade.entryPrice;
  if (won) {
    const profit = profitFor(trade.amount, trade.payoutPct);
    return { outcome: "win", credit: round2(trade.amount + profit), pnl: profit };
  }
  return { outcome: "loss", credit: 0, pnl: -trade.amount };
}

export function validateTradeInput(input: {
  amount: number;
  balance: number;
  payoutPct: number | null;
  feedCanTrade: boolean;
}): { ok: true } | { ok: false; reason: string } {
  if (input.payoutPct == null) return { ok: false, reason: "Asset is N/A and cannot be traded" };
  if (!input.feedCanTrade) return { ok: false, reason: "Feed is offline or market is closed — trading paused" };
  if (!Number.isFinite(input.amount) || input.amount <= 0) return { ok: false, reason: "Amount must be greater than 0" };
  if (input.amount > input.balance) return { ok: false, reason: "Amount exceeds balance" };
  return { ok: true };
}

export interface TradeStats {
  total: number;
  wins: number;
  losses: number;
  ties: number;
  winRatePct: number | null; // null when no settled trades
  netPnl: number;
}

export function tradeStats(trades: Trade[]): TradeStats {
  const settled = trades.filter((t) => t.outcome != null);
  const wins = settled.filter((t) => t.outcome === "win").length;
  const losses = settled.filter((t) => t.outcome === "loss").length;
  const ties = settled.filter((t) => t.outcome === "tie").length;
  const decisive = wins + losses;
  return {
    total: settled.length,
    wins,
    losses,
    ties,
    winRatePct: decisive === 0 ? null : Math.round((wins / decisive) * 100),
    netPnl: round2(settled.reduce((a, t) => a + (t.pnl ?? 0), 0)),
  };
}
