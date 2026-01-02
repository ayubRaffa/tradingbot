/**
* Main application file for Kline-based breakout detection
*/

import { BOT_CONFIG } from '../config';
import { closeWebSocket, GetKlineHistory, loadCoinsInstruments, initializeWebSocket, wsEventHandlers, monitoredSymbols, instruments, subscribeToKlinesBinance, } from './api';
import { traderBoy } from '../alerts/telegram';
import { initializePrivateWebSocket, killAllTrades } from 'bybit/trades/trading';
import { BInterval, sleep } from 'utils';
import { getSymbols } from './api';
// import { sleep, sleepUntilNOneMinuteBefore } from 'utils';
// import { assetStore, tripleKamaStore } from 'candles_Process';
// import { tradesState } from 'trades/risk-manager';
// import { breakoutAnalyzed, detectedSignals, triggeredAlerts } from './strategies/entry';

const ENV_NODE = process.env.ENV_NODE

// setInterval(() => {
//   console.log("KAMA states:", tripleKamaStore.size)
//   console.log("assetStore states:", assetStore.size)
//   console.log("tradesState states:", tradesState.size)
// }, 60_000)

/**
 * Starts the monitoring process
 */
async function startMonitoring(): Promise<void> {
  try {
    console.info('🚀 Starting Kline  Monitor...\n');

    // Get initial symbols
    await getSymbols();

    console.log("🚀 ~ startMonitoring ~ initial:", monitoredSymbols.length)

    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    await loadCoinsInstruments();

    // await sleepUntilNOneMinuteBefore([0, 15, 30, 45], 2)


    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    initializePrivateWebSocket()


    for (let index = BOT_CONFIG.KLINE_INTERVALS.length - 1; index >= 0; index--) {
      const i = BOT_CONFIG.KLINE_INTERVALS[index];

      console.log("🚀 ~ startMonitoring ~ i:", i)
      // fetch history candles
      // await sleep(500)

      await GetKlineHistory({
        interval: BInterval(i, false),
        debug: true,
        maxC: ENV_NODE === "dev" ? 5 : 1
      })
      traderBoy().send(`  interval:${i}  ${monitoredSymbols.length}    `)
      // Subscribe to streams
    }

    subscribeToKlinesBinance(monitoredSymbols, "1");




    console.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      await traderBoy().send(`\n🛑 Monitoring stopped`);

      // isMonitoring = false;
      closeWebSocket();

      await killAllTrades()

      console.log('\n🛑 Monitoring stopped');
      process.exit(0);
    });
    process.on("unhandledRejection", console.error);
    process.on("uncaughtException", console.error);
  } catch (error) {
    console.error('❌ Failed to start monitoring:', error);
    await traderBoy().send(`startMonitoring error: ${JSON.stringify(error)}`)
  }
}

// Start the application
startMonitoring().catch(console.error);
// initializeWebSocket(wsEventHandlers);

// subscribeToPublicTrade("BTCUSDT")

