/**
 * Configuration settings for the trading bot
 * All thresholds and parameters are defined here for easy adjustment
 */

import { TradingConfig, WSConfig } from './types';

// Trading strategy configuration
export const TRADING_CONFIG: TradingConfig = {
  // Volume filter - only monitor coins with at least this 24h volume
  MINIMUM_VOLUME: 500000,

  // Volume spike detection - alert when volume exceeds this multiple of average
  VOLUME_SPIKE_THRESHOLD: 3.0,

  // Price confirmation - require this minimum price increase after volume spike
  PRICE_CONFIRMATION_THRESHOLD: 2.5, //todo make it dynamic depanding on valatility

  // Time window for price movement (3 minutes)
  TIME_WINDOW_MS: 3 * 60 * 1000,

  // Cooldown period between alerts for the same symbol
  ALERT_COOLDOWN_MS: 2 * 60 * 1000,

  // Minimum confidence score to trigger a trading alert
  MIN_CONFIDENCE_SCORE: 60,

  // Portfolio size for position sizing calculations
  PORTFOLIO_SIZE: 10000,

  // Risk percentage per trade
  RISK_PERCENT: 2,

  // RSI period for momentum confirmation
  RSI_PERIOD: 14,

  // Number of periods to calculate volume average
  VOLUME_AVERAGE_PERIOD: 20,

  // Maximum number of symbols to monitor simultaneously
  MAX_MONITORED_SYMBOLS: 30,

  // How often to refresh the symbol list (15 minutes)
  REFRESH_INTERVAL_MS: 15 * 60 * 1000,

  // How often to update the display (5 seconds)
  DISPLAY_INTERVAL_MS: 5000,

  // How long to keep price history data (10 minutes)
  HISTORY_RETENTION_MS: 10 * 60 * 1000,

  // Sample price data at this interval (1 second)
  PRICE_SAMPLE_INTERVAL: 1000,

  // RSI thresholds for overbought/oversold conditions
  RSI_OVERBOUGHT: 70,
  RSI_OVERSOLD: 30,

  // Additional RSI configuration
  RSI_ALERT_ENABLED: true, // Enable/disable RSI alerts
  RSI_ALERT_COOLDOWN_MS: 30 * 60 * 1000, // 30 minutes cooldown for RSI alerts

  ORDER_DUPLICATE_WINDOW: 5 * 60 * 1000

};

// WebSocket configuration
export const WS_CONFIG: WSConfig = {
  testnet: false,
  reconnect: true,
  maxReconnects: 5
};