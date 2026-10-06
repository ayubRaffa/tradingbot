/**
* Main application file for Kline-based breakout detection
*/

import { traderBoy } from 'alerts/telegram';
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
    traderBoy('🚀 Starting Mexc Monitor...');


    await loadMexcCoinsInstruments();


    // Get initial symbols
    await filterMexcSymbols();

    console.log("🚀 ~ monitoredMexcSymbols :", monitoredMexcSymbols.length)

    if (monitoredMexcSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }


    // Private account data
    initializeMexcPrivateWebSocket()


    for (let index = BOT_CONFIG.INTERVALS.MX.length - 1; index >= 0; index--) {
      const i = BOT_CONFIG.INTERVALS.MX[index];

      console.log("🚀 ~ startMonitoring mexc ~ i:", i)

      await GetMexcKlineHistory({
        interval: i,
        debug: true,
      })
    }

    // Initialize WebSocket connection
    marketWs = await initializeMexcWebSocket();
    marketWs.subscribeKlines(monitoredMexcSymbols, MexcWsIntervals(BOT_CONFIG.INTERVALS.MX[0]))

    console.log("🚀 ~Subscribed to monitoredMexcSymbols :", monitoredMexcSymbols.length)


    console.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      // await traderBoy(`\n🛑 Monitoring stopped`);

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
    // await traderBoy(`startMonitoring error: ${JSON.stringify(error)}`)
  }
}


