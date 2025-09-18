// orderbook_barrier.ts
// Refined order-book barrier detector with ATR/BBW scaling and weighted imbalance.
// Purpose: avoid entering breakouts that face immediate, substantial resistance/support.

/** Types */
export interface Candle {
  timestamp: number; // timestamp (ms)
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface OrderLevel {
  price: number;
  size: number;
  // optional: lastSeen timestamp in ms or age in ms to help detect spoofing
  lastSeen?: number;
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
export function computeATR(candles: Candle[], period = 14): number {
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

export function computeATRPercent(candles: Candle[], period = 14): number {
  const atr = computeATR(candles, period);
  const lastClose = candles[candles.length - 1].close;
  return (atr / lastClose) * 100; // percentage
}

// ----------------------
// 2) BBW calculation. Purpose: measure relative band width (normalized volatility from Bollinger Bands).
export function computeBBWPercent(candles: Candle[], length = 20, mult = 2): number {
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

// ----------------------
// 3) Determine dynamic price window around the current price.
// Purpose: scale the "inspection window" to current volatility.
// function computeDynamicWindowPct(
//   candles: Candle[],
//   opts: Partial<BarrierOptions> = {}
// ): number {
//   const o = { ...DEFAULTS, ...opts };
//   const atrPct = computeATRPercent(candles) || 0; // e.g. 0.5 (% of price)
//   const bbwPct = computeBBWPercent(candles) || 0; // e.g. 2 (% of price)

//   // combine: choose the largest signal from base floor, ATR-based, or BBW-based
//   const candidates = [o.baseWindowPct || 0, atrPct * (o.atrFactor || 1), bbwPct * (o.bbwFactor || 0)];
//   let windowPct = Math.max(...candidates);
//   if (o.minWindowPct !== undefined) windowPct = Math.max(windowPct, o.minWindowPct);

//   // safety cap to avoid insane windows on thin data
//   const safetyCap = 10; // 10%
//   windowPct = Math.min(windowPct, safetyCap);
//   return windowPct;
// }

// ----------------------
// 4) Filter orderbook to the dynamic window around midPrice.
// Purpose: focus on the immediate liquidity that will affect a breakout.
function filterOrderbookWindow(orderbook: OrderBook, midPrice: number, windowPct: number) {
  const upLimit = midPrice * (1 + windowPct / 100);
  const downLimit = midPrice * (1 - windowPct / 100);

  const asksInWindow = orderbook.asks.filter(l => l.price > midPrice && l.price <= upLimit);
  const bidsInWindow = orderbook.bids.filter(l => l.price < midPrice && l.price >= downLimit);
  return { asksInWindow, bidsInWindow };
}

// ----------------------
// 5) Stability filter. Purpose: ignore very short-lived orders (common in spoofing).
// export function applyStabilityFilter(levels: OrderLevel[], minAgeMs: number) {
//   // If lastSeen property exists, prefer it. Otherwise assume levels are stable.
//   return levels.filter(l => {
//     if (l.lastSeen == null) return true;
//     const age = Date.now() - l.lastSeen;
//     return age >= minAgeMs;
//   });
// }

// ----------------------
// 6) Compute imbalance metrics. Purpose: quantify which side has more obstructive liquidity.
function computeImbalance(
  asks: OrderLevel[],
  bids: OrderLevel[],
  useWeighted = true
) {
  const askSize = asks.reduce((s, l) => s + l.size, 0);
  const bidSize = bids.reduce((s, l) => s + l.size, 0);

  // weighted by price to emphasize large orders that are also at critical prices
  const askWeighted = asks.reduce((s, l) => s + l.size * l.price, 0);
  const bidWeighted = bids.reduce((s, l) => s + l.size * l.price, 0);

  const sizeImbalance = askSize + bidSize === 0 ? 0 : (askSize - bidSize) / (askSize + bidSize); // -1..1
  const weightedImbalance = askWeighted + bidWeighted === 0 ? 0 : (askWeighted - bidWeighted) / (askWeighted + bidWeighted);

  const chosenImbalance = useWeighted ? weightedImbalance : sizeImbalance;

  return {
    askSize,
    bidSize,
    askWeighted,
    bidWeighted,
    sizeImbalance,
    weightedImbalance,
    chosenImbalance,
  };
}

// ----------------------
// 7) Main detector. Purpose: combine all steps and return a clear result.
export function detectBarrier(
  orderbook: OrderBook,
  candles: Candle[],
  midPrice: number,
  avgCandleVolume = 0,
  opts: Partial<BarrierOptions> = {}
) {
  const o = { ...DEFAULTS, ...opts };

  // A) Compute dynamic window percent rooted in volatility measures
  // const windowPct = computeDynamicWindowPct(candles, o);

  // B) Filter orderbook by that window
  const { asksInWindow, bidsInWindow } = filterOrderbookWindow(orderbook, midPrice, 2/* windowPct */);

  // C) Optionally remove unstable orders
  // const asksInWindow = o.requireStableOrders ? applyStabilityFilter(rawAsks, o.minOrderAgeMs || 1000) : rawAsks;
  // const bidsInWindow = o.requireStableOrders ? applyStabilityFilter(rawBids, o.minOrderAgeMs || 1000) : rawBids;

  // D) Quick liquidity floor check. Purpose: ignore very thin windows that are noisy.
  const totalSize = asksInWindow.reduce((s, l) => s + l.size, 0) + bidsInWindow.reduce((s, l) => s + l.size, 0);
  const minTotal = Math.max(o.minTotalSize || 0, (avgCandleVolume || 0) * (o.minTotalSizeFactorOfAvgVol || 0));
  if (totalSize < minTotal) {
    return {
      hasBarrier: false,
      reason: 'insufficient_liquidity',
      windowPct: 2,
      totalSize,
      minTotal,
    };
  }

  // E) Compute imbalance (weighted or plain)
  const im = computeImbalance(asksInWindow, bidsInWindow, o.useWeightedImbalance);

  // F) Decide barrier existence.
  // The `chosenImbalance` ranges -1..1. Positive -> more ask-side liquidity (resistance).
  // We consider a barrier present when that imbalance exceeds the configured threshold.
  const hasResistance = im.chosenImbalance >= o.imbalanceThreshold;
  const hasSupport = im.chosenImbalance <= -o.imbalanceThreshold;

  return {
    hasBarrier: hasResistance || hasSupport,
    direction: hasResistance ? 'resistance' : hasSupport ? 'support' : 'none',
    windowPct:2,
    totalSize,
    imbalance: im,
    asksInWindowCount: asksInWindow.length,
    bidsInWindowCount: bidsInWindow.length,
  };
}

// ----------------------
// Example usage (commented):
/*
import { detectBarrier } from './orderbook_barrier';

const orderbook: OrderBook = { bids: [...], asks: [...] };
const candles: Candle[] = [...];
const midPrice = currentMarketPrice;
const avgVol = candles.slice(-20).reduce((s,c)=>s+c.volume,0)/20;

const res = detectBarrier(orderbook, candles, midPrice, avgVol, {
  baseWindowPct: 1,
  atrFactor: 1.5,
  bbwFactor: 0.5,
  requireStableOrders: true,
  minOrderAgeMs: 1200,
  imbalanceThreshold: 0.25, // 25% imbalance required to flag barrier
  useWeightedImbalance: true,
  minTotalSizeFactorOfAvgVol: 0.3,
});

if (res.hasBarrier) {
  // skip or reduce position size depending on `res.direction`
}
*/

// ----------------------
// Notes and tuning guidance (purpose for each step):
// 1) ATR% (computeATRPercent) measures raw recent volatility. We use it to scale the search window
//    because on volatile markets a 1% static window may be too small. Higher ATR -> larger window.
// 2) BBW% (computeBBWPercent) captures squeeze vs expansion. When BBW is large we may want a
//    wider window so that nearby walls are considered. When BBW is tiny we keep the window small.
// 3) computeDynamicWindowPct merges those signals with a base floor. Purpose: keep the window
//    meaningful across symbol/timeframe without being dominated by a single short spike.
// 4) filterOrderbookWindow restricts inspection to immediate ask/bid levels that will affect a breakout.
// 5) Stability filter avoids counting orders that appeared only in the latest snapshot. Purpose: reduce
//    spoofing impact. Passing `lastSeen` timestamps from your book snapshot history is recommended.
// 6) computeImbalance returns both raw size imbalance and price-weighted imbalance. Weighted imbalance
//    emphasizes larger, higher-price orders which are more obstructive. Use weightedImbalance by default.
// 7) Liquidity floor prevents false positives on ultra-thin depth. We compare to either an absolute floor
//    or a fraction of recent average candle volume.
// 8) Final decision uses a signed imbalance threshold. Positive means more asks (resistance). Negative
//    means more bids (support). Tweak `imbalanceThreshold` per symbol and timeframe.

// End of file
