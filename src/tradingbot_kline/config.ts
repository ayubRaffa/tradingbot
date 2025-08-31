/**
 * Configuration for Kline-based trading bot
 */

import { TradingConfig, WSConfig } from './types';

export const TRADING_CONFIG: TradingConfig = {
  MINIMUM_VOLUME: 500000,
  VOLUME_SPIKE_THRESHOLD: 2.5,
  PRICE_BREAKOUT_THRESHOLD: 1.5,
  TIME_WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  ALERT_COOLDOWN_MS: 3 * 60 * 1000, // 3 minutes
  MIN_CONFIDENCE_SCORE: 65,
  PORTFOLIO_SIZE: 10000,
  RISK_PERCENT: 2,
  RSI_PERIOD: 14,
  MA_SHORT_PERIOD: 20,
  MA_LONG_PERIOD: 50,
  VOLUME_AVERAGE_PERIOD: 20,
  MAX_MONITORED_SYMBOLS: 25,
  REFRESH_INTERVAL_MS: 10 * 60 * 1000, // 10 minutes
  DISPLAY_INTERVAL_MS: 4000, // 4 seconds
  KLINE_INTERVAL: '5', // 5-minute intervals
  RSI_OVERBOUGHT: 70,
  RSI_OVERSOLD: 30
};

export const WS_CONFIG: WSConfig = {
  testnet: false,
  reconnect: true,
  maxReconnects: 5
};