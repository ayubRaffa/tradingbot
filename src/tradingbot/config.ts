import { TradingConfig, WSConfig } from './types';

export const TRADING_CONFIG: TradingConfig = {
  MINIMUM_VOLUME: 500_000,
  PRICE_THRESHOLD: 0.08,// 8
  TIME_WINDOW_MS: 3 * 60 * 1000,
  ALERT_COOLDOWN_MS: 2 * 60 * 1000,
  MIN_CONFIDENCE_SCORE: 40, //60,
  PORTFOLIO_SIZE: 120,
  RISK_PERCENT: 2,
  RSI_PERIOD: 14,
  VOLUME_SPIKE_MULTIPLIER: 1.1, //2,
  MAX_MONITORED_SYMBOLS: 100,
  REFRESH_INTERVAL_MS: 10 * 60 * 1000,
  DISPLAY_INTERVAL_MS: 3000
};

export const WS_CONFIG: WSConfig = {
  testnet: false,
  reconnect: true,
  maxReconnects: 5
};