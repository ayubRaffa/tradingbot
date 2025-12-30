/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 100_000,
  MAX_MONITORED_SYMBOLS: 1111,
  KLINE_INTERVALS: ['1', '3', '5', '15', '30', '60'/* */],
  BACK_TEST_INTERVAL: "1",
  LIMIT_HISTORY: 300,
  INDICATORS_AVAILABLE_AT: 35,
  INDICATORS_MAX_LOOkUP: 5,
  INDICATORS: {
    EMA: {
      LONG: 35,
      MEDIUM: 20,
      SHORT: 7
    },
    KAMA: {
      LONG: { FAST: 6, SLOW: 30, LENGTH: 10 },
      MEDIUM: { FAST: 4, SLOW: 30, LENGTH: 10 },
      SHORT: { FAST: 2, SLOW: 30, LENGTH: 10 },
    },
    ER: 10,
    BB: {
      LENGTH: 20,
      STD: 2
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
    low: "30",
  },
  "5": {
    high: "720",
    medium: "240",
    low: "60",
  },
  "15": {
    high: "D",
    medium: "720",
    low: "240",
  },
  "30": {
    high: "D",
    medium: "720",
    low: "360",
  },
  "60": {
    high: "W",
    medium: "D",
    low: "720",
  },
  "120": {
    high: "W",
    medium: "D",
    low: "240",
  },
} as const

