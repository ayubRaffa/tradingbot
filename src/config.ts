/**
 * Configuration for Kline-based trading bot
 */

export const TRADE_CONF = {
  EXCHANGE_FEE: 0.002,
  TIMEOUT_CANDLE_COUNT: 24,
  MIN_SIZE: { binance: 5, bybit: 2, mexc: 2 },// usdt
  MAX_SIZE: { binance: 7.5, bybit: 5, mexc: 5 },
} as const

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 1_000_000,
  MAX_MONITORED_SYMBOLS: 150,
  BYBIT_INTERVALS: ['120', '240', '360', '720' /* , 'D' */],
  BINANCE_INTERVALS: ['2h', '4h', '6h', '12h',/* '1d' , '3d'  */],
  Mexc_INTERVALS: ["60m", "4h", "8h", "1d"],// ["4h", "12h", "1d"],
  // BYBIT_INTERVALS: ['3', '5', '15', '30', '60', '120'],
  // BINANCE_INTERVALS: ['3m', '5m', '15m', '30m', '1h', '2h'],
  BACK_TEST_INTERVAL: "2h",
  LIMIT_HISTORY: 300,
  MAX_INDICATOR_PERIOD: 300,
  INDICATORS: {
    ATR: 10,
    EMA: {
      LONG: 50,
      MEDIUM: 12,
      SHORT: 5
    },
    KAMA: {
      LONG: { FAST: 14, SLOW: 30, LENGTH: 30 },
      MEDIUM: { FAST: 8, SLOW: 30, LENGTH: 30 },
      SHORT: { FAST: 3, SLOW: 30, LENGTH: 30 },
    }
  },
} as const



export const BINANCE_INTERVALS = [
  '1m', '3m', '5m', '15m', '30m',
  '1h', '2h', '4h', '6h', '8h', '12h',
  '1d', '3d',
  '1w',
  '1M'
]
export const MEXC_INTERVALS = [
  "Min1",
  "Min5",
  "Min15",
  "Min30",
  "Min60",
  "Hour4",
  "Hour8",
  "Day1",
  "Week1",
  "Month1"
]

console.log("🚀 ~ process.env.TRADING_MODE_BINANCE:", process.env.TRADING_MODE_BINANCE)
const BinanceApi =
  process.env.TRADING_MODE_BINANCE === "LIVE"
    ? {
      demoTrading: false,
      api_key: process.env.BINANCE_LIVE_KEY,
      api_secret: process.env.BINANCE_LIVE_SECRET,
    }
    : {
      demoTrading: true,
      api_key: process.env.BINANCE_DEMO_KEY,
      api_secret: process.env.BINANCE_DEMO_SECRET,
    };

export const configurationWebsocketAPI = {
  apiKey: BinanceApi.api_key,
  apiSecret: BinanceApi.api_secret,
  wsURL: !BinanceApi.demoTrading ? "wss://ws-api.binance.com/ws-api/v3" : "wss://demo-ws-api.binance.com/ws-api/v3",
};


export const BinanceWsOptions = {
  APIKEY: BinanceApi.api_key,
  APISECRET: BinanceApi.api_secret,
  demo: BinanceApi.demoTrading
}

const BybitApi =
  process.env.TRADING_MODE_BYBIT === "LIVE"
    ? {
      demoTrading: false,
      key: process.env.BYBIT_LIVE_KEY,
      secret: process.env.BYBIT_LIVE_SECRET,
    }
    : {
      demoTrading: true,
      key: process.env.BYBIT_DEMO_KEY,
      secret: process.env.BYBIT_DEMO_SECRET,
    };

export const BybitWsOptions = {
  key: BybitApi.key,
  secret: BybitApi.secret,
  demoTrading: BybitApi.demoTrading,
  // enable_time_sync: false,
};

const MexcApi =
  process.env.TRADING_MODE_MEXC === "LIVE"
    ? {
      demoTrading: false,
      key: process.env.MEXC_LIVE_KEY,
      secret: process.env.MEXC_LIVE_SECRET,
    }
    : {
      demoTrading: true,
      key: process.env.MEXC_DEMO_KEY,
      secret: process.env.MEXC_DEMO_SECRET,
    };

export const MexcWsOptions = [
  MexcApi.key,
  MexcApi.secret
]


export const intervals = {
  // "1": { high: "240", medium: "60", low: "15", },
  // "1m": { high: "4h", medium: "1h", low: "15m", },
  // "3": { high: "720", medium: "120", low: "30", },
  // "3m": { high: "6h", medium: "2h", low: "30m", },
  // "5": { high: "D", medium: "240", low: "60" },//todo test with 120    low: "60",
  // "5m": { high: "12h", medium: "4h", low: "1h", },
  "15": { high: "240", low: "240", },
  "15m": { high: "4h", low: "4h", },
  "30": { high: "360", low: "360", },
  "30m": { high: "6h", low: "6h", },
  "60": { high: "720", low: "720", },
  "1h": { high: "12h", low: "4h", },
  "120": { high: "D", low: "720", },
  "2h": { high: "1d", low: "4h", },
  "240": { high: "D", low: "720", },
  "4h": { high: "1d", low: "4h", },
  "360": { high: "D", low: "720", },
  "6h": { high: "3d", low: "4h", },
  "8h": { high: "3d", low: "4h", },
  "720": { high: "W", low: "4h", },
  "12h": { high: "1w", low: "4h", },
  "D": { high: "W", low: "4h", },
  "1d": { high: "1w", low: "4h", },
} as const