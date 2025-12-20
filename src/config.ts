/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 100_000, // Increased to $1M turnover to ensure high liquidity
  MAX_MONITORED_SYMBOLS: 1111, // Reduced to focus on top symbols
  KLINE_INTERVALS: ['1', '3', '5', '15', '30', '60'],
  BACK_TEST_INTERVAL: "5",
  LIMIT_HISTORY: 300,
  INDICATORS_AVAILABLE_AT: 24,
  INDICATORS_MAX_LOOkUP: 36,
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
    high: "720",
    medium: "120",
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
  },
  "30": {
    high: "D",
    medium: "720",
    low: "60",
  },
  "60": {
    high: "W",
    medium: "D",
    low: "240",
  },
  "120": {
    high: "W",
    medium: "D",
    low: "240",
  },
} as const

