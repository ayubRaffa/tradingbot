/**
 * Type definitions for Kline-based trading bot
 */


export type Intervals = "1" | "3" | "5" | "15" | "30" | "60" | "240" | "720" | "D" | "W"


export interface OHLC {
  o: number
  h: number;
  l: number;
  c: number;// Whether the candle is closed
}
export interface OHLCVT extends OHLC { v: number, t: number }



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


export interface BollingerBand {
  sma: number;
  upper: number;
  lower: number;
};



export interface indicators {
  // band: BollingerBand,
  // er50: number,
  // er35: number,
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
  // er35: number,
  // er50: number,
  ma: {
    // s: {
    //   medium: number,
    //   long: number,
    //   Short: number,
    // },
    ka: {
      s: number,
      l: number
    }
    e: {
      // m: number,
      // l: number,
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

export interface InstrumentsState {
  kline: OHLCVT,
  indicators?: indicators,
  heiken?: OHLC
}

export interface SingleKAMAState {
  c: number;
  fSC: number;
  sSC: number;
  lK: number | undefined;
  prices: number[];
}

export interface DualKAMAState {
  s: SingleKAMAState;
  l: SingleKAMAState;
  log: boolean;
}
