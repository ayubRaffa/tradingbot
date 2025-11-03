/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 500_000, // Increased to $1M turnover to ensure high liquidity
  VOLUME_SPIKE_THRESHOLD: 10, // Higher threshold to reduce false volume spikes
  ATR_SPIKE_THRESHOLD: 10,
  PRICE_BREAKOUT_THRESHOLD: 2, // Used as a filter; 1% min price change (if applied)
  MIN_PRICE_CHANGE_PCT: 5,
  BOLLINGER_PERIOD: 76,
  STD_DEV_MULTIPLIER: 2,
  VOLUME_AVERAGE_PERIOD: 45,// periods for volume average
  MAX_MONITORED_SYMBOLS: 800, // Reduced to focus on top symbols
  DISPLAY_INTERVAL_MS: 3 * 60 * 1000, // 15 seconds for display
  KLINE_INTERVAL: '1',
  LIMIT_HISTORY: 450,
  ADX_PERIOD: 14,
  ST_ATR_PERIOD: 14,
  ST_MULTIPLIER: 3,
  MA: {
    S: {
      long: 300,
      medium: 40,
      short: 7
    },
    E: {
      long: 150,
      medium: 35,
      short: 7
    },
    SM: {
      long: 150
    }
  },
} as const


