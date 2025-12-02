/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 100_000, // Increased to $1M turnover to ensure high liquidity
  MAX_MONITORED_SYMBOLS: 1000, // Reduced to focus on top symbols
  KLINE_INTERVAL: '5',
  LIMIT_HISTORY: 200,
  INDICATORS_AVAILABLE_AT: 190,
  INDICATORS_MAX_LOOkUP: 10,
  MA: {
    E: {
      // long: 100,
      medium: 35,
      short: 7
    },
    KA: {
      long: { fast: 12, slow: 30, length: 24 },
      short: { fast: 4, slow: 30, length: 15 },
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
    high: "D",
    medium: "720",
    low: "60",
  }
} as const

