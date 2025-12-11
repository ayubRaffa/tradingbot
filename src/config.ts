/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 250_000, // Increased to $1M turnover to ensure high liquidity
  MAX_MONITORED_SYMBOLS: 1000, // Reduced to focus on top symbols
  KLINE_INTERVAL: '5',
  LIMIT_HISTORY: 250,
  INDICATORS_AVAILABLE_AT: 25,
  INDICATORS_MAX_LOOkUP: 10,
  MA: {
    E: {
      // long: 100,
      medium: 25,
      short: 5
    },
    KA: {
      long: { fast: 12, slow: 30, length: 24 },
      short: { fast: 3, slow: 30, length: 10 },
    }
  },
} as const


export const intervals = {
  "1": {
    high: "240",
    medium: "60",
    low: "15",
  },
  "3": {
    high: "240",
    medium: "60",
    low: "15",
  },
  "5": {
    high: "720",
    medium: "240",
    low: "60",
  },
  "15": {
    high: "720",
    medium: "240",
    low: "60",
  }
} as const

