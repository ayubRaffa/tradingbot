/**
 * Configuration for Kline-based trading bot
 */

export const TRADE_CONF = {
  EXCHANGE_FEE: 0.002,
  TIMEOUT_CANDLE_COUNT: 24,
  CANCEL_LIMIT_TIMEOUT: /* 15 * 60 * 1000 - */ 15_000,
  MIN_SIZE: { BN: 5, BY: 2, MX: 1.2 },// usdt
  MAX_SIZE: { BN: 6, BY: 4, MX: 2.2 },
} as const

export const BOT_CONFIG = {
  MINIMUM_VOLUME: {
    BN: 100_000,
    BY: 100_000,
    MX: 100_000
  },
  MAX_MONITORED_SYMBOLS: 300,
  INTERVALS: {
    BN: [/*  '1m','3m','5m',  '30m', '1h', '2h', '4h',  */ '6h', '12h', '1d', '3d' /*  */],
    BY: ['1',/*, '3',  '5','30','60',*/ '120'/*, '240','360', '720', 'D'  */ /*  */],
    MX: [/* "1m" , '5m', '5m',  '15m', '60m',  */"4h", "8h", "1d" /*  */]
  },
  LIMIT_HISTORY: 1000,
  MAX_INDICATOR_PERIOD: 1000,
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
console.log("🚀 ~ process.env.TRADING_MODE_BINANCE:", process.env.TRADING_MODE_BYBIT)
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
