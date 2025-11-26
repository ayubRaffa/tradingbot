/**
 * Type definitions for Kline-based trading bot
 */

export interface Instruments {
  status: string,
  quotePrecision: number,
  tickSize: number,
  basePrecision: number,
  maxOrderQty: number,
  minOrderQty: number,
  minOrderAmt: number,
  maxOrderAmt: number
}

export type intervals = "1" | "3" | "5" | "15" | "30" | "60" | "240" | "D" | "W"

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
export interface OHLC {
  o: number
  h: number;
  l: number;
  c: number;// Whether the candle is closed
}
export interface OHLCVT extends OHLC { v: number, t: number }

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


export interface indicators {
  // band: BollingerBand,
  er60: number,
  er35: number,
  // adx: number,
  atr: number,
  // fdi: number,
  // heikenAtr: number
  /* trend14: "long" | "short", */
  // trend: "bullish" | "bearish",
  // rsi: {
  //   rsi: number,
  //   avgLoss: number,
  //   avgGain: number,
  // }
  // supertrend: number
  // bbw: number,
  // sqzHist: number[],
  ma: {
    // s: {
    //   medium: number,
    //   long: number,
    //   Short: number,
    // },
    ka: {
      s: number,
      m: number
      l: number
    }
    e: {
      m: number,
      l: number,
      s: number,
    },
    // sm: {
    //   l: number
    // }
  },

  // ma: {
  //   short: number
  //   long: number,
  //   medium: number,
  // },

}

export interface TradeBuffer { side: "Buy" | "Sell"; price: number; ts: number, size: number }

export interface CoinMapData {
  kline: OHLCVT,
  indicators?: indicators,
  trades?: trades,
  heiken?: OHLC
}

interface trades {
  distribution: string,
  decision: "continue" | "fade" | "neutral"
  totalBuyers: number,
  isBuyersIncreasing: boolean,
}