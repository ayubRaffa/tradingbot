/**
* Main application file for Kline-based breakout detection
*/

import { TRADING_CONFIG } from './config';
import { initializeKlineWebSocket, subscribeToKlines, closeWebSocket, GetKlineHistory } from './api-client';
import { cleanupKlineAlerts, klinesHistory, Indicators, klineAlerts, detectedSignals, processedKlines, breakoutAnalyzed } from './kline-processor';
import { getSymbols } from './api-client'; // This function would need to be implemented
import { sleep } from './utiles';
import logger from './logger';
import { handleKlineUpdate, handleTickers, triggeredAlerts } from './Handler';
import { bollingerEdge, getCombinedSignal } from './bollingerband';
import { traderBoy } from './alerts/telegram';
// import { formatNumber, clearConsole, sleep } from './utils';

export let monitoredSymbols: string[] = [];


export let displayInterval: NodeJS.Timeout


/**
 * Health check and performance monitoring
 */
const startTime = Date.now();

function getPerformanceStats() {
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
    breakoutAnalyzed,
    signalRate: signalRate + '%',
    alertRate: alertRate + '%'
  };
}


export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }
// let isMonitoring: boolean = false;

// export let displayInterval: NodeJS.Timeout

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
  console.log(`🚀 breakoutAnalysed: ${stats.breakoutAnalyzed} Klines`);
  console.log(`🎯 Signals: ${stats.detectedSignals} (${stats.signalRate} of klines)`);
  console.log(`🔔 Alerts: ${stats.triggeredAlerts} (${stats.alertRate} of signals)`);
  console.log(`🚨 Active: ${activeAlerts} alerts in cooldown`);
  // console.log(`⚡ Circuit Breaker: ${circuitBreakerActive ? 'TRIGGERED' : 'OK'}`);
  console.log('═'.repeat(80));



  console.log('═'.repeat(80));
}

/**
 * Starts the monitoring process
 */
async function startMonitoring(): Promise<void> {
  try {
    logger.info('🚀 Starting Kline Breakout Monitor...\n');

    // Get initial symbols
    await getSymbols();

    console.log("🚀 ~ startMonitoring ~ monitoredSymbols:", monitoredSymbols)
    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    // fetch history candles
    await GetKlineHistory(TRADING_CONFIG.KLINE_INTERVAL, TRADING_CONFIG.LIMIT_HISTORY)



    monitor()


    // Initialize WebSocket connection
    initializeKlineWebSocket(wsEventHandlers);
    // await sleep(2000);

    // Subscribe to streams
    subscribeToKlines(monitoredSymbols);


    displayInterval = setInterval(displayStatus, TRADING_CONFIG.DISPLAY_INTERVAL_MS);
    // const cleanupInterval = setInterval(cleanupKlineAlerts, TRADING_CONFIG.REFRESH_INTERVAL_MS);
    // const regimeCheckInterval = setInterval(checkMarketRegime, 60000); // Check regime every minute



    logger.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      clearInterval(displayInterval);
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

async function monitor() {
  // await bollingerEdge('15', TRADING_CONFIG.LIMIT_HISTORY)
  // setInterval(async () => {
  //   bollingerEdge('15', 1)
  // }, 1000 * 60 * 15);
  await bollingerEdge('60', TRADING_CONFIG.LIMIT_HISTORY)
  setInterval(async () => {
    bollingerEdge('60', 1)
  }, 1000 * 60 * 60);
  await bollingerEdge('240', TRADING_CONFIG.LIMIT_HISTORY)
  setInterval(async () => {
    bollingerEdge('240', 1)
  }, 1000 * 60 * 60 * 4);
  // await bollingerEdge('D', TRADING_CONFIG.LIMIT_HISTORY)
  // setInterval(async () => {
  //   bollingerEdge('D', 1)
  // }, 1000 * 60 * 60 * 24);
}

// Start the application
startMonitoring().catch(logger.error);


