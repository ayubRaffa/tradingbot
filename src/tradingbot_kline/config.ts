/**
 * Configuration for Kline-based trading bot
 */

export const BOT_CONFIG = {
  MINIMUM_VOLUME: 0, // Increased to $1M turnover to ensure high liquidity
  VOLUME_SPIKE_THRESHOLD: 10, // Higher threshold to reduce false volume spikes
  ATR_SPIKE_THRESHOLD: 5,
  PRICE_BREAKOUT_THRESHOLD: 2, // Used as a filter; 1% min price change (if applied)
  MIN_PRICE_CHANGE_PCT: 2,
  BOLLINGER_PERIOD: 80,
  STD_DEV_MULTIPLIER: 3,
  VOLUME_AVERAGE_PERIOD: 50,// periods for volume average
  MAX_MONITORED_SYMBOLS: 700, // Reduced to focus on top symbols
  DISPLAY_INTERVAL_MS: 3 * 60 * 1000, // 15 seconds for display
  KLINE_INTERVAL: '3',
  LIMIT_HISTORY: 85,
  ADX_PERIOD: 10,
  ST_ATR_PERIOD: 14,
  ST_MULTIPLIER: 3,
} as const


export const TRADING_CONF = {
  RISK_PERCENT: 2, // Slightly reduced risk for better drawdown control
  MAX_LOST_PER_TRADE: 0.05,
  MIN_LOST_PER_TRADE: 0.02,
  MAX_SIZE: 1, // 100% of the total size
  ON_TAKE_PROFIT: 0.05,//5%,
  EXCHANGE_FEE: 0.011,
  MAX_POSITION_HOLD: 1000 * 60 * 29,//29 min,
  TIMEOUT_CANDLE_COUNT: 1//one candle
}