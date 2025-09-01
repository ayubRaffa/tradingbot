// Create src/detection-cli.ts
import inquirer from 'inquirer';
import { testBreakoutDetection, exportDetectionResults } from './detection-tester';
import { getEarliestAvailableTimestamp } from './historical-data';
import logger from 'tradingbot_kline/logger';

/**
 * Interactive CLI for testing breakout detection
 */
export async function startDetectionTestCLI(): Promise<void> {
  console.log('\n🔍 BREAKOUT DETECTION TESTING TOOL');
  console.log('═'.repeat(50));

  const answers = await inquirer.prompt([
    {
      type: 'input',
      name: 'symbol',
      message: 'Symbol to test (e.g., BTCUSDT):',
      default: 'BTCUSDT',
      validate: input => input.length > 0 || 'Symbol is required'
    },
    {
      type: 'list',
      name: 'interval',
      message: 'Kline interval:',
      choices: ['1', '3', '5', '15', '30', '60', '120', '240', '360', '720', 'D'],
      default: '15'
    },
    {
      type: 'input',
      name: 'days',
      message: 'Number of days to test:',
      default: '30',
      validate: input => !isNaN(parseInt(input)) || 'Please enter a valid number'
    },
    {
      type: 'input',
      name: 'lookahead',
      message: 'Lookahead bars for validation:',
      default: '5',
      validate: input => !isNaN(parseInt(input)) || 'Please enter a valid number'
    }
  ]);

  const symbol = answers.symbol.toUpperCase();
  const interval = answers.interval;
  const days = parseInt(answers.days);
  const lookaheadBars = parseInt(answers.lookahead);

  // Calculate time range
  const endTime = Date.now();
  const startTime = endTime - (days * 24 * 60 * 60 * 1000);

  // Check available data
  const earliestTimestamp = await getEarliestAvailableTimestamp(symbol);
  const adjustedStartTime = Math.max(startTime, earliestTimestamp);

  if (adjustedStartTime > startTime) {
    console.log(`\n⚠️  Limited historical data. Testing from ${new Date(adjustedStartTime).toLocaleDateString()} instead.`);
  }

  console.log(`\n⏳ Testing breakout detection for ${symbol} over ${days} days...`);

  try {
    const results = await testBreakoutDetection(symbol, interval, adjustedStartTime, endTime, lookaheadBars);

    // Display results
    console.log('\n' + '═'.repeat(60));
    console.log('🔍 BREAKOUT DETECTION RESULTS');
    console.log('═'.repeat(60));
    console.log(`Symbol: ${symbol}`);
    console.log(`Interval: ${interval} minutes`);
    console.log(`Period: ${new Date(results.startTime).toLocaleDateString()} - ${new Date(results.endTime).toLocaleDateString()}`);
    console.log(`Total Detections: ${results.totalDetections}`);
    console.log(`True Breakouts: ${results.trueBreakouts}`);
    console.log(`False Breakouts: ${results.falseBreakouts}`);
    console.log(`Accuracy: ${results.accuracy.toFixed(2)}%`);
    console.log(`Average Confidence: ${results.avgConfidence.toFixed(2)}%`);
    console.log(`Avg Future Gain (True Breakouts): ${results.avgFutureGain.toFixed(2)}%`);
    console.log(`Avg Future Loss (False Breakouts): ${results.avgFutureLoss.toFixed(2)}%`);
    console.log('═'.repeat(60));

    // Show breakdown by breakout type
    if (results.detections.length > 0) {
      console.log('\n📊 BREAKDOWN BY TYPE:');

      const typeStats = results.detections.reduce((stats, detection) => {
        if (!stats[detection.breakoutType]) {
          stats[detection.breakoutType] = { count: 0, trueCount: 0, avgConfidence: 0 };
        }

        stats[detection.breakoutType].count++;
        if (detection.isTrueBreakout) stats[detection.breakoutType].trueCount++;
        stats[detection.breakoutType].avgConfidence += detection.confidence;

        return stats;
      }, {} as Record<string, { count: number; trueCount: number; avgConfidence: number }>);

      Object.entries(typeStats).forEach(([type, stats]) => {
        const accuracy = stats.count > 0 ? (stats.trueCount / stats.count) * 100 : 0;
        const avgConfidence = stats.count > 0 ? stats.avgConfidence / stats.count : 0;

        console.log(`  ${type.toUpperCase()}: ${stats.count} detections, ${accuracy.toFixed(2)}% accuracy, ${avgConfidence.toFixed(2)}% avg confidence`);
      });
    }

    // Show breakdown by regime
    if (results.detections.length > 0) {
      console.log('\n📊 BREAKDOWN BY REGIME:');

      const regimeStats = results.detections.reduce((stats, detection) => {
        if (!stats[detection.regime]) {
          stats[detection.regime] = { count: 0, trueCount: 0, avgConfidence: 0 };
        }

        stats[detection.regime].count++;
        if (detection.isTrueBreakout) stats[detection.regime].trueCount++;
        stats[detection.regime].avgConfidence += detection.confidence;

        return stats;
      }, {} as Record<string, { count: number; trueCount: number; avgConfidence: number }>);

      Object.entries(regimeStats).forEach(([regime, stats]) => {
        const accuracy = stats.count > 0 ? (stats.trueCount / stats.count) * 100 : 0;
        const avgConfidence = stats.count > 0 ? stats.avgConfidence / stats.count : 0;

        console.log(`  ${regime.toUpperCase()}: ${stats.count} detections, ${accuracy.toFixed(2)}% accuracy, ${avgConfidence.toFixed(2)}% avg confidence`);
      });
    }

    // Ask about exporting results
    const exportAnswer = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'export',
        message: 'Would you like to export the results to CSV?',
        default: false
      }
    ]);

    if (exportAnswer.export) {
      const filename = `detection_test_${symbol}_${interval}_${days}d_${Date.now()}.csv`;
      exportDetectionResults(results, filename);
      console.log(`✅ Results exported to ${filename}`);
    }

  } catch (error) {
    logger.error('Detection test failed', { error: error.message });
    console.error(`❌ Detection test failed: ${error.message}`);
  }
}