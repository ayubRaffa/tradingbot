/**
* Main application file for Kline-based breakout detection
*/

import { BOT_CONFIG } from '../../config';
import { closeWebSocket, initializeWebSocket, wsEventHandlers, monitoredBinanceSymbols, subscribeToKlinesBinance, GetBinanceKlineHistory, loadBinanceCoinsInstruments, filterBinanceSymbols, highVolumeBinanceSymbols, } from './api';
import { traderBoy } from '../../alerts/telegram';
import { killAllTrades } from './trading';
import { initializeBinancePrivateWebSocket } from './risk-manager';

// const ENV_NODE = process.env.ENV_NODE



/**
 * Starts the monitoring process
 */
export async function startMonitoringBinance(): Promise<void> {
  try {
    traderBoy('🚀 Starting binance Monitor...');


    await loadBinanceCoinsInstruments();


    // Get initial symbols
    await filterBinanceSymbols();

    console.log("🚀 ~ monitoredBinanceSymbols :", monitoredBinanceSymbols.length)

    if (monitoredBinanceSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }




    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    initializeBinancePrivateWebSocket()


    for (let index = BOT_CONFIG.INTERVALS.BN.length - 1; index >= 0; index--) {
      const i = BOT_CONFIG.INTERVALS.BN[index];

      console.log("🚀 ~ startMonitoring ~ i:", i)

      await GetBinanceKlineHistory({
        interval: i,
        debug: true,
      })
    }

    subscribeToKlinesBinance(monitoredBinanceSymbols, BOT_CONFIG.INTERVALS.BN[0]);

    console.log("🚀 ~ highVolumeBinanceSymbols :", highVolumeBinanceSymbols.length)



    console.info('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      await traderBoy(`\n🛑 Monitoring stopped`);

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
    await traderBoy(`startMonitoring error: ${JSON.stringify(error)}`)
  }
}

