/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 850_000, // Increased to $1M turnover to ensure high liquidity
  MAX_MONITORED_SYMBOLS: 1, // Reduced to focus on top symbols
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
      long: { fast: 12, slow: 30 },
      short: { fast: 3, slow: 30 }
    }
  },
} as const


