/**
 * Processes Kline data and detects breakout signals
 */

import { TRADING_CONFIG } from './config';
import { KlineData, BreakoutSignal, KlineAlert } from './types';
import {
  calculateRSI,
  calculateSMA,
  calculateEMA,
  calculateATR,
  calculateBollingerBands,
  detectBreakout,
  calculateVolumeSpike
} from './indicators';

// Data storage
export const klineHistory = new Map<string, KlineData[]>();
export const priceHistory = new Map<string, number[]>();
export const volumeHistory = new Map<string, number[]>();
export const highHistory = new Map<string, number[]>();
export const lowHistory = new Map<string, number[]>();
export const klineAlerts = new Map<string, KlineAlert>();

/**
 * Processes incoming Kline data
 */
export function processKlineData(data: any): KlineData | null {
  if (!data || !data.topic || !data.data) return null;

  try {
    const topicParts = data.topic.split('.');
    const symbol = topicParts[2];
    const interval = topicParts[1];

    const kline = data.data[0] || data.data;

    const klineData: KlineData = {
      symbol,
      interval,
      timestamp: parseInt(kline.timestamp) || Date.now(),
      open: parseFloat(kline.open),
      high: parseFloat(kline.high),
      low: parseFloat(kline.low),
      close: parseFloat(kline.close),
      volume: parseFloat(kline.volume),
      turnover: parseFloat(kline.turnover),
      confirm: Boolean(kline.confirm)
    };

    // Update history
    updateKlineHistory(symbol, klineData);
    updatePriceHistory(symbol, klineData.close);
    updateVolumeHistory(symbol, klineData.volume);
    updateHighLowHistory(symbol, klineData.high, klineData.low);

    return klineData;
  } catch (error) {
    console.error('Error processing Kline data:', error);
    return null;
  }
}

/**
 * Updates Kline history for a symbol
 */
export function updateKlineHistory(symbol: string, klineData: KlineData): void {
  if (!klineHistory.has(symbol)) {
    klineHistory.set(symbol, []);
  }

  const history = klineHistory.get(symbol)!;
  history.push(klineData);

  // Keep only the last 100 periods
  if (history.length > 100) {
    klineHistory.set(symbol, history.slice(-100));
  }
}

/**
 * Updates price history for a symbol
 */
export function updatePriceHistory(symbol: string, price: number): void {
  if (!priceHistory.has(symbol)) {
    priceHistory.set(symbol, []);
  }

  const history = priceHistory.get(symbol)!;
  history.push(price);

  if (history.length > 100) {
    priceHistory.set(symbol, history.slice(-100));
  }
}

/**
 * Updates volume history for a symbol
 */
export function updateVolumeHistory(symbol: string, volume: number): void {
  if (!volumeHistory.has(symbol)) {
    volumeHistory.set(symbol, []);
  }

  const history = volumeHistory.get(symbol)!;
  history.push(volume);

  if (history.length > 100) {
    volumeHistory.set(symbol, history.slice(-100));
  }
}

/**
 * Updates high/low history for a symbol
 */
export function updateHighLowHistory(symbol: string, high: number, low: number): void {
  if (!highHistory.has(symbol)) {
    highHistory.set(symbol, []);
  }
  if (!lowHistory.has(symbol)) {
    lowHistory.set(symbol, []);
  }

  const highHist = highHistory.get(symbol)!;
  const lowHist = lowHistory.get(symbol)!;

  highHist.push(high);
  lowHist.push(low);

  if (highHist.length > 100) {
    highHistory.set(symbol, highHist.slice(-100));
  }
  if (lowHist.length > 100) {
    lowHistory.set(symbol, lowHist.slice(-100));
  }
}

/**
 * Detects breakout signals from Kline data
 */
export function detectBreakoutSignal(symbol: string, klineData: KlineData): BreakoutSignal | null {
  // Only process confirmed (closed) candles
  if (!klineData.confirm) return null;

  const prices = priceHistory.get(symbol) || [];
  const volumes = volumeHistory.get(symbol) || [];
  const highs = highHistory.get(symbol) || [];
  const lows = lowHistory.get(symbol) || [];

  if (prices.length < TRADING_CONFIG.MA_LONG_PERIOD) return null;

  // Calculate indicators
  const rsi = calculateRSI(prices, TRADING_CONFIG.RSI_PERIOD);
  const shortMA = calculateSMA(prices, TRADING_CONFIG.MA_SHORT_PERIOD);
  const longMA = calculateSMA(prices, TRADING_CONFIG.MA_LONG_PERIOD);
  const atr = calculateATR(highs, lows, prices, TRADING_CONFIG.MA_SHORT_PERIOD);

  // Calculate volume spike
  const volumeSpike = calculateVolumeSpike(klineData.volume, volumes);

  // Detect price breakout
  const previousPrice = prices.length >= 2 ? prices[prices.length - 2] : klineData.open;
  const breakout = detectBreakout(
    klineData.close,
    previousPrice,
    Math.max(...highs.slice(-10)),
    Math.min(...lows.slice(-10)),
    atr
  );

  // Calculate confidence score
  let confidence = 0;

  // Volume component (0-40 points)
  if (volumeSpike > TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD) {
    confidence += Math.min(40, (volumeSpike / TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD) * 20);
  }

  // Breakout strength component (0-30 points)
  confidence += breakout.strength;

  // Trend component (0-15 points)
  if (shortMA > longMA) {
    confidence += 15; // Uptrend
  }

  // RSI component (0-15 points)
  if (rsi > 50 && rsi < TRADING_CONFIG.RSI_OVERBOUGHT) {
    confidence += 15; // Bullish but not overbought
  } else if (rsi < 50 && rsi > TRADING_CONFIG.RSI_OVERSOLD) {
    confidence += 10; // Bearish but not oversold
  }

  // Check if we have a valid signal
  if (breakout.isBreakingOut && confidence >= TRADING_CONFIG.MIN_CONFIDENCE_SCORE) {
    return {
      symbol,
      timestamp: klineData.timestamp,
      price: klineData.close,
      volume: klineData.volume,
      volumeRatio: volumeSpike,
      priceChange: ((klineData.close - previousPrice) / previousPrice) * 100,
      indicatorStrength: confidence,
      confidence
    };
  }

  return null;
}

/**
 * Checks if Kline alert should be triggered
 */
export function checkKlineAlert(symbol: string, signal: BreakoutSignal, timestamp: number): boolean {
  const lastAlert = klineAlerts.get(symbol);
  const isCooldownOver = !lastAlert || (timestamp - lastAlert.timestamp) > TRADING_CONFIG.ALERT_COOLDOWN_MS;

  return isCooldownOver && signal.confidence >= TRADING_CONFIG.MIN_CONFIDENCE_SCORE;
}

/**
 * Creates a new Kline alert
 */
export function createKlineAlert(symbol: string, signal: BreakoutSignal, breakoutType: 'volume' | 'price' | 'combined'): void {
  klineAlerts.set(symbol, {
    symbol,
    timestamp: signal.timestamp,
    interval: TRADING_CONFIG.KLINE_INTERVAL,
    breakoutType,
    strength: signal.confidence,
    confirmed: false
  });
}

/**
 * Cleans up old alerts
 */
export function cleanupKlineAlerts(): void {
  const now = Date.now();
  const maxAge = TRADING_CONFIG.TIME_WINDOW_MS * 2;

  for (const [symbol, alert] of klineAlerts.entries()) {
    if (now - alert.timestamp > maxAge) {
      klineAlerts.delete(symbol);
    }
  }
}