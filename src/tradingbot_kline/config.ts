/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 850_000, // Increased to $1M turnover to ensure high liquidity
  MAX_MONITORED_SYMBOLS: 1000, // Reduced to focus on top symbols
  KLINE_INTERVAL: '1',
  LIMIT_HISTORY: 500,
  INDICATORS_AVAILABLE_AT: 250,
  INDICATORS_MAX_LOOkUP: 50,
  MA: {
    E: {
      long: 100,
      medium: 35,
      short: 7
    },
    SM: {
      long: 150
    },
    KA: {
      long: { fast: 12, slow: 30, length: 24 },
      short: { fast: 4, slow: 30, length: 15 },
      medium: { fast: 8, slow: 30, length: 20 }
    }
  },
} as const


export const intervals = {
  "1": {
    high: "60",
    medium: "15",
    low: "5",
  },
  "3": {
    high: "60",
    medium: "15",
    low: "5",
  },
  "5": {
    high: "240",
    medium: "60",
    low: "15",
  },
  "15": {
    high: "720",
    medium: "60",
    low: "30",
  },
  "30": {
    high: "720",
    medium: "240",
    low: "60",
  },
  "60": {
    high: "D",
    medium: "720",
    low: "240",
  },
  "240": {
    high: "W",
    medium: "D",
    low: "60",
  },
} as const

