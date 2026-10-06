/**
* Main application file for Kline-based breakout detection
*/

import { BOT_CONFIG } from '../../config';
// import { traderBoy } from '../../alerts/telegram';
import { filterMexcSymbols, GetMexcKlineHistory, initializeMexcWebSocket, loadMexcCoinsInstruments, monitoredMexcSymbols } from './api';
import { initializeMexcPrivateWebSocket } from './mexc-api-demo/userdata';
import { MexcWsIntervals } from 'utils';
// const ENV_NODE = process.env.ENV_NODE

export let marketWs: {
  subscribeKlines: (symbols, interval) => void;
  unsubscribeKlines: (symbols, interval) => void;
  close(): void;
}

/**
 * Starts the monitoring process
 */
export async function startMonitoringMexc(): Promise<void> {
  try {
    // traderBoy().send('🚀 Starting Mexc Monitor...');


    await loadMexcCoinsInstruments();


    // Get initial symbols
    await filterMexcSymbols();

    console.log("🚀 ~ monitoredMexcSymbols :", monitoredMexcSymbols.length)

    if (monitoredMexcSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }


    // Private account data
    initializeMexcPrivateWebSocket()


    for (let index = BOT_CONFIG.Mexc_INTERVALS.length - 1; index >= 0; index--) {
      const i = BOT_CONFIG.Mexc_INTERVALS[index];

      console.log("🚀 ~ startMonitoring mexc ~ i:", i)

      await GetMexcKlineHistory({
        interval: i,
        debug: true,
      })
    }

    // Initialize WebSocket connection
    marketWs = await initializeMexcWebSocket();
    marketWs.subscribeKlines(monitoredMexcSymbols, MexcWsIntervals(BOT_CONFIG.Mexc_INTERVALS[0]))



    console.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      // await traderBoy().send(`\n🛑 Monitoring stopped`);

      // isMonitoring = false;
      // closeWebSocket();

      // await killAllTrades()

      console.log('\n🛑 Monitoring stopped');
      process.exit(0);
    });
    process.on("unhandledRejection", console.error);
    process.on("uncaughtException", console.error);
  } catch (error) {
    console.error('❌ Failed to start monitoring:', error);
    // await traderBoy().send(`startMonitoring error: ${JSON.stringify(error)}`)
  }
}


