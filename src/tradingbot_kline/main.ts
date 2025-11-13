/**
* Main application file for Kline-based breakout detection
*/

import { BOT_CONFIG } from './config';
import { subscribeToKlines, closeWebSocket, GetKlineHistory, loadCoinsInstruments, initializeWebSocket, wsEventHandlers, } from './api-client';
import { getSymbols } from './api-client'; // This function would need to be implemented
import logger from './logger';
import { sleep } from './utils';
import { traderBoy } from './alerts/telegram';
// import { breakoutAnalyzed, detectedSignals, triggeredAlerts } from './strategies/entry';




export let monitoredSymbols: string[] = [];
export function updateMonitoredSymbol(newList: string[]) { monitoredSymbols = newList }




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
    await GetKlineHistory(BOT_CONFIG.KLINE_INTERVAL, { debug: true })

    console.log("first")
    await traderBoy().send(`
  ${monitoredSymbols.length}
  `)
    // ${monitoredSymbols.toString()}
    console.log("second")

    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols met the criteria');
    }


    logger.info(monitoredSymbols.length)

    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    //todo sell all assets
    //killAllTrades()
    await sleep(2000);



    // Subscribe to streams
    subscribeToKlines(monitoredSymbols);


    // displayInterval = setInterval(displayStatus, BOT_CONFIG.DISPLAY_INTERVAL_MS);
    // displayStatus()


    logger.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      await traderBoy().send(`\n🛑 Monitoring stopped`);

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

// Start the application
startMonitoring().catch(logger.error);
// initializeWebSocket(wsEventHandlers);

// subscribeToPublicTrade("BTCUSDT")

