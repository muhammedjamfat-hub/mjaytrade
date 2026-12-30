import type { Trade } from "./trades";
export interface AccountDef { id: string; name: string; currency: "$" | "G"; real: boolean; group: string }
export const ACCOUNTS: AccountDef[] = [
  { id: "gold", name: "MJAY Gold", currency: "G", real: false, group: "main" },
  { id: "real", name: "MJAY Real", currency: "$", real: true, group: "main" },
  { id: "demo", name: "MJAY Demo", currency: "$", real: false, group: "main" },
  { id: "mt5real", name: "Forex MT5 Real", currency: "$", real: true, group: "forex" },
  { id: "mt5demo", name: "Forex MT5 Demo", currency: "$", real: false, group: "forex" },
  { id: "mt4real", name: "Forex MT4 Real", currency: "$", real: true, group: "forex" },
  { id: "mt4demo", name: "Forex MT4 Demo", currency: "$", real: false, group: "forex" },
  { id: "sharesreal", name: "Shares Real", currency: "$", real: true, group: "forex" },
  { id: "sharesdemo", name: "Shares Demo", currency: "$", real: false, group: "forex" },
];
export const accountById = (id: string) => ACCOUNTS.find(a => a.id === id) ?? ACCOUNTS[2];
export interface AppState {
  balances: Record<string, number>;
  safeDemo: number; safeGold: number;
  trades: Trade[];
  gems: { red: number; blue: number; green: number };
  items: { id: string; name: string; value: number; icon: string }[];
  favorites: string[];
  indicators: string[];
  indicatorSettings: Record<string, number>;
  copies: number; winsTotal: number; activityDays: string[];
  admin: {
    payoutOverrides: Record<string, number>; disabled: string[];
    minAmount: number; maxAmount: number; maintenance: boolean;
    pinHash: string | null; audit: { t: number; action: string }[];
  };
}
export const defaultState = (): AppState => ({
  balances: { gold: 0, real: 0, demo: 10000, mt5real: 0, mt5demo: 10000, mt4real: 0, mt4demo: 10000, sharesreal: 0, sharesdemo: 10000 },
  safeDemo: 0, safeGold: 0, trades: [],
  gems: { red: 0, blue: 0, green: 0 }, items: [], favorites: [],
  indicators: ["alligator", "fractals", "chaos", "ma"],
  indicatorSettings: { ma: 20, ema: 21, rsi: 14, bb: 20 },
  copies: 0, winsTotal: 0, activityDays: [],
  admin: { payoutOverrides: {}, disabled: [], minAmount: 1, maxAmount: 1000, maintenance: false, pinHash: null, audit: [] },
});
const KEY = "mjaytrade-v2-state";
export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const d = defaultState();
    return { ...d, ...parsed, balances: { ...d.balances, ...parsed.balances }, admin: { ...d.admin, ...parsed.admin } };
  } catch { return defaultState(); }
}
export function saveState(s: AppState) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ } }
export const hashPin = (pin: string) => { let h = 5381; for (const ch of pin) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return "h" + h.toString(36); };
export const money = (v: number, cur = "$") => `${cur}${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
