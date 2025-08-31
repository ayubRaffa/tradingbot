/**
 * Backtest engine functions
 */

import { BacktestConfig, BacktestResult, Trade, Kline } from './types';
import { fetchMultipleSymbolsData } from './historical-data';

/**
 * Calculates RSI for a price series
 */
export function calculateRSI(prices: number[], period: number = 14): number | null {
  if (!prices || prices.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const difference = prices[i] - prices[i - 1];
    if (difference >= 0) {
      gains += difference;
    } else {
      losses -= difference;
    }
  }

  if (losses === 0) return 100;
  const rs = gains / losses;
  return 100 - (100 / (1 + rs));
}

/**
 * Gets all unique timestamps from historical data
 */
export function getAllTimestamps(historicalData: Map<string, Kline[]>): number[] {
  const timestamps = new Set<number>();

  for (const data of historicalData.values()) {
    for (const item of data) {
      timestamps.add(item.timestamp);
    }
  }

  return Array.from(timestamps);
}

/**
 * Simulates trade detection based on volume and price
 */
export function simulateTradeDetection(
  symbol: string,
  currentData: Kline,
  historicalData: Kline[],
  timestamp: number,
  config: BacktestConfig
): { confidence: number; priceIncrease: number; volumeSpike: number } | null {
  // This is a simplified simulation - in a real implementation,
  // we would use the actual volume spike and price confirmation logic

  // Calculate average volume for the last 20 periods
  const recentVolumes = historicalData
    .slice(-20)
    .map(d => d.volume);

  if (recentVolumes.length < 20) return null;

  const avgVolume = recentVolumes.reduce((sum, vol) => sum + vol, 0) / recentVolumes.length;
  const volumeRatio = currentData.volume / avgVolume;

  // Check if volume spike exceeds threshold
  if (volumeRatio >= config.volumeSpikeThreshold) {
    // Calculate price increase from recent average
    const recentPrices = historicalData
      .slice(-10)
      .map(d => d.close);

    if (recentPrices.length < 10) return null;

    const avgPrice = recentPrices.reduce((sum, price) => sum + price, 0) / recentPrices.length;
    const priceIncrease = ((currentData.close - avgPrice) / avgPrice) * 100;

    // Only return if price increase is positive
    if (priceIncrease > 0) {
      const confidence = 60 + Math.min(40, priceIncrease * 2); // 60-100 confidence
      return { confidence, priceIncrease, volumeSpike: volumeRatio };
    }
  }

  return null;
}

/**
 * Simulates trade outcome
 */
export function simulateTradeOutcome(
  symbol: string,
  entryPrice: number,
  stopLoss: number,
  takeProfit: number,
  positionSize: number,
  entryTime: number,
  historicalData: Kline[],
  config: BacktestConfig
): Trade {
  // Find the index of the entry time
  const entryIndex = historicalData.findIndex(d => d.timestamp === entryTime);

  // If we can't find the data, return a neutral trade
  if (entryIndex === -1 || entryIndex >= historicalData.length - 1) {
    return {
      id: `${symbol}-${entryTime}`,
      symbol,
      entryTime,
      exitTime: entryTime + 3600000,
      entryPrice,
      exitPrice: entryPrice,
      volumeSpike: 3.0,
      priceIncrease: 0,
      rsiAtEntry: 50,
      positionSize,
      pnl: 0,
      returnPercent: 0,
      holdingPeriod: 60,
      exitReason: 'time'
    };
  }

  // Find the next data points after entry
  const futureData = historicalData.slice(entryIndex + 1);

  // Check if price hits stop loss or take profit
  for (let i = 0; i < futureData.length; i++) {
    const data = futureData[i];
    const currentPrice = data.close;

    // Check for stop loss
    if (currentPrice <= stopLoss) {
      const exitPrice = stopLoss * (1 - config.slippage / 100);
      const commission = positionSize * config.commissionRate / 100;
      const pnl = (exitPrice - entryPrice) * (positionSize / entryPrice) - commission;
      const returnPercent = (exitPrice - entryPrice) / entryPrice * 100;
      const holdingPeriod = (data.timestamp - entryTime) / 60000;

      return {
        id: `${symbol}-${entryTime}`,
        symbol,
        entryTime,
        exitTime: data.timestamp,
        entryPrice,
        exitPrice,
        volumeSpike: 3.0,
        priceIncrease: 0,
        rsiAtEntry: 50,
        positionSize,
        pnl,
        returnPercent,
        holdingPeriod,
        exitReason: 'stop'
      };
    }

    // Check for take profit
    if (currentPrice >= takeProfit) {
      const exitPrice = takeProfit * (1 - config.slippage / 100);
      const commission = positionSize * config.commissionRate / 100;
      const pnl = (exitPrice - entryPrice) * (positionSize / entryPrice) - commission;
      const returnPercent = (exitPrice - entryPrice) / entryPrice * 100;
      const holdingPeriod = (data.timestamp - entryTime) / 60000;

      return {
        id: `${symbol}-${entryTime}`,
        symbol,
        entryTime,
        exitTime: data.timestamp,
        entryPrice,
        exitPrice,
        volumeSpike: 3.0,
        priceIncrease: 0,
        rsiAtEntry: 50,
        positionSize,
        pnl,
        returnPercent,
        holdingPeriod,
        exitReason: 'target'
      };
    }

    // If we've reached the end of data, exit at the last price
    if (i === futureData.length - 1) {
      const exitPrice = currentPrice * (1 - config.slippage / 100);
      const commission = positionSize * config.commissionRate / 100;
      const pnl = (exitPrice - entryPrice) * (positionSize / entryPrice) - commission;
      const returnPercent = (exitPrice - entryPrice) / entryPrice * 100;
      const holdingPeriod = (data.timestamp - entryTime) / 60000;

      return {
        id: `${symbol}-${entryTime}`,
        symbol,
        entryTime,
        exitTime: data.timestamp,
        entryPrice,
        exitPrice,
        volumeSpike: 3.0,
        priceIncrease: 0,
        rsiAtEntry: 50,
        positionSize,
        pnl,
        returnPercent,
        holdingPeriod,
        exitReason: 'time'
      };
    }
  }

  // Fallback: if no exit condition met, return neutral trade
  return {
    id: `${symbol}-${entryTime}`,
    symbol,
    entryTime,
    exitTime: entryTime + 3600000,
    entryPrice,
    exitPrice: entryPrice,
    volumeSpike: 3.0,
    priceIncrease: 0,
    rsiAtEntry: 50,
    positionSize,
    pnl: 0,
    returnPercent: 0,
    holdingPeriod: 60,
    exitReason: 'time'
  };
}

/**
 * Calculates position size based on confidence and capital
 */
export function calculatePositionSize(
  confidence: number,
  capital: number,
  riskPercent: number
): number {
  const riskAmount = capital * (riskPercent / 100);
  return riskAmount * (confidence / 100);
}

/**
 * Calculates stop loss price
 */
export function calculateStopLoss(confidence: number, entryPrice: number): number {
  const stopLossPercent = (100 - confidence) / 2;
  return entryPrice * (1 - stopLossPercent / 100);
}

/**
 * Calculates take profit price
 */
export function calculateTakeProfit(entryPrice: number, priceIncrease: number): number {
  const targetIncrease = Math.max(5, priceIncrease * 1.5);
  return entryPrice * (1 + targetIncrease / 100);
}

/**
 * Simulates trading based on historical data
 */
export function simulateTrading(
  config: BacktestConfig,
  historicalData: Map<string, Kline[]>
): BacktestResult {
  let capital = config.initialCapital;
  const trades: Trade[] = [];
  const equityCurve: number[] = [capital];
  const timestamps: number[] = [config.startTime];
  let maxCapital = capital;
  let maxDrawdown = 0;

  // Convert historical data to a format we can iterate through
  const allTimestamps = getAllTimestamps(historicalData);

  // Sort timestamps chronologically
  allTimestamps.sort((a, b) => a - b);

  // Simulate each time period
  for (const timestamp of allTimestamps) {
    let periodProfit = 0;

    // Check each symbol for trading signals at this timestamp
    for (const [symbol, data] of historicalData.entries()) {
      const currentData = data.find(d => d.timestamp === timestamp);
      if (!currentData) continue;

      // Find the index of current timestamp
      const currentIndex = data.findIndex(d => d.timestamp === timestamp);
      if (currentIndex === -1) continue;

      // Get historical data up to this point
      const historicalDataToDate = data.slice(0, currentIndex + 1);

      // Check for trading signals
      const tradeSignal = simulateTradeDetection(
        symbol,
        currentData,
        historicalDataToDate,
        timestamp,
        config
      );

      if (tradeSignal) {
        // Execute the trade
        const positionSize = calculatePositionSize(
          tradeSignal.confidence,
          capital,
          config.positionSizePercent
        );

        const entryPrice = currentData.close;
        const stopLoss = calculateStopLoss(tradeSignal.confidence, entryPrice);
        const takeProfit = calculateTakeProfit(entryPrice, tradeSignal.priceIncrease);

        // Simulate trade outcome
        const tradeResult = simulateTradeOutcome(
          symbol,
          entryPrice,
          stopLoss,
          takeProfit,
          positionSize,
          timestamp,
          data,
          config
        );

        trades.push(tradeResult);
        periodProfit += tradeResult.pnl;
      }
    }

    // Update capital
    capital += periodProfit;
    equityCurve.push(capital);
    timestamps.push(timestamp);

    // Update max drawdown
    if (capital > maxCapital) {
      maxCapital = capital;
    }
    const drawdown = (maxCapital - capital) / maxCapital;
    if (drawdown > maxDrawdown) {
      maxDrawdown = drawdown;
    }
  }

  // Calculate performance metrics
  return calculatePerformanceMetrics(
    config.initialCapital,
    capital,
    trades,
    equityCurve,
    timestamps,
    maxDrawdown
  );
}

/**
 * Calculates performance metrics from trade history
 */
export function calculatePerformanceMetrics(
  initialCapital: number,
  finalCapital: number,
  trades: Trade[],
  equityCurve: number[],
  timestamps: number[],
  maxDrawdown: number
): BacktestResult {
  const totalTrades = trades.length;
  const winningTrades = trades.filter(t => t.pnl > 0).length;
  const losingTrades = totalTrades - winningTrades;
  const winRate = totalTrades > 0 ? winningTrades / totalTrades : 0;

  const totalReturn = finalCapital - initialCapital;
  const totalReturnPercent = (totalReturn / initialCapital) * 100;

  // Calculate annualized return
  const daysInPeriod = (timestamps[timestamps.length - 1] - timestamps[0]) / (1000 * 60 * 60 * 24);
  const annualizedReturn = daysInPeriod > 0 ?
    (Math.pow(1 + totalReturnPercent / 100, 365 / daysInPeriod) - 1) * 100 : 0;

  // Calculate Sharpe ratio (simplified)
  const returns = trades.map(t => t.returnPercent);
  const avgReturn = returns.reduce((sum, r) => sum + r, 0) / (returns.length || 1);
  const stdDev = Math.sqrt(returns.map(r => Math.pow(r - avgReturn, 2)).reduce((a, b) => a + b, 0) / (returns.length || 1));
  const sharpeRatio = stdDev > 0 ? avgReturn / stdDev : 0;

  // Calculate Sortino ratio (only downside deviation)
  const downsideReturns = returns.filter(r => r < 0);
  const downsideDeviation = downsideReturns.length > 0 ?
    Math.sqrt(downsideReturns.map(r => Math.pow(r, 2)).reduce((a, b) => a + b, 0) / downsideReturns.length) : 0;
  const sortinoRatio = downsideDeviation > 0 ? avgReturn / downsideDeviation : 0;

  // Calculate profit factor
  const totalProfit = trades.filter(t => t.pnl > 0).reduce((sum, t) => sum + t.pnl, 0);
  const totalLoss = Math.abs(trades.filter(t => t.pnl < 0).reduce((sum, t) => sum + t.pnl, 0));
  const profitFactor = totalLoss > 0 ? totalProfit / totalLoss : totalProfit > 0 ? Infinity : 0;

  // Calculate averages
  const averageTradeReturn = trades.reduce((sum, t) => sum + t.returnPercent, 0) / (trades.length || 1);
  const averageWin = winningTrades > 0 ?
    trades.filter(t => t.pnl > 0).reduce((sum, t) => sum + t.returnPercent, 0) / winningTrades : 0;
  const averageLoss = losingTrades > 0 ?
    trades.filter(t => t.pnl < 0).reduce((sum, t) => sum + t.returnPercent, 0) / losingTrades : 0;

  // Find best and worst trades
  const bestTrade = trades.length > 0 ? Math.max(...trades.map(t => t.returnPercent)) : 0;
  const worstTrade = trades.length > 0 ? Math.min(...trades.map(t => t.returnPercent)) : 0;

  // Calculate average holding period
  const averageHoldingPeriod = trades.length > 0 ?
    trades.reduce((sum, t) => sum + t.holdingPeriod, 0) / trades.length : 0;

  return {
    totalTrades,
    winningTrades,
    losingTrades,
    winRate,
    totalReturn,
    totalReturnPercent,
    annualizedReturn,
    sharpeRatio,
    sortinoRatio,
    maxDrawdown,
    maxDrawdownPercent: maxDrawdown * 100,
    profitFactor,
    averageTradeReturn,
    averageWin,
    averageLoss,
    bestTrade,
    worstTrade,
    averageHoldingPeriod,
    trades,
    equityCurve,
    timestamps
  };
}

/**
 * Runs a complete backtest
 */
export async function runBacktest(config: BacktestConfig): Promise<BacktestResult> {
  console.log('Starting backtest...');
  console.log(`Period: ${new Date(config.startTime).toLocaleDateString()} to ${new Date(config.endTime).toLocaleDateString()}`);
  console.log(`Symbols: ${config.symbols.join(', ')}`);
  console.log(`Initial Capital: $${config.initialCapital.toLocaleString()}`);

  // Fetch historical data
  const historicalData = await fetchMultipleSymbolsData(
    config.symbols,
    '5', // 5-minute intervals
    config.startTime,
    config.endTime
  );

  // Run simulation
  const results = simulateTrading(config, historicalData);

  console.log('Backtest completed!');
  console.log(`Total Trades: ${results.totalTrades}`);
  console.log(`Win Rate: ${(results.winRate * 100).toFixed(2)}%`);
  console.log(`Total Return: $${results.totalReturn.toFixed(2)} (${results.totalReturnPercent.toFixed(2)}%)`);

  return results;
}