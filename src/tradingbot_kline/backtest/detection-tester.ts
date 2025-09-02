// Create src/detection-tester.ts
import { DetectionResult, BacktestDetectionResult } from './types';
import { fetchHistoricalKlines } from './historical-data';
import {
  detectBreakoutSignal,
  // updateKlineHistory,
  updatePriceHistory,
  updateVolumeHistory,
  updateHighLowHistory,
  priceHistory,
  lowHistory,
  highHistory
} from '../kline-processor';
import { detectMarketRegime } from '../market-regime';
import logger from '../logger';

/**
 * Tests breakout detection capabilities on historical data
 */
export async function testBreakoutDetection(
  symbol: string,
  interval: string,
  startTime: number,
  endTime: number,
  lookaheadBars: number = 5
): Promise<BacktestDetectionResult> {
  logger.info('Testing breakout detection', { symbol, interval, startTime, endTime });

  // Fetch historical data
  const klines = await fetchHistoricalKlines(symbol, interval, startTime, endTime);

  if (klines.length === 0) {
    throw new Error('No historical data available for the specified period');
  }

  const detections: DetectionResult[] = [];

  // Process each kline
  for (let i = 50; i < klines.length - lookaheadBars; i++) {
    const kline = klines[i];

    // Update history for indicators
    // updateKlineHistory(symbol, kline);
    updatePriceHistory(symbol, kline.close);
    updateVolumeHistory(symbol, [kline.volume]);
    updateHighLowHistory(symbol, kline.high, kline.low);

    // Detect market regime
    const prices = Array.from(priceHistory.get(symbol) || []);
    const highs = Array.from(highHistory.get(symbol) || []);
    const lows = Array.from(lowHistory.get(symbol) || []);
    const regime = detectMarketRegime(prices, highs, lows);

    // Check for breakout signals
    const signal = detectBreakoutSignal(symbol, kline);

    if (signal) {
      // Determine breakout type
      let breakoutType: 'volume' | 'price' | 'combined' = 'price';
      if (signal.volumeRatio > 3.0) {
        breakoutType = signal.priceChange > 1.5 ? 'combined' : 'volume';
      }

      // Calculate future price change
      const futurePrice = klines[i + lookaheadBars].close;
      const futurePriceChange = ((futurePrice - signal.price) / signal.price) * 100;

      // Determine if this was a true breakout
      const isTrueBreakout = (signal.priceChange > 0 && futurePriceChange > 1) ||
        (signal.priceChange < 0 && futurePriceChange < -1);

      const detection: DetectionResult = {
        timestamp: kline.timestamp,
        symbol,
        price: signal.price,
        volumeRatio: signal.volumeRatio,
        priceChange: signal.priceChange,
        confidence: signal.confidence,
        breakoutType,
        regime: regime.type,
        volatility: regime.volatility,
        isTrueBreakout,
        futurePriceChange
      };

      detections.push(detection);
      logger.debug('Breakout detected in backtest', detection);
    }
  }

  // Calculate performance metrics
  const result = calculateDetectionMetrics(detections, symbol, interval, startTime, endTime);

  logger.info('Breakout detection test completed', {
    symbol,
    totalDetections: result.totalDetections,
    accuracy: result.accuracy
  });

  return result;
}

/**
 * Calculates detection performance metrics
 */
function calculateDetectionMetrics(
  detections: DetectionResult[],
  symbol: string,
  interval: string,
  startTime: number,
  endTime: number
): BacktestDetectionResult {
  const totalDetections = detections.length;
  const trueBreakouts = detections.filter(d => d.isTrueBreakout).length;
  const falseBreakouts = totalDetections - trueBreakouts;
  const accuracy = totalDetections > 0 ? (trueBreakouts / totalDetections) * 100 : 0;

  const trueBreakoutDetections = detections.filter(d => d.isTrueBreakout);
  const falseBreakoutDetections = detections.filter(d => !d.isTrueBreakout);

  const avgConfidence = totalDetections > 0
    ? detections.reduce((sum, d) => sum + d.confidence, 0) / totalDetections
    : 0;

  const avgFutureGain = trueBreakoutDetections.length > 0
    ? trueBreakoutDetections.reduce((sum, d) => sum + (d.futurePriceChange || 0), 0) / trueBreakoutDetections.length
    : 0;

  const avgFutureLoss = falseBreakoutDetections.length > 0
    ? falseBreakoutDetections.reduce((sum, d) => sum + (d.futurePriceChange || 0), 0) / falseBreakoutDetections.length
    : 0;

  return {
    totalDetections,
    trueBreakouts,
    falseBreakouts,
    accuracy,
    avgConfidence,
    avgFutureGain,
    avgFutureLoss,
    detections,
    symbol,
    interval,
    startTime,
    endTime
  };
}

/**
 * Exports detection results to CSV
 */
export function exportDetectionResults(results: BacktestDetectionResult, filename: string): void {
  const header = 'Timestamp,Symbol,Price,Volume Ratio,Price Change,Confidence,Breakout Type,Regime,Volatility,Is True Breakout,Future Price Change\n';
  const rows = results.detections.map(detection =>
    `${new Date(detection.timestamp).toISOString()},${detection.symbol},${detection.price},${detection.volumeRatio},${detection.priceChange},${detection.confidence},${detection.breakoutType},${detection.regime},${detection.volatility},${detection.isTrueBreakout},${detection.futurePriceChange}\n`
  ).join('');

  const fs = require('fs');
  fs.writeFileSync(filename, header + rows);
  logger.info(`Exported detection results to ${filename}`);
}