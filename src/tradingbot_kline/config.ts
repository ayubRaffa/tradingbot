/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 0, // Increased to $1M turnover to ensure high liquidity
  VOLUME_SPIKE_THRESHOLD: 2, // Higher threshold to reduce false volume spikes
  ATR_SPIKE_THRESHOLD: 2,
  PRICE_BREAKOUT_THRESHOLD: 2, // Used as a filter; 1% min price change (if applied)
  MIN_PRICE_CHANGE_PCT: 1,
  RISK_PERCENT: 2, // Slightly reduced risk for better drawdown control
  BOLLINGER_PERIOD: 30,
  VOLUME_AVERAGE_PERIOD: 50,// periods for volume average
  MAX_MONITORED_SYMBOLS: 700, // Reduced to focus on top symbols
  DISPLAY_INTERVAL_MS: 3 * 60 * 1000, // 15 seconds for display
  KLINE_INTERVAL: '3',
  LIMIT_HISTORY: 74,
  ADX_PERIOD: 14,
  ST_ATR_PERIOD: 14,
  ST_MULTIPLIER: 3,
} as const


export const TRADING_CONF = {
  MAX_LOST_PER_TRADE: 0.25,
  MIN_LOST_PER_TRADE: 0.005,
  MAX_SIZE: 0.5, // 50% of the total size
  ON_TAKE_PROFIT: 0.05,//5%,
  EXCHANGE_FEE: 0.011,
  MAX_POSITION_HOLD: 1000 * 60 * 30//30 min
} as const