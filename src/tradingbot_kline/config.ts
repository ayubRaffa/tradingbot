/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 850_000, // Increased to $1M turnover to ensure high liquidity
  MAX_MONITORED_SYMBOLS: 50, // Reduced to focus on top symbols
  KLINE_INTERVAL: '1',
  LIMIT_HISTORY: 300,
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
      long: { fast: 10, slow: 30, length: 30 },
      short: { fast: 5, slow: 30, length: 15 }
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
    high: "60",
    medium: "30",
    low: "15",
  },
  "15": {
    high: "D",
    medium: "240",
    low: "60",
  },
  "60": {
    high: "W",
    medium: "D",
    low: "240",
  },
} as const

