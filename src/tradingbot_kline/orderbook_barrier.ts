// orderbook_barrier.ts
// Refined order-book barrier detector with ATR/BBW scaling and weighted imbalance.
// Purpose: avoid entering breakouts that face immediate, substantial resistance/support.

import { KlineData, OHLCV } from "./types";

/** Types */


export interface OrderLevel {
  price: number;
  size: number;
  // optional: lastSeen timestamp in ms or age in ms to help detect spoofing
}

export interface OrderBook {
  bids: OrderLevel[]; // sorted desc by price
  asks: OrderLevel[]; // sorted asc by price
}

export interface BarrierOptions {
  // Dynamic window scaling
  baseWindowPct?: number; // minimum window around price in percent (default 1%)
  atrFactor?: number; // multiplier for ATR% when building window
  bbwFactor?: number; // multiplier for BBW% when building window
  minWindowPct?: number; // minimum allowed window in percent (safety)

  // Stability filter
  requireStableOrders?: boolean; // only count orders with lastSeen provided and older than minOrderAgeMs
  minOrderAgeMs?: number; // minimum age for an order to be considered stable

  // Imbalance decision
  imbalanceThreshold?: number; // e.g. 0.25 means 25% imbalance required to flag a barrier
  useWeightedImbalance?: boolean; // whether to use price-weighted sizes

  // Liquidity requirement: ignore cases with too little total depth
  minTotalSize?: number; // absolute size floor
  minTotalSizeFactorOfAvgVol?: number; // alternative: require total size > avgCandleVol * factor
}

const DEFAULTS: BarrierOptions = {
  baseWindowPct: 1.0,
  atrFactor: 1.5,
  bbwFactor: 0.5,
  minWindowPct: 0.25,

  requireStableOrders: false,
  minOrderAgeMs: 1000,

  imbalanceThreshold: 0.25,
  useWeightedImbalance: true,

  minTotalSize: 0,
  minTotalSizeFactorOfAvgVol: 0.5,
};

// ----------------------
// Utility: SMA and StdDev
function sma(values: number[], period: number): number {
  if (values.length < period) return NaN;
  const slice = values.slice(values.length - period);
  const sum = slice.reduce((s, v) => s + v, 0);
  return sum / period;
}

function stddev(values: number[], period: number): number {
  if (values.length < period) return NaN;
  const slice = values.slice(values.length - period);
  const mean = slice.reduce((s, v) => s + v, 0) / period;
  const variance = slice.reduce((s, v) => s + (v - mean) ** 2, 0) / period;
  return Math.sqrt(variance);
}

// ----------------------
// 1) ATR calculation (simple SMA of True Ranges). Purpose: measure recent raw volatility.
export function computeATR(candles: KlineData[], period = 14): number {
  if (candles.length < period + 1) return NaN;
  const TRs: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const cur = candles[i];
    const prev = candles[i - 1];
    const tr = Math.max(
      cur.high - cur.low,
      Math.abs(cur.high - prev.close),
      Math.abs(cur.low - prev.close)
    );
    TRs.push(tr);
  }
  // use SMA over the last `period` TRs
  return sma(TRs, period);
}

export function computeATRPercent(candles: KlineData[], period = 14): number {
  const atr = computeATR(candles, period);
  const lastClose = candles[candles.length - 1].close;
  return (atr / lastClose) * 100; // percentage
}

// ----------------------
// 2) BBW calculation. Purpose: measure relative band width (normalized volatility from Bollinger Bands).
export function computeBBWPercent(candles: KlineData[], length = 20, mult = 2): number {
  if (candles.length < length) return NaN;
  const closes = candles.map(c => c.close);
  const smaVal = sma(closes, length);
  const sd = stddev(closes, length);
  const upper = smaVal + mult * sd;
  const lower = smaVal - mult * sd;
  const mid = smaVal || 1;
  const bbwPct = ((upper - lower) / mid) * 100; // percent
  return bbwPct;
}



export function filterOrderbookWindow(orderbook: OrderBook, midPrice: number, windowPct: number) {
  const upLimit = midPrice * (1 + windowPct / 100);
  const downLimit = midPrice * (1 - windowPct / 100);

  const asksInWindow = orderbook.asks.filter(l => l.price > midPrice && l.price <= upLimit);
  const bidsInWindow = orderbook.bids.filter(l => l.price < midPrice && l.price >= downLimit);
  return { asksInWindow, bidsInWindow };
}



// ----------------------
// 6) Compute imbalance metrics. Purpose: quantify which side has more obstructive liquidity.
export function computeImbalance(
  asks: [number, number][],
  bids: [number, number][],
) {
  // weighted by price to emphasize large orders that are also at critical prices
  const askWeighted = asks.reduce((s, l) => s + l[1] * l[0], 0);
  const bidWeighted = bids.reduce((s, l) => s + l[1] * l[0], 0);

  const weightedImbalance = askWeighted + bidWeighted === 0 ? 0 : (bidWeighted - askWeighted) / (askWeighted + bidWeighted);


  return {
    askWeighted,
    bidWeighted,
    weightedImbalance,
  };
}

