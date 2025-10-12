import { KlineData } from "./types";

function isNoisyByWicks(candles: KlineData[], threshold = 2, lookback = 20): boolean {
  const ratios = candles.slice(-lookback).map(c => {
    const body = Math.abs(c.close - c.open);
    const wick = (c.high - c.low);
    return body === 0 ? 1 : wick / body;
  });
  const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  return avg > threshold;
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

function isNoisyByVolume(candles: KlineData[], threshold = 1.5, lookback = 20): boolean {
  const vols = candles.slice(-lookback).map(c => c.volume);
  const mean = vols.reduce((a, b) => a + b, 0) / vols.length;
  const variance = vols.reduce((a, b) => a + (b - mean) ** 2, 0) / vols.length;
  const stdev = Math.sqrt(variance);
  return (stdev / mean) > threshold;
}

export function isNoisyMarket(candles: KlineData[]): boolean {
  return (
    isNoisyByWicks(candles)
    // || isNoisyByVolume(candles)
    // || isNoisyByATR(candles)
  );
}

/* import { KlineData } from "./types";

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
