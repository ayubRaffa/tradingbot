/**
 * Main function to run backtests
 */

import { BacktestConfig } from './types';
import { runBacktest } from './backtest-engine';
import { generateReport, formatReport } from './report-generator';

// Example configuration
const backtestConfig: BacktestConfig = {
  startTime: Date.now() - (30 * 24 * 60 * 60 * 1000), // 30 days ago
  endTime: Date.now(),
  symbols: ['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'ADAUSDT', 'XRPUSDT'],
  initialCapital: 10000,
  positionSizePercent: 2,
  commissionRate: 0.1, // 0.1% commission
  slippage: 0.1, // 0.1% slippage
  volumeSpikeThreshold: 3.0,
  priceConfirmationThreshold: 2.5,
  timeWindowMs: 3 * 60 * 1000 // 3 minutes
};

async function main() {
  console.log('🚀 Starting Backtest...\n');

  try {
    const results = await runBacktest(backtestConfig);
    const report = generateReport(results);

    console.log(formatReport(report));

    // Optionally save results to file
    // await saveResultsToFile(results, report);

  } catch (error) {
    console.error('Error running backtest:', error);
  }
}

// Run the backtest
main().catch(console.error);