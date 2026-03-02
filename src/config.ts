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
  MIN_SIZE: 5.01,// usdt
  MAX_SIZE: 100,
} as const

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 1,
  MAX_MONITORED_SYMBOLS: 1000,
  // BYBIT_INTERVALS: ['5', '15', '30', '60', '120', '240', '360'],
  // BINANCE_INTERVALS: ['5m', '15m', '30m', '1h', '2h', '4h', '6h'],
  BYBIT_INTERVALS: ['15', '30', '60', '120', '240', '360', '720', 'D'],
  BINANCE_INTERVALS: ['15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d'],
  BASE_INTERVAL: { bybit: '15', binance: '15m' },
  BACK_TEST_INTERVAL: "60",
  LIMIT_HISTORY: 100,
  INDICATORS_AVAILABLE_AT: 95,
  INDICATORS_MAX_LOOkUP: 5,
  INDICATORS: {
    ER: 33,
    EMA: {
      LONG: 8,
      MEDIUM: 11,
      SHORT: 5
    },
    KAMA: {
      LONG: { FAST: 2, SLOW: 30, LENGTH: 100 },
      MEDIUM: { FAST: 8, SLOW: 30, LENGTH: 5 },
      SHORT: { FAST: 4, SLOW: 30, LENGTH: 5 },
    }
  },
} as const


export const intervals = {
  "1": { high: "240", medium: "60", low: "15", },
  "1m": { high: "4h", medium: "1h", low: "15m", },
  "3": { high: "720", medium: "120", low: "30", },
  "3m": { high: "6h", medium: "2h", low: "30m", },
  "5": { high: "D", medium: "240", low: "60" },//todo test with 120    low: "60",
  "5m": { high: "12h", medium: "4h", low: "1h", },
  "15": { high: "D", medium: "720", low: "240", },
  "15m": { high: "3d", medium: "12h", low: "4h", },
  "30": { high: "D", medium: "720", low: "360", },
  "30m": { high: "3d", medium: "12h", low: "6h", },
  "60": { high: "W", medium: "D", low: "720", },
  "1h": { high: "3d", medium: "1d", low: "4h", }
} as const


export const BINANCE_INTERVALS = [
  '1m', '3m', '5m', '15m', '30m',
  '1h', '2h', '4h', '6h', '8h', '12h',
  '1d', '3d',
  '1w',
  '1M'
]

const BinanceApi =
  process.env.MODE === "LIVE"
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
  apiSecret: BinanceApi.api_secret,  // For HMAC, or use privateKey for RSA/Ed25519
  wsURL: !BinanceApi.demoTrading ? "wss://ws-api.binance.com/ws-api/v3" : "wss://demo-ws-api.binance.com/ws-api/v3",
};


export const BinanceWsOptions = {
  APIKEY: BinanceApi.api_key,
  APISECRET: BinanceApi.api_secret,
  demo: BinanceApi.demoTrading
}

const BybitApi =
  process.env.MODE === "LIVE"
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
