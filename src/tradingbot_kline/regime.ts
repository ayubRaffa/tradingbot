import { traderBoy } from "./alerts/telegram";
import { OHLC, KlineData } from "./types";

/* function isNoisyByWicks(candles: KlineData[], window:number, threshold:number): boolean {
  const ratios = candles.slice(-window).map(c => {
    const body = Math.abs(c.close - c.open);
    const wick = (c.high - c.low);
    return body === 0 ? 1 : wick / body;
  });
  const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  traderBoy().send(`isNoisyByWicks: ${avg} threshold:${threshold},  ${candles[0].symbol}`);

  return avg > threshold;
} */

function WicksNoisy(candles: OHLC[], window: number): number {
  const ratios = candles.slice(-window).map(c => {
    const upperWick = c.high - Math.max(c.close, c.open);
    const lowerWick = Math.min(c.close, c.open) - c.low;
    const range = c.high - c.low || 1; // prevent div by 0
    return (upperWick + lowerWick) / range;
  });
  const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;

  return avg;
}
function WickDispersionNoisy(candles: OHLC[], window: number,): number {
  const ratios = candles.slice(-window).map(c => {
    const upperWick = c.high - Math.max(c.close, c.open);
    const lowerWick = Math.min(c.close, c.open) - c.low;
    const range = c.high - c.low || 1;
    return (upperWick + lowerWick) / range;
  });
  const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  const variance = ratios.reduce((a, b) => a + (b - mean) ** 2, 0) / ratios.length;
  const std = Math.sqrt(variance);

  return std;
}
function isNoisyByATR(candles: KlineData[], threshold = 0.05, lookback = 14): boolean {
  const trs: number[] = [];
  for (let i = 1; i < lookback; i++) {
    const prev = candles[i - 1];
    const curr = candles[i];
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prev.close),
      Math.abs(curr.low - prev.close)
    );
    trs.push(tr);
  }
  const atr = trs.reduce((a, b) => a + b, 0) / trs.length;
  const avgPrice = candles.slice(-lookback).reduce((a, c) => a + c.close, 0) / lookback;
  return atr / avgPrice > threshold;
}


function InconsistentVolatility(
  candles: OHLC[],
  window: number,
): number {
  if (candles.length < window + 1) {
    traderBoy().send(`candles.length < window +1: ${candles.length}`);
  };

  const pctChanges: number[] = [];
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1].close;
    const curr = candles[i].close;
    const change = (curr - prev) / prev;
    pctChanges.push(Math.abs(change));
  }

  const recent = pctChanges.slice(-window);
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
  const variance = recent.reduce((a, b) => a + (b - mean) ** 2, 0) / recent.length;
  const std = Math.sqrt(variance);
  const ratio = mean === 0 ? 0 : std / mean;

  // return true if regime is inconsistent
  return ratio;
}




export function isNoisyMarket(candles: OHLC[], symbol?: string): boolean {
  const NoisyByWicks = WicksNoisy(candles, 14)
  const NoisyByWickDispersion = WickDispersionNoisy(candles, 14)
  const VolatilityInconsistent = InconsistentVolatility(candles, 14)

  if (symbol)
    traderBoy().send(`  ${symbol}
  noisyByWicks 0.7: ${NoisyByWicks}
  NoisyByWickDispersion 0.5: ${NoisyByWickDispersion}
  VolatilityInconsistent 1.1: ${VolatilityInconsistent}
  `);

  return NoisyByWicks > 0.75 // || NoisyByWickDispersion > 0.5 || VolatilityInconsistent > 1.1;
}

/* import { KlineData } from "./types";
// measure volatility inconsistency
function volatilityInconsistency(candles: KlineData[], window: number): number | null {
  if (candles.length < window + 1) return null;

  // 1. percentage changes
  const pctChanges = [];
  for (let i = 1; i < candles.length; i++) {
    const prev = candles[i - 1].close;
    const curr = candles[i].close;
    const change = (curr - prev) / prev;
    pctChanges.push(Math.abs(change));
  }

  // 2. take last N values
  const recent = pctChanges.slice(-window);

  // 3. mean and std
  const mean =
    recent.reduce((sum, v) => sum + v, 0) / recent.length;

  const variance =
    recent.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / recent.length;

  const std = Math.sqrt(variance);

  // 4. normalized volatility inconsistency ratio
  return mean === 0 ? 0 : std / mean;
}
// Wick-based noise as percentage of wick-to-body ratio
function wickNoisePercent(candles: KlineData[], lookback = 20): number {
  const ratios = candles.slice(-lookback).map(c => {
    const body = Math.abs(c.close - c.open);
    const wick = c.high - c.low;
    return body === 0 ? wick : wick / body;
  });
  const avgRatio = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  return avgRatio * 100; // percentage
}

// ATR-based noise as percentage of avg price
function atrNoisePercent(candles: KlineData[], lookback = 14): number {
  const trs: number[] = [];
  for (let i = 1; i < lookback; i++) {
    const prev = candles[i - 1];
    const curr = candles[i];
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prev.close),
      Math.abs(curr.low - prev.close)
    );
    trs.push(tr);
  }
  const atr = trs.reduce((a, b) => a + b, 0) / trs.length;
  const avgPrice = candles.slice(-lookback).reduce((a, c) => a + c.close, 0) / lookback;
  return (atr / avgPrice) * 100; // percentage
}

// Volume-based noise as stdev-to-mean percentage
function volumeNoisePercent(candles: KlineData[], lookback = 20): number {
  const vols = candles.slice(-lookback).map(c => c.volume);
  const mean = vols.reduce((a, b) => a + b, 0) / vols.length;
  const variance = vols.reduce((a, b) => a + (b - mean) ** 2, 0) / vols.length;
  const stdev = Math.sqrt(variance);
  return (stdev / mean) * 100; // percentage
}

// Return noise levels as percentages for each metric
export function getMarketNoisePercentages(candles: KlineData[]) {
  return {
    wickNoise: wickNoisePercent(candles),
    // atrNoise: atrNoisePercent(candles),
    // volumeNoise: volumeNoisePercent(candles),
  };
} */
