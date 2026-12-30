export type Category = "Currencies" | "Cryptocurrencies" | "Commodities" | "Stocks" | "Indices";
export type FeedSource = "kraken" | "truefx" | "metals" | "yahoo" | "none";
export interface Asset {
  id: string; name: string; symbol: string; category: Category;
  payout: number | null; // null = N/A, untradable
  source: FeedSource;
  /** provider symbol: Kraken pair, TrueFX pair, metal code, or Yahoo symbol */
  feedSymbol: string;
  icon: string; // short original monogram drawn in a circle
  color: string;
  decimals: number;
  crypto247?: boolean;
}
const A = (a: Asset) => a;
export const ASSETS: Asset[] = [
  // Currencies +92
  A({id:"EURUSD",name:"EUR/USD",symbol:"EUR/USD",category:"Currencies",payout:92,source:"kraken",feedSymbol:"EURUSD",icon:"€$",color:"#2b6cb0",decimals:5}),
  A({id:"GBPUSD",name:"GBP/USD",symbol:"GBP/USD",category:"Currencies",payout:92,source:"kraken",feedSymbol:"GBPUSD",icon:"£$",color:"#553c9a",decimals:5}),
  A({id:"USDJPY",name:"USD/JPY",symbol:"USD/JPY",category:"Currencies",payout:92,source:"truefx",feedSymbol:"USD/JPY",icon:"$¥",color:"#975a16",decimals:3}),
  A({id:"AUDUSD",name:"AUD/USD",symbol:"AUD/USD",category:"Currencies",payout:92,source:"kraken",feedSymbol:"AUDUSD",icon:"A$",color:"#276749",decimals:5}),
  A({id:"USDCHF",name:"USD/CHF",symbol:"USD/CHF",category:"Currencies",payout:92,source:"truefx",feedSymbol:"USD/CHF",icon:"$₣",color:"#9b2c2c",decimals:5}),
  A({id:"EURCHF",name:"EUR/CHF",symbol:"EUR/CHF",category:"Currencies",payout:92,source:"truefx",feedSymbol:"EUR/CHF",icon:"€₣",color:"#2c5282",decimals:5}),
  A({id:"EURJPY",name:"EUR/JPY",symbol:"EUR/JPY",category:"Currencies",payout:92,source:"truefx",feedSymbol:"EUR/JPY",icon:"€¥",color:"#6b46c1",decimals:3}),
  A({id:"AUDCAD",name:"AUD/CAD",symbol:"AUD/CAD",category:"Currencies",payout:92,source:"yahoo",feedSymbol:"AUDCAD=X",icon:"A$",color:"#285e61",decimals:5}),
  A({id:"AEDCNY",name:"AED/CNY",symbol:"AED/CNY",category:"Currencies",payout:92,source:"yahoo",feedSymbol:"AEDCNY=X",icon:"د¥",color:"#744210",decimals:4}),
  A({id:"EURRUB",name:"EUR/RUB",symbol:"EUR/RUB",category:"Currencies",payout:92,source:"yahoo",feedSymbol:"EURRUB=X",icon:"€₽",color:"#702459",decimals:4}),
  A({id:"LBPUSD",name:"LBP/USD",symbol:"LBP/USD",category:"Currencies",payout:92,source:"yahoo",feedSymbol:"LBPUSD=X",icon:"ل$",color:"#234e52",decimals:6}),
  A({id:"QARCNY",name:"QAR/CNY",symbol:"QAR/CNY",category:"Currencies",payout:92,source:"yahoo",feedSymbol:"QARCNY=X",icon:"ر¥",color:"#63171b",decimals:4}),
  A({id:"USDBRL",name:"USD/BRL",symbol:"USD/BRL",category:"Currencies",payout:92,source:"yahoo",feedSymbol:"USDBRL=X",icon:"$R",color:"#22543d",decimals:4}),
  // Crypto
  A({id:"AVAX",name:"Avalanche",symbol:"AVAX/USD",category:"Cryptocurrencies",payout:92,source:"kraken",feedSymbol:"AVAXUSD",icon:"AV",color:"#c53030",decimals:3,crypto247:true}),
  A({id:"BTCETF",name:"Bitcoin ETF",symbol:"BTC ETF",category:"Cryptocurrencies",payout:92,source:"yahoo",feedSymbol:"IBIT",icon:"BE",color:"#b7791f",decimals:2}),
  A({id:"TRX",name:"TRON",symbol:"TRX/USD",category:"Cryptocurrencies",payout:92,source:"kraken",feedSymbol:"TRXUSD",icon:"TR",color:"#9b2c2c",decimals:5,crypto247:true}),
  A({id:"SOL",name:"Solana",symbol:"SOL/USD",category:"Cryptocurrencies",payout:78,source:"kraken",feedSymbol:"SOLUSD",icon:"SO",color:"#553c9a",decimals:2,crypto247:true}),
  A({id:"DOGE",name:"Dogecoin",symbol:"DOGE/USD",category:"Cryptocurrencies",payout:75,source:"kraken",feedSymbol:"XDGUSD",icon:"DO",color:"#975a16",decimals:5,crypto247:true}),
  A({id:"DOT",name:"Polkadot",symbol:"DOT/USD",category:"Cryptocurrencies",payout:61,source:"kraken",feedSymbol:"DOTUSD",icon:"PO",color:"#b83280",decimals:3,crypto247:true}),
  A({id:"LINK",name:"Chainlink",symbol:"LINK/USD",category:"Cryptocurrencies",payout:57,source:"kraken",feedSymbol:"LINKUSD",icon:"LI",color:"#2b6cb0",decimals:3,crypto247:true}),
  A({id:"BTC",name:"Bitcoin",symbol:"BTC/USD",category:"Cryptocurrencies",payout:52,source:"kraken",feedSymbol:"XBTUSD",icon:"₿",color:"#dd6b20",decimals:1,crypto247:true}),
  A({id:"BNB",name:"BNB",symbol:"BNB/USD",category:"Cryptocurrencies",payout:49,source:"kraken",feedSymbol:"BNBUSD",icon:"BN",color:"#b7791f",decimals:2,crypto247:true}),
  A({id:"ETH",name:"Ethereum",symbol:"ETH/USD",category:"Cryptocurrencies",payout:41,source:"kraken",feedSymbol:"ETHUSD",icon:"Ξ",color:"#4a5568",decimals:2,crypto247:true}),
  // Commodities
  A({id:"BRENT",name:"Brent Oil",symbol:"BRENT",category:"Commodities",payout:80,source:"yahoo",feedSymbol:"BZ=F",icon:"BR",color:"#4a2c14",decimals:2}),
  A({id:"SILVER",name:"Silver",symbol:"XAG/USD",category:"Commodities",payout:80,source:"metals",feedSymbol:"XAG",icon:"Ag",color:"#718096",decimals:3}),
  A({id:"GOLD",name:"Gold",symbol:"XAU/USD",category:"Commodities",payout:80,source:"metals",feedSymbol:"XAU",icon:"Au",color:"#d69e2e",decimals:2}),
  A({id:"PALLADIUM",name:"Palladium",symbol:"XPD/USD",category:"Commodities",payout:45,source:"metals",feedSymbol:"XPD",icon:"Pd",color:"#4a5568",decimals:1}),
  A({id:"PLATINUM",name:"Platinum",symbol:"XPT/USD",category:"Commodities",payout:45,source:"metals",feedSymbol:"XPT",icon:"Pt",color:"#5a6c7d",decimals:1}),
  A({id:"WTI",name:"WTI Crude Oil",symbol:"WTI",category:"Commodities",payout:null,source:"none",feedSymbol:"",icon:"WT",color:"#333",decimals:2}),
  A({id:"XAGEUR",name:"XAG/EUR",symbol:"XAG/EUR",category:"Commodities",payout:null,source:"none",feedSymbol:"",icon:"Ag€",color:"#555",decimals:3}),
  // Stocks
  A({id:"AXP",name:"American Express",symbol:"AXP",category:"Stocks",payout:92,source:"yahoo",feedSymbol:"AXP",icon:"AX",color:"#2b6cb0",decimals:2}),
  A({id:"INTC",name:"Intel",symbol:"INTC",category:"Stocks",payout:92,source:"yahoo",feedSymbol:"INTC",icon:"IN",color:"#2c5282",decimals:2}),
  A({id:"JNJ",name:"Johnson & Johnson",symbol:"JNJ",category:"Stocks",payout:92,source:"yahoo",feedSymbol:"JNJ",icon:"J&J",color:"#9b2c2c",decimals:2}),
  A({id:"PFE",name:"Pfizer",symbol:"PFE",category:"Stocks",payout:92,source:"yahoo",feedSymbol:"PFE",icon:"PF",color:"#2b6cb0",decimals:2}),
  A({id:"TSLA",name:"Tesla",symbol:"TSLA",category:"Stocks",payout:92,source:"yahoo",feedSymbol:"TSLA",icon:"TS",color:"#c53030",decimals:2}),
  A({id:"AMZN",name:"Amazon",symbol:"AMZN",category:"Stocks",payout:92,source:"yahoo",feedSymbol:"AMZN",icon:"AM",color:"#b7791f",decimals:2}),
  A({id:"CSCO",name:"Cisco",symbol:"CSCO",category:"Stocks",payout:88,source:"yahoo",feedSymbol:"CSCO",icon:"CS",color:"#285e61",decimals:2}),
  A({id:"NFLX",name:"Netflix",symbol:"NFLX",category:"Stocks",payout:88,source:"yahoo",feedSymbol:"NFLX",icon:"NF",color:"#742a2a",decimals:2}),
  A({id:"BA",name:"Boeing",symbol:"BA",category:"Stocks",payout:86,source:"yahoo",feedSymbol:"BA",icon:"BO",color:"#2a4365",decimals:2}),
  A({id:"AAPL",name:"Apple",symbol:"AAPL",category:"Stocks",payout:84,source:"yahoo",feedSymbol:"AAPL",icon:"AP",color:"#1a202c",decimals:2}),
  // Indices
  A({id:"AUS200",name:"AUS 200",symbol:"AUS200",category:"Indices",payout:67,source:"yahoo",feedSymbol:"^AXJO",icon:"AU",color:"#276749",decimals:1}),
  A({id:"FTSE",name:"FTSE 100",symbol:"FTSE100",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^FTSE",icon:"FT",color:"#2c5282",decimals:1}),
  A({id:"CAC",name:"CAC 40",symbol:"CAC40",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^FCHI",icon:"CA",color:"#553c9a",decimals:1}),
  A({id:"DAX",name:"DAX",symbol:"DAX",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^GDAXI",icon:"DA",color:"#744210",decimals:1}),
  A({id:"DOW",name:"Dow Jones",symbol:"DJI",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^DJI",icon:"DJ",color:"#234e52",decimals:1}),
  A({id:"ESTX35",name:"Euro Stoxx 35",symbol:"ESTX35",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^STOXX50E",icon:"E35",color:"#2a4365",decimals:1}),
  A({id:"ESTX50",name:"Euro Stoxx 50",symbol:"ESTX50",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^STOXX50E",icon:"E50",color:"#2a4365",decimals:1}),
  A({id:"HK33",name:"Hong Kong 33",symbol:"HK33",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^HSI",icon:"HK",color:"#9b2c2c",decimals:1}),
  A({id:"NIKKEI",name:"Nikkei / JPN225",symbol:"JPN225",category:"Indices",payout:45,source:"yahoo",feedSymbol:"^N225",icon:"NK",color:"#63171b",decimals:1}),
];
export const CATEGORIES: Category[] = ["Currencies","Cryptocurrencies","Commodities","Stocks","Indices"];
export const assetById = (id: string) => ASSETS.find(a => a.id === id) ?? ASSETS[0];
export function fmtPrice(v: number | null | undefined, decimals: number): string {
  if (v == null || !isFinite(v)) return "—";
  return v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}
