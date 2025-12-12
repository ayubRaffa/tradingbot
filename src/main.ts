/**
* Main application file for Kline-based breakout detection
*/

import { BOT_CONFIG } from './config';
import { subscribeToKlines, closeWebSocket, GetKlineHistory, loadCoinsInstruments, initializeWebSocket, wsEventHandlers, monitoredSymbols, } from './api';
import { getSymbols } from './api';
import { traderBoy } from './alerts/telegram';
import { initializePrivateWebSocket } from 'trades/trading';
import { sleepUntilOneMinuteBefore } from 'utils';
// import { breakoutAnalyzed, detectedSignals, triggeredAlerts } from './strategies/entry';

/**
 * Starts the monitoring process
 */
async function startMonitoring(): Promise<void> {
  try {
    console.info('🚀 Starting Kline Breakout Monitor...\n');

    // Get initial symbols
    await getSymbols();


    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    await loadCoinsInstruments();

    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    initializePrivateWebSocket()

    await sleepUntilOneMinuteBefore([0, 15, 30, 45])

    for (let index = 0; index < BOT_CONFIG.KLINE_INTERVALS.length; index++) {
      const i = BOT_CONFIG.KLINE_INTERVALS[index];
      // fetch history candles
      await GetKlineHistory(i, { debug: true })
      await traderBoy().send(`  interval:${i}  ${monitoredSymbols.length}    `)
      // Subscribe to streams
    }

    subscribeToKlines(monitoredSymbols, "1");



    //todo sell all assets
    //killAllTrades()
    // await sleep(2000);




    // displayInterval = setInterval(displayStatus, BOT_CONFIG.DISPLAY_INTERVAL_MS);
    // displayStatus()


    console.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      await traderBoy().send(`\n🛑 Monitoring stopped`);

      // isMonitoring = false;
      closeWebSocket();

      console.log('\n🛑 Monitoring stopped');
      process.exit(0);
    });
    process.on("unhandledRejection", console.error);
    process.on("uncaughtException", console.error);
  } catch (error) {
    console.error('❌ Failed to start monitoring:', error);
    await traderBoy().send(`error: ${JSON.stringify(error)}`)
    process.exit(1);
  }
}

// Start the application
startMonitoring().catch(console.error);
// initializeWebSocket(wsEventHandlers);

// subscribeToPublicTrade("BTCUSDT")

