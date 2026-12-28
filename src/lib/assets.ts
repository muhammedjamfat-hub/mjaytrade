/**
 * MJAYTRADE asset catalog.
 * `payoutPct: null` means N/A — shown as ⊘ N/A and NOT tradable.
 * Nothing here is labelled OTC; every tradable asset maps to a real feed.
 */

export type AssetCategory =
  | "Currencies"
  | "Cryptocurrencies"
  | "Commodities"
  | "Stocks"
  | "Indices";

export type FeedSource = "kraken" | "truefx" | "metals" | "yahoo-delayed" | "none";

export interface Asset {
  id: string;
  symbol: string;
  name: string;
  category: AssetCategory;
  /** Profit % on a winning trade, or null for N/A (untradable). */
  payoutPct: number | null;
  feed: FeedSource;
  /** Provider-specific symbol (Kraken pair / Yahoo ticker), if any. */
  feedSymbol?: string;
  /** Decimal places for price display. */
  decimals: number;
}

const cur = (symbol: string, feed: FeedSource, feedSymbol?: string, decimals = 5): Asset => ({
  id: symbol.replace("/", "").toLowerCase(),
  symbol, name: symbol, category: "Currencies", payoutPct: 92, feed, feedSymbol, decimals,
});

export const ASSETS: Asset[] = [
  // ---- Currencies (+92%) ----
  cur("EUR/USD", "kraken", "EURUSD"),
  cur("GBP/USD", "kraken", "GBPUSD"),
  cur("AUD/USD", "kraken", "AUDUSD"),
  cur("AUD/CAD", "yahoo-delayed", "AUDCAD=X"),
  cur("USD/JPY", "truefx", "USD/JPY", 3),
  cur("EUR/JPY", "truefx", "EUR/JPY", 3),
  cur("EUR/CHF", "truefx", "EUR/CHF"),
  cur("USD/CHF", "truefx", "USD/CHF"),
  cur("AED/CNY", "yahoo-delayed", "AEDCNY=X", 4),
  cur("EUR/RUB", "yahoo-delayed", "EURRUB=X", 4),
  cur("LBP/USD", "yahoo-delayed", "LBPUSD=X", 6),
  cur("QAR/CNY", "yahoo-delayed", "QARCNY=X", 4),
  cur("USD/BRL", "yahoo-delayed", "USDBRL=X", 4),

  // ---- Cryptocurrencies ----
  { id: "avax", symbol: "AVAX/USD", name: "Avalanche", category: "Cryptocurrencies", payoutPct: 92, feed: "kraken", feedSymbol: "AVAXUSD", decimals: 2 },
  { id: "btcetf", symbol: "BTC ETF", name: "Bitcoin ETF", category: "Cryptocurrencies", payoutPct: 92, feed: "yahoo-delayed", feedSymbol: "IBIT", decimals: 2 },
  { id: "trx", symbol: "TRX/USD", name: "TRON", category: "Cryptocurrencies", payoutPct: 92, feed: "kraken", feedSymbol: "TRXUSD", decimals: 4 },
  { id: "sol", symbol: "SOL/USD", name: "Solana", category: "Cryptocurrencies", payoutPct: 78, feed: "kraken", feedSymbol: "SOLUSD", decimals: 2 },
  { id: "doge", symbol: "DOGE/USD", name: "Dogecoin", category: "Cryptocurrencies", payoutPct: 75, feed: "kraken", feedSymbol: "XDGUSD", decimals: 4 },
  { id: "dot", symbol: "DOT/USD", name: "Polkadot", category: "Cryptocurrencies", payoutPct: 61, feed: "kraken", feedSymbol: "DOTUSD", decimals: 3 },
  { id: "link", symbol: "LINK/USD", name: "Chainlink", category: "Cryptocurrencies", payoutPct: 57, feed: "kraken", feedSymbol: "LINKUSD", decimals: 3 },
  { id: "btc", symbol: "BTC/USD", name: "Bitcoin", category: "Cryptocurrencies", payoutPct: 52, feed: "kraken", feedSymbol: "XBTUSD", decimals: 1 },
  { id: "bnb", symbol: "BNB/USD", name: "BNB", category: "Cryptocurrencies", payoutPct: 49, feed: "yahoo-delayed", feedSymbol: "BNB-USD", decimals: 2 },
  { id: "eth", symbol: "ETH/USD", name: "Ethereum", category: "Cryptocurrencies", payoutPct: 41, feed: "kraken", feedSymbol: "ETHUSD", decimals: 2 },

  // ---- Commodities ----
  { id: "brent", symbol: "BRENT", name: "Brent Oil", category: "Commodities", payoutPct: 80, feed: "yahoo-delayed", feedSymbol: "BZ=F", decimals: 2 },
  { id: "xag", symbol: "XAG/USD", name: "Silver", category: "Commodities", payoutPct: 80, feed: "metals", feedSymbol: "XAG", decimals: 3 },
  { id: "xau", symbol: "XAU/USD", name: "Gold", category: "Commodities", payoutPct: 80, feed: "metals", feedSymbol: "XAU", decimals: 2 },
  { id: "xpd", symbol: "XPD/USD", name: "Palladium", category: "Commodities", payoutPct: 45, feed: "metals", feedSymbol: "XPD", decimals: 2 },
  { id: "xpt", symbol: "XPT/USD", name: "Platinum", category: "Commodities", payoutPct: 45, feed: "metals", feedSymbol: "XPT", decimals: 2 },
  { id: "wti", symbol: "WTI", name: "WTI Crude Oil", category: "Commodities", payoutPct: null, feed: "none", decimals: 2 },
  { id: "xageur", symbol: "XAG/EUR", name: "Silver / Euro", category: "Commodities", payoutPct: null, feed: "none", decimals: 3 },

  // ---- Stocks (Yahoo delayed quotes, labelled DELAYED) ----
  ...([
    ["AXP", "American Express", 92], ["INTC", "Intel", 92], ["JNJ", "Johnson & Johnson", 92],
    ["PFE", "Pfizer", 92], ["TSLA", "Tesla", 92], ["AMZN", "Amazon", 92],
    ["CSCO", "Cisco", 88], ["NFLX", "Netflix", 88], ["BA", "Boeing", 86], ["AAPL", "Apple", 84],
  ] as const).map(([ticker, name, payoutPct]): Asset => ({
    id: ticker.toLowerCase(), symbol: ticker, name, category: "Stocks",
    payoutPct, feed: "yahoo-delayed", feedSymbol: ticker, decimals: 2,
  })),

  // ---- Indices (Yahoo delayed quotes, labelled DELAYED) ----
  { id: "aus200", symbol: "AUS 200", name: "Australia 200", category: "Indices", payoutPct: 67, feed: "yahoo-delayed", feedSymbol: "^AXJO", decimals: 1 },
  ...([
    ["ftse100", "FTSE 100", "^FTSE"], ["cac40", "CAC 40", "^FCHI"], ["dax", "DAX", "^GDAXI"],
    ["dow", "Dow Jones", "^DJI"], ["eurostoxx35", "Euro Stoxx 35", "^STOXX50E"],
    ["eurostoxx50", "Euro Stoxx 50", "^STOXX50E"], ["cacf40eur", "CAC/F40EUR", "^FCHI"],
    ["hk33", "Hong Kong 33", "^HSI"], ["nikkei", "Nikkei / JPN225", "^N225"],
  ] as const).map(([id, name, feedSymbol]): Asset => ({
    id, symbol: name, name, category: "Indices",
    payoutPct: 45, feed: "yahoo-delayed", feedSymbol, decimals: 1,
  })),
];

export const CATEGORIES: AssetCategory[] = [
  "Currencies", "Cryptocurrencies", "Commodities", "Stocks", "Indices",
];

export const getAsset = (id: string): Asset | undefined => ASSETS.find((a) => a.id === id);
export const assetsByCategory = (c: AssetCategory): Asset[] => ASSETS.filter((a) => a.category === c);
export const isTradable = (a: Asset): boolean => a.payoutPct != null && a.feed !== "none";

/** Display label for the payout column: "+92%" or "⊘ N/A". */
export const payoutLabel = (a: Asset): string =>
  a.payoutPct == null ? "⊘ N/A" : `+${a.payoutPct}%`;
