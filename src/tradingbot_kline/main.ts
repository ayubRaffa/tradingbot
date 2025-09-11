/**
* Main application file for Kline-based breakout detection
*/

import { TRADING_CONFIG } from './config';
import { initializeKlineWebSocket, subscribeToKlines, closeWebSocket, fetchPrevVols, subscribeToOrderBook, subscribeToTickers } from './api-client';
import { cleanupKlineAlerts, processedKlines, detectedSignals, triggeredAlerts, klineAlerts, breakoutAnalysed } from './kline-processor';
import { getAlertHistory } from './alert-system';
import { getHighVolumeSymbols } from './api-client'; // This function would need to be implemented
import { sleep } from './utiles';
import logger from './logger';
import { checkCircuitBreaker } from './circuit-breaker';
import { detectMarketRegime, getCurrentRegime } from './market-regime';
import { handleKlineUpdate, handleOrderBookUpdate, handlePublicTradeUpdate, handleTickers } from './Handler';
// import { formatNumber, clearConsole, sleep } from './utils';

/**
 * Health check and performance monitoring
 */
const startTime = Date.now();

export function getPerformanceStats() {
  const uptime = Date.now() - startTime;
  const klinesPerMinute = (processedKlines / (uptime / 60000)).toFixed(2);
  const signalRate = processedKlines > 0 ? (detectedSignals / processedKlines * 100).toFixed(2) : '0.00';
  const alertRate = detectedSignals > 0 ? (triggeredAlerts / detectedSignals * 100).toFixed(2) : '0.00';

  return {
    uptime: Math.floor(uptime / 1000) + 's',
    processedKlines,
    detectedSignals,
    triggeredAlerts,
    klinesPerMinute,
    breakoutAnalysed,
    signalRate: signalRate + '%',
    alertRate: alertRate + '%'
  };
}


export let monitoredSymbols: string[] = [];
export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }
// let isMonitoring: boolean = false;

export let displayInterval: NodeJS.Timeout

/**
 * WebSocket event handlers
 */
const wsEventHandlers = {
  update: (data) => {
    if (!data.topic) { console.log('no topic'); return };
    if (data.topic.startsWith("kline")) handleKlineUpdate(data);
    // else if (data.topic.startsWith("publicTrade")) handlePublicTradeUpdate(data);
    else if (data.topic.startsWith("tickers")) handleTickers(data);
    // else if (data.topic.startsWith("orderbook")) handleOrderBookUpdate(data)
  },
  message: (message) => {
    console.log("🚀 ~ message:", message)
  },
  open: () => {
    logger.info('WebSocket connected to Bybit Kline stream');
    console.log('✅ WebSocket connected to Bybit Kline stream');
  },
  response: (data: any) => {
    if (data.op === 'subscribe') {
      logger.info('Subscribed to Kline stream', { requestId: data.req_id });
      console.log('✅ Subscribed to Kline stream:', data.req_id || 'unknown');
    }
  },
  error: (error: Error) => {
    logger.error('WebSocket error', { error: error.message });
    console.error('WebSocket error:', error.message);
  },
  close: () => {
    logger.warn('WebSocket connection closed');
    console.log('WebSocket connection closed');
  }
};

/**
 * Checks market regime periodically
 */
// function checkMarketRegime(): void {
//   for (const symbol of monitoredSymbols) {
//     const prices = priceHistory.get(symbol) || [];
//     const highs = highHistory.get(symbol) || [];
//     const lows = lowHistory.get(symbol) || [];

//     if (prices.length >= 50) {
//       detectMarketRegime(prices, highs, lows);
//     }
//   }

//   const regime = getCurrentRegime();
//   logger.debug('Market regime check', { regime });
// }


// Update the displayStatus function to include regime information
function displayStatus(): void {
  const stats = getPerformanceStats();
  const activeAlerts = Array.from(klineAlerts.values()).filter(alert =>
    Date.now() - alert.timestamp < TRADING_CONFIG.ALERT_COOLDOWN_MS
  ).length;

  // const regime = getCurrentRegime();
  // const circuitBreakerActive = checkCircuitBreaker();

  // clearConsole();
  console.log('\n' + '═'.repeat(80));
  console.log('📊 KLINE BREAKOUT MONITOR - SYSTEM STATUS');
  console.log('═'.repeat(80));
  console.log(`⏰ ${new Date().toLocaleTimeString()} | Uptime: ${stats.uptime}`);
  console.log(`📈 Monitoring: ${monitoredSymbols.length} symbols`);
  // console.log(`🌡️  Market Regime: ${regime.type.toUpperCase()} (Strength: ${regime.strength.toFixed(0)}/100)`);
  // console.log(`📊 Volatility: ${regime.volatility.toFixed(2)}%`);
  console.log(`📊 Processed: ${stats.processedKlines} klines (${stats.klinesPerMinute}/min)`);
  console.log(`🚀 breakoutAnalysed: ${stats.breakoutAnalysed} Klines`);
  console.log(`🎯 Signals: ${stats.detectedSignals} (${stats.signalRate} of klines)`);
  console.log(`🔔 Alerts: ${stats.triggeredAlerts} (${stats.alertRate} of signals)`);
  console.log(`🚨 Active: ${activeAlerts} alerts in cooldown`);
  // console.log(`⚡ Circuit Breaker: ${circuitBreakerActive ? 'TRIGGERED' : 'OK'}`);
  console.log('═'.repeat(80));

  // Display recent alerts if any
  const recentAlerts = getAlertHistory(30); // Last 30 minutes
  if (recentAlerts.length > 0) {
    console.log('\n📋 RECENT ALERTS (last 30 minutes):');
    console.log('─'.repeat(80));
    recentAlerts.slice(-5).reverse().forEach((alert, index) => {
      const timeAgo = Math.floor((Date.now() - alert.timestamp) / 60000);
      console.log(`${index + 1}. ${alert.symbol} - ${alert.breakoutType} - ${alert.confidence}% confidence`);
      console.log(`   Price: $${alert.price.toFixed(6)} | Volume: ${alert.volumeRatio.toFixed(2)}x`);
      console.log(`   Regime: ${alert.regime} | ${timeAgo} minutes ago`);
      if (index < recentAlerts.length - 1) console.log('   ' + '─'.repeat(70));
    });
  }

  console.log('═'.repeat(80));
}
/**
 * Refreshes the list of monitored symbols
 */
async function refreshSymbolList(): Promise<void> {
  logger.info('\n🔄 Refreshing symbol list...');

  // This function would fetch high-volume symbols from Bybit
  await getHighVolumeSymbols(TRADING_CONFIG.MAX_MONITORED_SYMBOLS,);

  await fetchPrevVols(monitoredSymbols)


}

/**
 * Starts the monitoring process
 */
async function startMonitoring(): Promise<void> {
  try {
    logger.info('🚀 Starting Kline Breakout Monitor...\n');

    // Setup command line interface
    // setupCLI();

    // Get initial symbols
    await refreshSymbolList();
    console.log("🚀 ~ startMonitoring ~ monitoredSymbols:", monitoredSymbols)
    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    // Initialize WebSocket connection
    initializeKlineWebSocket(wsEventHandlers);
    await sleep(2000);

    // Subscribe to streams
    subscribeToKlines(monitoredSymbols);
    // subscribeToTickers(monitoredSymbols);
    // subscribeToOrderBook(monitoredSymbols);

    // isMonitoring = true;

    // Set up periodic tasks
    displayInterval = setInterval(displayStatus, TRADING_CONFIG.DISPLAY_INTERVAL_MS);
    const refreshInterval = setInterval(refreshSymbolList, TRADING_CONFIG.REFRESH_INTERVAL_MS);
    const cleanupInterval = setInterval(cleanupKlineAlerts, TRADING_CONFIG.REFRESH_INTERVAL_MS);
    // const regimeCheckInterval = setInterval(checkMarketRegime, 60000); // Check regime every minute

    logger.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      clearInterval(displayInterval);
      clearInterval(refreshInterval);
      clearInterval(cleanupInterval);
      // clearInterval(regimeCheckInterval);

      // isMonitoring = false;
      closeWebSocket();

      console.log('\n🛑 Monitoring stopped');
      process.exit(0);
    });

  } catch (error) {
    logger.error('❌ Failed to start monitoring:', error);
    process.exit(1);
  }
}


// Update the CLI setup in main.ts
// function setupCLI(): void {



//   const rl = readline.createInterface({
//     input: process.stdin,
//     output: process.stdout
//   });

//   console.log('\nType "help" for available commands\n');

//   rl.on('line', (input) => {
//     const command = input.trim().toLowerCase();

//     switch (command) {
//       case 'help':
//         console.log('\nAvailable commands:');
//         console.log('  status - Show current status');
//         console.log('  symbols - List monitored symbols');
//         console.log('  alerts - Show recent alerts');
//         console.log('  regime - Show current market regime');
//         console.log('  circuit - Show circuit breaker status');
//         console.log('  loglevel <level> - Change log level (error, warn, info, debug)');
//         console.log('  refresh - Refresh symbol list');
//         console.log('  exit - Stop the bot');
//         break;
//       case "detect":
//         startDetectionTestCLI();
//         break;
//       case 'status':
//         displayStatus();
//         break;

//       case 'symbols':
//         console.log('\nMonitored symbols:');
//         monitoredSymbols.forEach((symbol, index) => {
//           console.log(`  ${index + 1}. ${symbol}`);
//         });
//         break;

//       case 'alerts':
//         const alerts = getAlertHistory(60); // Last hour
//         if (alerts.length === 0) {
//           console.log('\nNo alerts in the last hour');
//         } else {
//           console.log(`\n${alerts.length} alerts in the last hour:`);
//           alerts.forEach((alert, index) => {
//             const timeAgo = Math.floor((Date.now() - alert.timestamp) / 60000);
//             console.log(`  ${index + 1}. ${alert.symbol} - ${alert.breakoutType} - ${timeAgo} min ago`);
//           });
//         }
//         break;

//       case 'regime':
//         const regime = getCurrentRegime();
//         console.log('\nCurrent Market Regime:');
//         console.log(`  Type: ${regime.type}`);
//         console.log(`  Strength: ${regime.strength.toFixed(2)}/100`);
//         console.log(`  Volatility: ${regime.volatility.toFixed(2)}%`);
//         console.log(`  Trend Strength: ${regime.trendStrength.toFixed(2)}/100`);
//         break;

//       case 'circuit':
//         const circuitActive = checkCircuitBreaker();
//         console.log(`\nCircuit Breaker: ${circuitActive ? 'TRIGGERED - Trading halted' : 'OK - Trading enabled'}`);
//         break;

//       case command.startsWith('loglevel') ? command : '':
//         const level = command.split(' ')[1];
//         if (['error', 'warn', 'info', 'debug'].includes(level)) {
//           logger.level = level;
//           console.log(`Log level set to: ${level}`);
//         } else {
//           console.log('Invalid log level. Use: error, warn, info, debug');
//         }
//         break;

//       case 'refresh':
//         refreshSymbolList();
//         break;

//       case 'exit':
//         console.log('Stopping bot...');
//         process.exit(0);
//         break;

//       default:
//         console.log('Unknown command. Type "help" for available commands.');
//     }

//     console.log('\nType "help" for available commands\n');
//   });
// }
// Start the application
startMonitoring().catch(logger.error);
// getVolumesFromClient(["BTCUSDT"])