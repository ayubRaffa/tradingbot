/**
 * Configuration for Kline-based trading bot
 */

import { WSConfig } from './types';


export const BOT_CONFIG = {
  MINIMUM_VOLUME: 750_000, // Increased to $1M turnover to ensure high liquidity
  VOLUME_SPIKE_THRESHOLD: 2.0, // Higher threshold to reduce false volume spikes
  PRICE_BREAKOUT_THRESHOLD: 2, // Used as a filter; 1% min price change (if applied)
  RISK_PERCENT: 2, // Slightly reduced risk for better drawdown control
  RSI_PERIOD: 12, // Standard period
  MA_SHORT_PERIOD: 20, // Standard short-term MA
  MA_LONG_PERIOD: 50, // Standard long-term MA
  BOLLINGER_PERIOD: 30,
  VOLUME_AVERAGE_PERIOD: 20,// periods for volume average
  MAX_MONITORED_SYMBOLS: 600, // Reduced to focus on top symbols
  DISPLAY_INTERVAL_MS: 60 * 1000, // 15 seconds for display
  KLINE_INTERVAL: '3', // Use 15-minute Klines for fewer false breakouts
  // ORDERBOOK_INTERVAL: '50', // Use 15-minute Klines for fewer false breakouts
  // RSI_OVERBOUGHT: 75, // Higher to avoid early exits in trends
  // RSI_OVERSOLD: 30, // Lower to avoid early entries in downtrends
  LIMIT_HISTORY: 55,
  ADX_PERIOD: 14,
  ST_ATR_PERIOD: 42,
  ST_MULTIPLIER: 3,
  MAX_LOST_PER_TRADE: 0.025,//2.5%
  INITIAL_BALLANCE: 100,
  MAX_SIZE: 0.5, // 50% of the total size
  ON_TAKE_PROFIT: 0.02//2%
} as const
