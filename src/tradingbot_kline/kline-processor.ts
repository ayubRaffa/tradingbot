/**
 * Processes Kline data and detects breakout signals
 */
import { TRADING_CONFIG } from './config';
import { KlineData, BreakoutSignal, KlineAlert } from './types';
import {
  calculateATR,
  calculateVolumeSpike,
} from './indicators';
import logger from './logger';
import { computeADX, computeSuperTrendState } from './confirmation';



export let breakoutAnalysed = 0;
export let triggeredAlerts = 0;
export let processedKlines = 0;
export let detectedSignals = 0;

// Data storage
export const klinesHistory = new Map<string, KlineData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function processKlineData(data: any): KlineData | null {
  if (!data || !data.topic || !data.data) return null;

  try {
    const topicParts = data.topic.split('.');
    const symbol = topicParts[2];
    const interval = topicParts[1];

    const kline = data.data[0] || data.data;

    processedKlines++;

    // // Check if we should process this Kline
    // if (!shouldProcessKline(symbol, parseInt(kline.timestamp) || Date.now())) {
    //   return null;
    // }
    const isClosed = kline.confirm === true || kline.confirm === "true";
    if (!isClosed) return null


    if (!kline.close && !kline.close && !kline[4] || (!kline.high && !kline.h && !kline[2])) console.log("kline", kline)

    const klineData: KlineData = {
      symbol,
      interval,
      timestamp: Number(kline.start || kline.t || kline[0] || 0),
      open: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
      high: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
      low: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
      close: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
      volume: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
      turnover: kline?.turnover,
      confirm: Boolean(kline.confirm),
    };

    // Update history
    updateKlinesHistory(symbol, [klineData]);



    logger.debug('Processed Kline data', { symbol: klineData.symbol, timestamp: klineData.timestamp })

    return klineData;
  } catch (error) {
    logger.error('Error processing Kline data:', error);
    return null;
  }
}

export function updateKlinesHistory(symbol: string, klines: KlineData[]): void {
  if (!klinesHistory.has(symbol)) {
    klinesHistory.set(symbol, []);
  }

  const history = klinesHistory.get(symbol)!;
  history.push(...klines);

  if (history.length > TRADING_CONFIG.LIMIT_HISTORY + 10) {
    klinesHistory.set(symbol, history.slice(-TRADING_CONFIG.LIMIT_HISTORY));
  }
}

export function detectBreakoutSignal(symbol: string): BreakoutSignal | null {
  // Only process confirmed (closed) candles

  const klines = klinesHistory.get(symbol)

  const lastClosed = klines[klines.length - 1]

  const historicalKlines = klines.slice(0, -1)


  if (!lastClosed.confirm || !historicalKlines.length) return null;

  breakoutAnalysed++


  const volumes = historicalKlines.map(k => k.volume) || [];



  // Calculate volume spike

  const volumeSpike = calculateVolumeSpike(lastClosed.volume, volumes);

  if (volumes.sort()[volumes.length - 4] > lastClosed.volume) {
    return null
  }


  //calcute atr for volatility
  const atr = calculateATR(historicalKlines)
  const atrPercent = (atr / lastClosed.close) * 100


  const priceChange = (lastClosed.close - lastClosed.open) / lastClosed.open * 100

  if (priceChange < (TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD * atrPercent + 1)) return null

  detectedSignals++;


  return {
    symbol,
    timestamp: lastClosed.timestamp,
    price: lastClosed.close,
    atrPercent,
    volume: lastClosed.volume,
    volumeRatio: volumeSpike,
    priceChange,
    indicatorStrength: 0,
    confidence: 0,
  };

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

