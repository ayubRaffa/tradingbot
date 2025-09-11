/**
 * Processes Kline data and detects breakout signals
 */
import { TRADING_CONFIG } from './config';
import { KlineData, BreakoutSignal, KlineAlert, MarketRegime } from './types';
import {
  calculateATR,
  calculateVolumeSpike,
} from './indicators';
import logger from './logger';
import { channelHigh, computeADX, computeSuperTrendState, normalizedVolumeRatio } from './confirmation';



export let breakoutAnalysed = 0;
// let adaptiveConfig: Partial<TradingConfig> = {};
export let triggeredAlerts = 0;
export let processedKlines = 0;
export let detectedSignals = 0;

// Data storage
export const klinesHistory = new Map<string, KlineData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

const processingCache = new Map<string, number>();

/**
 * Processes incoming Kline data
 */

/**
 * Checks if we should process this Kline (avoid processing duplicates)
 */
export function shouldProcessKline(symbol: string, timestamp: number): boolean {
  const lastProcessed = processingCache.get(symbol) || 0;

  // Only process if this is a new timestamp
  if (timestamp > lastProcessed) {
    processingCache.set(symbol, timestamp);
    return true;
  }

  return false;
}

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

  if (history.length > 25) {
    klinesHistory.set(symbol, history.slice(-14));
  }
}
/**
 * Updates price history for a symbol
 */
// export function updatePriceHistory(symbol: string, price: number): void {
//   if (!priceHistory.has(symbol)) {
//     priceHistory.set(symbol, []);
//   }

//   const history = priceHistory.get(symbol)!;
//   history.push(price);

//   if (history.length > 100) {
//     priceHistory.set(symbol, history.slice(-100));
//   }
// }

/**
 * Updates volume history for a symbol
 */
// export function updateVolumeHistory(symbol: string, volume: number[]): void {
//   if (!volumeHistory.has(symbol)) {
//     volumeHistory.set(symbol, []);
//   }

//   const history = volumeHistory.get(symbol)!;
//   history.push(...volume);

//   if (history.length > 10) {
//     volumeHistory.set(symbol, history.slice(-10));
//   }
// }


/**
 * Updates high/low history for a symbol
 */
// export function updateHighLowHistory(symbol: string, high: number, low: number): void {
//   if (!highHistory.has(symbol)) {
//     highHistory.set(symbol, []);
//   }
//   if (!lowHistory.has(symbol)) {
//     lowHistory.set(symbol, []);
//   }

//   const highHist = highHistory.get(symbol)!;
//   const lowHist = lowHistory.get(symbol)!;

//   highHist.push(high);
//   lowHist.push(low);

//   if (highHist.length > 100) {
//     highHistory.set(symbol, highHist.slice(-100));
//   }
//   if (lowHist.length > 100) {
//     lowHistory.set(symbol, lowHist.slice(-100));
//   }
// }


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

  if (volumes.sort()[volumes.length - 5] > lastClosed.volume) {
    return null
  }

  // if (volumeSpike < TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD) {
    //   // updateVolumeHistory(symbol, [klineData.volume])
    //   return null
    // }



    //calcute atr for volatility
  const atr = calculateATR(historicalKlines)
  const atrPercent = (atr / lastClosed.close) * 100


  const priceChange = (lastClosed.close - lastClosed.open) / lastClosed.open * 100

  if (priceChange < (TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD * atrPercent + 1)) return null

  console.log("🚀 ~ detectBreakoutSignal ~ symbol:", symbol)
  console.log("🚀 ~ detectBreakoutSignal ~ volumeSpike:", volumeSpike)
  console.log("🚀 ~ detectBreakoutSignal ~ atrPercent:", atrPercent)
  console.log("🚀 ~ detectBreakoutSignal ~ priceChange:", priceChange)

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

export function ADX_SuperTrendSpikeConfirmation(symbol: string) {

  const candles = klinesHistory.get(symbol)
  // console.log("🚀 ~ ADX_SuperTrendSpikeConfirmation ~ candles:", candles)

  // sanity: need enough candles
  // if (candles.length < CHANNEL_LOOKBACK + 1) return;

  // const last = candles[candles.length - 1];
  // const prevHigh = channelHigh();
  //todo const normVol = normalizedVolumeRatio(20);
  // const breakout = last.close > prevHigh;


  // compute ADX & Supertrend using the full candles buffer (they handle not-enough-data gracefully)
  const adx = computeADX(candles, TRADING_CONFIG.CHANNEL_LOOKBACK - 1);
  const stState = computeSuperTrendState(candles);

  // log small diagnostic (comment out to reduce noise)
  // console.log(
  //   new Date(last.end).toISOString(),
  //   `close=${last.close.toFixed(6)} breakout=${breakout}`,
  //   `normVol=${normVol.toFixed(2)}x`,
  //   `ADX=${adx.toFixed(1)}`,
  //   `ST=${stState}`
  // );

  // Check basic filters: breakout, volume spike, ADX + Supertrend trend alignment



  // const trendOK = adx > 20 && stState === "long"; // long-specific check; for shorts you'd invert
  //todo const volOK = normVol >= TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD;
  // if (breakout /*todo && volOK */ && trendOK) {
  // }
  return { adx, stState }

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
  triggeredAlerts++;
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




/**
 * Enhanced confidence scoring with regime adjustments
 */
// function calculateConfidenceScore(
//   volumeSpike: number,
//   breakoutStrength: number,
//   isUptrend: boolean,
//   rsi: number,
//   regime: MarketRegime
// ): number {
//   let confidence = 0;

//   // Volume component (0-40 points)
//   const volumeThreshold = adaptiveConfig.VOLUME_SPIKE_THRESHOLD || TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD;
//   if (volumeSpike > volumeThreshold) {
//     confidence += Math.min(40, (volumeSpike / volumeThreshold) * 20);
//   }

//   // Breakout strength component (0-30 points)
//   confidence += breakoutStrength;

//   // Trend component (0-15 points)
//   if (isUptrend) {
//     confidence += 15; // Uptrend
//   }

//   // RSI component (0-15 points) with regime-based adjustments
//   const rsiOverbought = adaptiveConfig.RSI_OVERBOUGHT || TRADING_CONFIG.RSI_OVERBOUGHT;
//   const rsiOversold = adaptiveConfig.RSI_OVERSOLD || TRADING_CONFIG.RSI_OVERSOLD;

//   if (rsi > 50 && rsi < rsiOverbought) {
//     confidence += 15; // Bullish but not overbought
//   } else if (rsi < 50 && rsi > rsiOversold) {
//     confidence += 10; // Bearish but not oversold
//   }

//   // Regime-based adjustment
//   switch (regime.type) {
//     case 'bull':
//       confidence *= 1.1; // 10% boost in bull markets
//       break;
//     case 'bear':
//       confidence *= 0.9; // 10% reduction in bear markets
//       break;
//     case 'ranging':
//       confidence *= 0.8; // 20% reduction in ranging markets
//       break;
//   }

//   return Math.min(100, confidence); // Cap at 100%
// }

