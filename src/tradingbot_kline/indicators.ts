/**
 * Technical indicators for breakout detection
 */


import { TRADING_CONFIG } from './config';
import { BandSignal, BollingerBand, KlineData } from './types';
import { traderBoy } from './alerts/telegram';
import logger from './logger';



//volume spike
// ---- Volume Spike ----
export function checkVolumeSpike(candles: KlineData[], lookback = 20): boolean {
  if (candles.length < lookback + 1) return false;
  const slice = candles.slice(-lookback - 1, -1);
  const avgVol = slice.reduce((a, b) => a + b.volume, 0) / lookback;
  const lastVol = candles[candles.length - 1].volume;
  return lastVol > avgVol * 1.2; // 50% above average = spike
}

/**
 * Calculates Relative Strength Index (RSI)
 */
// ---- RSI ----
export function computeRSI(candles: KlineData[], N = 0, period): number | null {
  const kline = candles.slice(0, candles.length - N)
  if (kline.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = kline.length - period; i < kline.length; i++) {
    const change = candles[i].close - candles[i - 1].close;
    if (change > 0) gains += change;
    else losses -= change; // negative
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}
/**
 * Calculates dynamic multiplier based on volatility
 */
function calculateDynamicMultiplier(atrPercent: number): number {
  if (atrPercent > 3) return 3.5 // 1.5;    // High volatility
  if (atrPercent > 2) return 2// 1.25;   // Medium-high volatility
  if (atrPercent > 1) return 1.5 // 1.0;    // Medium volatility
  return 1;// .8                        // Low volatility
}
/**
 * Calculates Simple Moving Average (SMA)
 */
export function calculateSMA(prices: number[], period: number): number {
  if (prices.length < period) return 0;

  const sum = prices.slice(-period).reduce((total, price) => total + price, 0);
  return sum / period;
}

/**
 * Calculates Exponential Moving Average (EMA)
 */
export function calculateEMA(prices: number[], period: number): number {
  if (prices.length < period) return 0;

  const k = 2 / (period + 1);
  let ema = prices[0];

  for (let i = 1; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }

  return ema;
}

/**
 * Calculates Average True Range (ATR)
 */
export function calculateATR(kline: KlineData[], period = 10): number {

  const closes = kline.map(k => (k.close))
  const highs = kline.map(k => (k.high))
  const lows = kline.map(k => (k.low))
  // const opens = kline.map(k => (k.open))

  if (highs.length < period || lows.length < period || closes.length < period) {
    logger.error("missing data")
  };

  const trueRanges: number[] = [];

  for (let i = 1; i < highs.length; i++) {
    const tr1 = highs[i] - lows[i];
    const tr2 = Math.abs(highs[i] - closes[i - 1]);
    const tr3 = Math.abs(lows[i] - closes[i - 1]);
    trueRanges.push(Math.max(tr1, tr2, tr3));
  }

  return calculateSMA(trueRanges, period);
}

/**
 * Calculates Bollinger Bands
 */




function computeBollingerBands(
  candles: KlineData[],
  period = 20,
  stdDevMultiplier = 2
): BollingerBand[] {
  const results: BollingerBand[] = [];

  for (let i = period - 1; i < candles.length; i++) {
    const slice = candles.slice(i - period + 1, i + 1);
    const closes = slice.map(c => c.close);

    // mean
    const sma = closes.reduce((a, b) => a + b, 0) / period;

    // variance -> std dev
    const variance =
      closes.reduce((sum, c) => sum + Math.pow(c - sma, 2), 0) / period;
    const stdDev = Math.sqrt(variance);

    results.push({
      timestamp: candles[i].timestamp,
      sma,
      upper: sma + stdDevMultiplier * stdDev,
      lower: sma - stdDevMultiplier * stdDev,
    });
  }

  return results;
}




export function computeBollingerBand(
  candles: KlineData[]
): BollingerBand | null {
  const period = TRADING_CONFIG.BOLLINGER_PERIOD
  const stdDevMultiplier = 2
  if (candles.length < period) {
    console.log("🚀 ~ computeNLatestBollingerBand ~ candles.length:", candles.length)
    console.log("🚀 ~ computeNLatestBollingerBand ~ period:", period)
    return
  };

  const slice = candles.slice(-period);
  const closes = slice.map(c => c.close);

  const sma = closes.reduce((a, b) => a + b, 0) / period;

  const variance =
    closes.reduce((sum, c) => sum + Math.pow(c - sma, 2), 0) / period;
  const stdDev = Math.sqrt(variance);

  return {
    timestamp: candles[candles.length - 1].timestamp,
    sma,
    upper: sma + stdDevMultiplier * stdDev,
    lower: sma - stdDevMultiplier * stdDev,
  };
}




/**
 * Calculates volume spike ratio
 */
export function calculateVolumeSpike(currentVolume: number, volumeHistory: number[]): number {
  // if (volumeHistory.length < TRADING_CONFIG.VOLUME_AVERAGE_PERIOD) return 1;

  const biggestVolume = volumeHistory.sort()[volumeHistory.length - 1]

  // const averageVolume = volumeHistory.reduce((sum, vol) => sum + vol, 0) / volumeHistory.length;


  return currentVolume / biggestVolume;
}