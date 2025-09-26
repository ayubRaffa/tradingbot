/**
 * Processes Kline data and detects breakout signals
 */
import { BOT_CONFIG } from './config';
import { KlineData, BreakoutSignal } from './types';
import {
  calculateATR,
  calculateVolumeSpike,
} from './indicators';
import logger from './logger';
import { CandleKline, updateHistory } from './candles_Prossess';
import { getKey } from './utiles';



export let processedKlines = 0


export function processKlineRawData(data: any): string | null {
  if (!data || !data.topic || !data.data) return null;

  try {
    const topicParts = data.topic.split('.');
    const symbol = topicParts[2];
    const interval = topicParts[1];

    const kline = data.data[0] || data.data;


    processedKlines++

    // // Check if we should process this Kline
    // if (!shouldProcessKline(symbol, parseInt(kline.timestamp) || Date.now())) {
    //   return null;
    // }
    const isClosed = kline.confirm === true || kline.confirm === "true";
    if (!isClosed) return null


    if (!kline.close && !kline.close && !kline[4] || (!kline.high && !kline.h && !kline[2])) {
      console.log("kline", kline)
      return null
    }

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
    updateHistory(getKey(symbol), klineData)



    logger.debug('Processed Kline data', { symbol: klineData.symbol, timestamp: klineData.timestamp })
    return symbol
  } catch (error) {
    logger.error('Error processing Kline data:', error);
    return null;
  }
}


// export function detectBreakoutSignal(symbol: string, atrPercent: number): BreakoutSignal | null {
//   // Only process confirmed (closed) candles

//   const klines = CandleKline.get(symbol).map(e => e.kline)

//   const lastClosed = klines[klines.length - 1]

//   const historicalKlines = [...klines].slice(0, -3)

//   breakoutAnalyzed++


//   const volumes = historicalKlines.map(k => k.volume);


//   const volumeSpike = calculateVolumeSpike(lastClosed.volume, volumes);


//   if (volumeSpike < BOT_CONFIG.VOLUME_SPIKE_THRESHOLD) return //todo make threshold dynamic



//   const priceChangeWithWick = (lastClosed.high - lastClosed.low) / lastClosed.low * 100
//   const priceChange = (lastClosed.close - lastClosed.low) / lastClosed.low * 100

//   if (priceChangeWithWick < (BOT_CONFIG.PRICE_BREAKOUT_THRESHOLD * atrPercent) || priceChangeWithWick < 1) return null


//   detectedSignals++


//   return {
//     symbol,
//     timestamp: lastClosed.timestamp,
//     price: lastClosed.close,
//     atrPercent,
//     volume: lastClosed.volume,
//     volumeRatio: volumeSpike,
//     priceChange,
//     indicatorStrength: 0,
//     confidence: 0,
//   };

// }
