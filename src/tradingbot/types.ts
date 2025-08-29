/**
 * Type definitions for the Crypto Momentum Monitor
 * Defines all interfaces and types used throughout the application
 */


export interface PriceHistoryEntry {
  price: number;
  timestamp: number;
}

export interface VolumeHistoryEntry {
  volume: number;
  timestamp: number;
}
// Basic ticker data from exchange
export interface TickerData {
  symbol: string;
  lastPrice: number;
  priceChange24h: number;
  volume24h: number;
  turnover24h: number;
}

// Volume spike event detected by the system
export interface VolumeSpikeEvent {
  symbol: string;
  timestamp: number;
  volume: number;
  averageVolume: number;
  volumeRatio: number;
  priceAtSpike: number;
}

// Alert for volume spike (before price confirmation)
export interface VolumeAlert {
  symbol: string;
  timestamp: number;
  volumeRatio: number;
  confirmed: boolean;
  confirmationTime?: number;
  priceIncrease?: number;
}

// Full trading alert after price confirmation
export interface TradingAlert {
  symbol: string;
  timestamp: number;
  currentPrice: number;
  priceIncrease: number;
  volumeSpike: number;
  rsi: number | null;
  confidenceScore: number;
  positionSize: number;
  stopLoss: number;
  takeProfit: number;
}



// Market context information
export interface MarketContext {
  btc24hChange: number;
  eth24hChange: number;
  isAltcoinSeason: boolean;
  marketSentiment: string;
}

// Configuration interfaces
export interface TradingConfig {
  MINIMUM_VOLUME: number;
  VOLUME_SPIKE_THRESHOLD: number;
  PRICE_CONFIRMATION_THRESHOLD: number;
  TIME_WINDOW_MS: number;
  ALERT_COOLDOWN_MS: number;
  MIN_CONFIDENCE_SCORE: number;
  PORTFOLIO_SIZE: number;
  RISK_PERCENT: number;
  VOLUME_AVERAGE_PERIOD: number;
  MAX_MONITORED_SYMBOLS: number;
  REFRESH_INTERVAL_MS: number;
  DISPLAY_INTERVAL_MS: number;
  HISTORY_RETENTION_MS: number;
  PRICE_SAMPLE_INTERVAL: number;
  RSI_PERIOD: number;
  RSI_OVERBOUGHT: number,
  RSI_OVERSOLD: number,
  RSI_ALERT_ENABLED: boolean,
  RSI_ALERT_COOLDOWN_MS: number,
  ORDER_DUPLICATE_WINDOW: number;
}
// Add RSI alert type
export interface RSIAlert {
  symbol: string;
  timestamp: number;
  rsiValue: number;
  condition: 'overbought' | 'oversold';
  price: number;
}

// Add RSI fields to TradingAlert
export interface TradingAlert {
  symbol: string;
  timestamp: number;
  currentPrice: number;
  priceIncrease: number;
  volumeSpike: number;
  rsi: number | null;
  rsiCondition?: 'overbought' | 'oversold' | 'neutral';
  confidenceScore: number;
  positionSize: number;
  stopLoss: number;
  takeProfit: number;
}

export interface WSConfig {
  testnet: boolean;
  reconnect: boolean;
  maxReconnects: number;
}