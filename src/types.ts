/**
 * Type definitions for Kline-based trading bot
 */
export type exchanges = "by" | "bn" | "mx"

export type Intervals = "1" | "3" | "5" | "15" | "30" | "60" | "120" | "360" | "240" | "720" | "D" | "W"
export type IntervalsBinance = "1m" | "3m" | "5m" | "15m" | "30m" | "1h" | "2h" | "4h" | "6h" | "8h" | "12h" | "1d" | "3d" | "1w"
export interface Strategies {
  name: string
}
export interface strategyReturn {
  Strategies: Strategies["name"],
  ratio: string,
  candle: InstrumentsState,
  periods?: number,
  exitStrategy: "reversion" | "sl/tp"
  meanOptions?: { ZScore: number, candleLength: number, exitZD: number, assets: { A: OHLC[], B: OHLC[] } }
}

export interface OHLC {
  o: number
  h: number;
  l: number;
  c: number;// Whether the candle is closed
}
export interface OHLCT extends OHLC { t: number, v: number }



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
  atr: number,
  // ma: {
  //   // s: {
  //   //   medium: number,
  //   //   long: number,
  //   //   Short: number,
  //   // },
  //   ka: {
  //     s: number,
  //     l: number,
  //     m: number
  //   }
  //   // e: {
  //   //   m: number,
  //   //   l: number,
  //   //   s: number,
  //   // },
  // },

  // ma: {
  //   short: number
  //   long: number,
  //   medium: number,
  // },

}


export interface InstrumentsState {
  k: OHLCT,
  inds?: indicators,
  ha?: OHLC,
  match?: boolean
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


export interface EntryOptions2 {
  window?: number;
  entryZ?: number;
  exitZ?: number;
  hedgeRatio?: number;
  maxZScore?: number
  feeRate?: number;       // Per-side fee, e.g. 0.001 = 0.1%
  slippageRate?: number;  // Estimated per-side slippage
  minNetProfitRate?: number; // Required net profit after costs
  maxNetProfitRate?: number
};

export interface EntrySignal2 {
  asset: string | null;
  zScore: number | null;
  ratio: number | null;
  signal: "BUY_A" | "BUY_B" | "SELL_A" | "SELL_B" | "HOLD";
  reason: string;
};