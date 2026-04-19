/**
 * Configuration for Kline-based trading bot
 */

export const TRADE_CONF = {
  // RISK_CAPITAL: 0.025,
  TP_MULTIPLIER: .35,
  SL_MULTIPLIER: 1,
  // MAX_LOST_PER_TRADE_PCT: 0.1,
  // MIN_LOST_PER_TRADE_PCT: 0.008,
  EXCHANGE_FEE: 0.002,
  // MAX_POSITION_HOLD: 1000 * 60 * 4,
  TIMEOUT_CANDLE_COUNT: 50,
  MIN_SIZE: 7.5,// usdt
  MAX_SIZE: 50,
} as const

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 1,
  MAX_MONITORED_SYMBOLS: 1000,
  BYBIT_INTERVALS: ['30', '60', '120', '240', '360', '720'],
  BINANCE_INTERVALS: ['30m', '1h', '2h', '4h', '6h', '8h', '12h'],
  BASE_INTERVAL: { bybit: '30', binance: '30m' },
  BACK_TEST_INTERVAL: "1h",
  LIMIT_HISTORY: 150,
  INDICATORS_AVAILABLE_AT: 50,
  INDICATORS_MAX_LOOkUP: 100,
  INDICATORS: {
    // ER: 30,
    EMA: {
      LONG: 50,
      MEDIUM: 12,
      SHORT: 4
    },
    KAMA: {
      LONG: { FAST: 10, SLOW: 30, LENGTH: 50 },
      MEDIUM: { FAST: 6, SLOW: 30, LENGTH: 50 },
      SHORT: { FAST: 10, SLOW: 30, LENGTH: 10 },
      // SHORT: { FAST: 4, SLOW: 30, LENGTH: 30 },
      // SHORT: { FAST: 4, SLOW: 30, LENGTH: 30 },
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