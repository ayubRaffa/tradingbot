/**
* Main application file for Kline-based breakout detection
*/

import { subscribeToKlines, closeWebSocket, initializeWebSocket, wsEventHandlers, monitoredBybitSymbols, GetBybitKlineHistory, loadBybitCoinsInstruments, } from './api';
import { getSymbols } from './api';
import { traderBoy } from '../../alerts/telegram';
import { initializePrivateWebSocket } from 'trades/bybit/trading';
import { BOT_CONFIG } from 'config';
// import { sleep, sleepUntilNOneMinuteBefore } from 'utils';
// import { assetStore, tripleKamaStore } from 'candles_Process';
// import { tradesState } from 'trades/risk-manager';
// import { breakoutAnalyzed, detectedSignals, triggeredAlerts } from './strategies/entry';

// const ENV_NODE = process.env.ENV_NODE

// setInterval(() => {
//   console.log("KAMA states:", tripleKamaStore.size)
//   console.log("assetStore states:", assetStore.size)
//   console.log("tradesState states:", tradesState.size)
// }, 60_000)

/**
 * Starts the monitoring process
 */
export async function startMonitoringBybit(): Promise<void> {
  try {
    traderBoy().send('🚀 Starting bybit Monitor...');
    console.info('🚀 Starting Kline  Monitor...\n');

    // Get initial symbols
    await getSymbols();

    console.log("🚀 ~ startMonitoring ~ initial:", monitoredBybitSymbols.length)

    if (monitoredBybitSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    await loadBybitCoinsInstruments();

    // await sleepUntilNOneMinuteBefore([0, 15, 30, 45], 2)


    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    initializePrivateWebSocket()


    for (let index = BOT_CONFIG.BYBIT_INTERVALS.length - 1; index >= 0; index--) {
      const i = BOT_CONFIG.BYBIT_INTERVALS[index];

      console.log("🚀 ~ startMonitoring ~ i:", i)
      // fetch history candles
      // await sleep(500)

      await GetBybitKlineHistory({
        interval: i,
        debug: true,
      })
      // traderBoy().send(`  interval:${i}  ${monitoredBybitSymbols.length}    `)
      // Subscribe to streams
    }

    subscribeToKlines(monitoredBybitSymbols, BOT_CONFIG.BYBIT_INTERVALS[0]);




    console.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      await traderBoy().send(`\n🛑 Monitoring stopped`);

      // isMonitoring = false;
      closeWebSocket();
      //
      // await killAllTrades()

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


