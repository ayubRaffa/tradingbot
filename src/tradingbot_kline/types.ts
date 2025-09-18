/**
 * Type definitions for Kline-based trading bot
 */

import { TradingConfig } from "tradingbot_tickers/types";

export interface KlineData {
  symbol: string;
  interval: string;
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  turnover: number;
  confirm: boolean; // Whether the candle is closed
}

export interface BreakoutSignal {
  symbol: string;
  timestamp: number;
  price: number;
  volume: number;
  volumeRatio: number;
  priceChange: number;
  indicatorStrength: number;
  atrPercent: number;
  confidence: number;
}

export interface KlineAlert {
  symbol: string;
  timestamp: number;
  interval: string;
  breakoutType: 'volume' | 'price' | 'combined';
  strength: number;
  confirmed: boolean;
  confirmationTime?: number;
  priceIncrease?: number;
}
export interface TickerData {
  symbol: string;
  lastPrice: number;
  priceChange24h: number;
  volume24h: number;
  turnover24h: number;
}
// export interface TradingConfig {
//   MINIMUM_VOLUME: number;
//   VOLUME_SPIKE_THRESHOLD: number;
//   PRICE_BREAKOUT_THRESHOLD: number;
//   TIME_WINDOW_MS: number;
//   ALERT_COOLDOWN_MS: number;
//   MIN_CONFIDENCE_SCORE: number;
//   PORTFOLIO_SIZE: number;
//   RISK_PERCENT: number;
//   RSI_PERIOD: number;
//   MA_SHORT_PERIOD: number;
//   MA_LONG_PERIOD: number;
//   VOLUME_AVERAGE_PERIOD: number;
//   MAX_MONITORED_SYMBOLS: number;
//   REFRESH_INTERVAL_MS: number;
//   DISPLAY_INTERVAL_MS: number;
//   KLINE_INTERVAL: "15" | "5" | "1";
//   RSI_OVERBOUGHT: number;
//   RSI_OVERSOLD: number;
//   CONFIRM_WINDOW_MS: number
//   CHANNEL_LOOKBACK: number
// }
export interface OrderBook {
  bids: [number, number][]; // [price, size(base)]
  asks: [number, number][];
};
export interface WSConfig {
  testnet: boolean;
  reconnect: boolean;
  maxReconnects: number;
}


export interface MarketRegime {
  type: 'bull' | 'bear' | 'ranging';
  strength: number; // 0-100
  volatility: number; // ATR-based measurement
  trendStrength: number; // Based on MA slope
}

// export interface AdaptiveConfig {
//   baseConfig: TradingConfig;
//   bullConfig: Partial<TradingConfig>;
//   bearConfig: Partial<TradingConfig>;
//   rangingConfig: Partial<TradingConfig>;
// }

export interface BandSignal {
  type: "above" | "below" | "inside" | "reentry";
  strength: "none" | "weak" | "strong";
  candle: KlineData;
  band: BollingerBand;
};

export interface BollingerBand {
  timestamp: number;
  sma: number;
  upper: number;
  lower: number;
};


export interface CombinedSignal {
  bollinger: BollingerBand;
  rsi: number;
  volumeSpike: boolean;
  finalSignal: "buy" | "sell" | "none";
  wideEnough: boolean;
};


export interface indicators { band: BollingerBand, adx: number, atr: number, trend: "long" | "short", bbw: number }

export interface TradeBuffer { side: "Buy" | "Sell"; price: number; ts: number, size: number }