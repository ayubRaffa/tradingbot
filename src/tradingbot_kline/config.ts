/**
 * Configuration for Kline-based trading bot
 */

import { WSConfig } from './types';

// export const BOT_CONFIG: TradingConfig = {
//   MINIMUM_VOLUME: 500000,
//   VOLUME_SPIKE_THRESHOLD: 1.5,
//   PRICE_BREAKOUT_THRESHOLD: 1.5,
//   TIME_WINDOW_MS: 5 * 60 * 1000, // 5 minutes
//   ALERT_COOLDOWN_MS: 3 * 60 * 1000, // 3 minutes
//   MIN_CONFIDENCE_SCORE: 50,
//   PORTFOLIO_SIZE: 10000,
//   RISK_PERCENT: 2,
//   RSI_PERIOD: 14,
//   MA_SHORT_PERIOD: 20,
//   MA_LONG_PERIOD: 50,
//   VOLUME_AVERAGE_PERIOD: 20,
//   MAX_MONITORED_SYMBOLS: 25,
//   REFRESH_INTERVAL_MS: 10 * 60 * 1000, // 10 minutes
//   DISPLAY_INTERVAL_MS: 4000, // 4 seconds
//   KLINE_INTERVAL: '5', // 5-minute intervals
//   RSI_OVERBOUGHT: 70,
//   RSI_OVERSOLD: 30
// };
export const BOT_CONFIG = {
  MINIMUM_VOLUME: 750_000, // Increased to $1M turnover to ensure high liquidity
  VOLUME_SPIKE_THRESHOLD: 3.0, // Higher threshold to reduce false volume spikes
  PRICE_BREAKOUT_THRESHOLD: 2, // Used as a filter; 1% min price change (if applied)
  TIME_WINDOW_MS: 5 * 60 * 1000, // 5 minutes aligns with Kline interval
  ALERT_COOLDOWN_MS: 5 * 60 * 1000, // Increased to 5 minutes to avoid over-trading
  MIN_CONFIDENCE_SCORE: 70, // Higher confidence required to filter weak signals
  RISK_PERCENT: 1.5, // Slightly reduced risk for better drawdown control
  RSI_PERIOD: 12, // Standard period
  MA_SHORT_PERIOD: 20, // Standard short-term MA
  MA_LONG_PERIOD: 50, // Standard long-term MA
  BOLLINGER_PERIOD: 30,
  INITIAL_BALLANCE: 1000,
  VOLUME_AVERAGE_PERIOD: 20,// periods for volume average
  MAX_MONITORED_SYMBOLS: 600, // Reduced to focus on top symbols
  REFRESH_INTERVAL_MS: 240 * 60 * 1000, // 60 minutes to reduce API calls
  DISPLAY_INTERVAL_MS: 60 * 1000, // 15 seconds for display
  KLINE_INTERVAL: '3', // Use 15-minute Klines for fewer false breakouts
  ORDERBOOK_INTERVAL: '50', // Use 15-minute Klines for fewer false breakouts
  RSI_OVERBOUGHT: 75, // Higher to avoid early exits in trends
  RSI_OVERSOLD: 30, // Lower to avoid early entries in downtrends
  CONFIRM_WINDOW_MS: 10 * 1000,
  LIMIT_HISTORY: 50,
  /** ADX period for trend strength check */
  ADX_PERIOD: 14,
  /** Supertrend parameters (ATR period and multiplier) */
  ST_ATR_PERIOD: 42,
  ST_MULTIPLIER: 3
} as const

export const WS_CONFIG: WSConfig = {
  testnet: false,
  reconnect: true,
  maxReconnects: 5
};