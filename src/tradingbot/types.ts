export interface TickerData {
  symbol: string;
  lastPrice: number;
  priceChange24h: number;
  volume24h: number;
  turnover24h: number;
}

export interface PriceHistoryEntry {
  price: number;
  timestamp: number;
}

export interface VolumeHistoryEntry {
  volume: number;
  timestamp: number;
}

export interface AlertData {
  symbol: string;
  currentPrice: number;
  priceIncrease: number;
  volumeSpike: number;
  rsi: number | null;
  confidenceScore: number;
  positionSize: number;
  stopLoss: number;
  takeProfit: number;
  timestamp: number;
}

export interface MarketContext {
  btc24hChange: number;
  eth24hChange: number;
  isAltcoinSeason: boolean;
  marketSentiment: string;
}

export interface TradingConfig {
  MINIMUM_VOLUME: number;
  PRICE_THRESHOLD: number;
  TIME_WINDOW_MS: number;
  ALERT_COOLDOWN_MS: number;
  MIN_CONFIDENCE_SCORE: number;
  PORTFOLIO_SIZE: number;
  RISK_PERCENT: number;
  RSI_PERIOD: number;
  VOLUME_SPIKE_MULTIPLIER: number;
  MAX_MONITORED_SYMBOLS: number;
  REFRESH_INTERVAL_MS: number;
  DISPLAY_INTERVAL_MS: number;
}

export interface WSConfig {
  testnet: boolean;
  reconnect: boolean;
  maxReconnects: number;
}