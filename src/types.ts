/**
 * Type definitions for Kline-based trading bot
 */
export type exchanges = "bybit" | "Binance"

export type Intervals = "1" | "3" | "5" | "15" | "30" | "60" | "120" | "360" | "240" | "720" | "D" | "W"
export type IntervalsBinance = "1m" | "3m" | "5m" | "15m" | "30m" | "1h" | "2h" | "4h" | "6h" | "12h" | "1d" | "1w"
export interface Strategies {
  name: string
}
export interface strategyReturn { s: Strategies["name"], HTF_atr: number }

export interface OHLC {
  o: number
  h: number;
  l: number;
  c: number;// Whether the candle is closed
}
export interface OHLCT extends OHLC { t: number, v: number }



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
  ma: number;
  upper: number;
  lower: number;
};




export interface indicators {
  // bb: BollingerBand,
  // er50: number,
  erRange50: number
  erRange30: number
  erRange20: number
  erRange75: number
  erRange10: number
  er: number,
  erRange: number
  // erll: number,
  // er14: number,
  // adx: number,
  atr: number,
  aatr: number,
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
  atrPrct: number,
  ma: {
    // s: {
    //   medium: number,
    //   long: number,
    //   Short: number,
    // },
    ka: {
      s: number,
      l: number,
      m: number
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
  k: OHLCT,
  inds?: indicators,
  ha?: OHLC,
  match?: boolean
  match1?: boolean
}

// export interface SingleKAMAState {
//   c: number;
//   fSC: number;
//   sSC: number;
//   lK: number | undefined;
//   prices: number[];
// }

export interface DualKAMAState {
  s: SingleKAMAState;
  l: SingleKAMAState;
  log: boolean;
}
export interface SingleKAMAState {
  k: number | null
  prev: number | null
  fSC: number
  sSC: number
  er: number
  prices: number[]
}

export interface TripleKAMAState {
  k1: SingleKAMAState
  k2: SingleKAMAState
  k3: SingleKAMAState
  useLog: boolean
}