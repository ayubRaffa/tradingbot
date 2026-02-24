/**
* Main application file for Kline-based breakout detection
*/

import { BOT_CONFIG } from '../../config';
import { closeWebSocket, initializeWebSocket, wsEventHandlers, monitoredBinanceSymbols, subscribeToKlinesBinance, GetBinanceKlineHistory, loadBinanceCoinsInstruments, filterBinanceSymbols, } from './api';
import { traderBoy } from '../../alerts/telegram';
import { killAllTrades } from './trading';

const ENV_NODE = process.env.ENV_NODE



/**
 * Starts the monitoring process
 */
export async function startMonitoringBinance(): Promise<void> {
  try {
    console.info('🚀 Starting Kline  Monitor...\n');


    await loadBinanceCoinsInstruments();


    // Get initial symbols
    await filterBinanceSymbols();

    console.log("🚀 ~ startMonitoring ~ initial:", monitoredBinanceSymbols.length)

    if (monitoredBinanceSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }


    // await sleepUntilNOneMinuteBefore([0, 15, 30, 45], 2)


    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    // initializePrivateWebSocket()
    // subscribeWithSignature();


    for (let index = BOT_CONFIG.BINANCE_INTERVALS.length - 1; index >= 0; index--) {
      const i = BOT_CONFIG.BINANCE_INTERVALS[index];

      console.log("🚀 ~ startMonitoring ~ i:", i)
      // fetch history candles
      // await sleep(500)

      await GetBinanceKlineHistory({
        interval: i,
        debug: true,
        maxC: ENV_NODE === "dev" ? 1 : 2
      })
      traderBoy().send(`  interval:${i}  ${monitoredBinanceSymbols.length}    `)
      // Subscribe to streams
    }

    subscribeToKlinesBinance(monitoredBinanceSymbols, BOT_CONFIG.BASE_INTERVAL.binance);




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

