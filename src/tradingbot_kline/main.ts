/**
* Main application file for Kline-based breakout detection
*/

import { BOT_CONFIG } from './config';
import { subscribeToKlines, closeWebSocket, GetKlineHistory, loadCoinsInstruments, subscribeToPublicTrade, initializeWebSocket, unsubscribeToPublicTrade } from './api-client';
import { processedKlines } from './kline-processor';
import { getSymbols } from './api-client'; // This function would need to be implemented
import logger from './logger';
import { analyzeSpikeNature, breakoutAnalyzed, detectedSignals, handleKlineUpdate, triggeredAlerts } from './Handlers';
import { sleep } from './utiles';
import { handleTickers } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { TradeBuffer } from './types';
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
let processTicker = true
const wsEventHandlers = {
  update: async (data) => {
    if (!data.topic) { console.log('no topic'); return };
    if (data.topic.startsWith("kline")) return handleKlineUpdate(data);
    if (data.topic.startsWith("publicTrade")) return handlePublicTradeUpdate(data);
    if (data.topic.startsWith("tickers")) {
      if (processTicker) {
        processTicker = false
        await handleTickers(data)
        processTicker = true
      }
    };
  },
  message: (message) => {
    console.log("🚀 ~ message:", message)
  },
  open: () => {
    logger.info('WebSocket connected to Bybit Kline stream');
    console.log('✅ WebSocket connected to Bybit Kline stream');
  },
  response: (data) => {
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
  // const activeAlerts = Array.from(klineAlerts.values()).filter(alert =>
  //   Date.now() - alert.timestamp < BOT_CONFIG.ALERT_COOLDOWN_MS
  // ).length;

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
  // console.log(`🚨 Active: ${activeAlerts} alerts in cooldown`);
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


    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    await loadCoinsInstruments();

    // fetch history candles
    await GetKlineHistory(BOT_CONFIG.KLINE_INTERVAL, BOT_CONFIG.LIMIT_HISTORY)


    console.log('monitoredSymbols.length', monitoredSymbols.length)

    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols met the criteria');
    }

    // monitor()

    logger.info(monitoredSymbols.length)

    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    await sleep(2000);

    // Subscribe to streams
    subscribeToKlines(monitoredSymbols);


    displayInterval = setInterval(displayStatus, BOT_CONFIG.DISPLAY_INTERVAL_MS);
    displayStatus()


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
    await traderBoy().send(`error: ${JSON.stringify(error)}`)
    process.exit(1);
  }
}

async function monitor() {
  // await bollingerEdge('15', BOT_CONFIG.LIMIT_HISTORY)
  // setInterval(async () => {
  //   bollingerEdge('15', 1)
  // }, 1000 * 60 * 15);
  // await bollingerEdge('60', BOT_CONFIG.LIMIT_HISTORY)
  // setInterval(async () => {
  //   bollingerEdge('60', 1)
  // }, 1000 * 60 * 60);
  // await bollingerEdge('240', BOT_CONFIG.LIMIT_HISTORY)
  // setInterval(async () => {
  //   bollingerEdge('240', 1)
  // }, 1000 * 60 * 60 * 4);
  // await bollingerEdge('D', BOT_CONFIG.LIMIT_HISTORY)
  // setInterval(async () => {
  //   bollingerEdge('D', 1)
  // }, 1000 * 60 * 60 * 24);
}

// Start the application
// startMonitoring().catch(logger.error);

const lastNMinuteTradeBuffer: TradeBuffer[] = []


  ; (async function () {

    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    await sleep(500); // Wait for connection
    subscribeToPublicTrade("BTCUSDT")
    setTimeout(() => {
      unsubscribeToPublicTrade("BTCUSDT")
      console.log("🚀 ~ lastNMinuteTradeBuffer:", lastNMinuteTradeBuffer.length)
      const { distribution, finalScore } = analyzeSpikeNature(lastNMinuteTradeBuffer, Date.now() - (3 * 60 * 1000))
      console.log("🚀 ~ distribution:", distribution)
      console.log("🚀 ~ finalScore:", finalScore)
    }, 3 * 60 * 1000);
  })()

function handlePublicTradeUpdate(RawData) {
  const data = RawData.data[0] as {
    i: "2290000000900060591",
    T: 1759104339765,
    p: "112110.6",
    v: "0.000528",
    S: "Sell",
    seq: 86415914879,
    s: "BTCUSDT",
    BT: false,
    RPI: false,
  }

  console.count("first")
  lastNMinuteTradeBuffer.push({ price: +data.p, side: data.S, size: +data.v, ts: +data.T || Date.now() })


}