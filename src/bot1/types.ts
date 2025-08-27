export interface BybitTicker {
  symbol: string;
  lastPrice: string;
  turnover24h: string;
}

export interface BybitOrderBook {
  bids: [string, string][];
  asks: [string, string][];
}

export interface Signal {
  symbol: string;
  direction: 'LONG' | 'SHORT' | 'NEUTRAL';
  confidence: number;
  metrics: {
    fundingSMA: number;
    oiChange: number;
    obImbalance: number;
    rsi: number;
  };
}