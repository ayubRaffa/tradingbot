/**
* Main application file for Kline-based breakout detection
*/

import { subscribeToKlines, closeWebSocket, initializeWebSocket, wsEventHandlers, monitoredBybitSymbols, GetBybitKlineHistory, loadBybitCoinsInstruments, highVolumeBybitSymbols, } from './api';
import { getSymbols } from './api';
import { traderBoy } from '../../alerts/telegram';
import { BOT_CONFIG } from 'config';
import { initializeBybitPrivateWebSocket } from './risk-manager';

export async function startMonitoringBybit(): Promise<void> {
  try {
    traderBoy().send('🚀 Starting bybit Monitor...');

    // Get initial symbols
    await getSymbols();

    console.log("🚀 ~ monitoredBybitSymbols :", monitoredBybitSymbols.length)

    if (monitoredBybitSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    await loadBybitCoinsInstruments();



    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    initializeBybitPrivateWebSocket()


    for (let index = BOT_CONFIG.BYBIT_INTERVALS.length - 1; index >= 0; index--) {
      const i = BOT_CONFIG.BYBIT_INTERVALS[index];

      console.log("🚀 ~ startMonitoring ~ i:", i)

      await GetBybitKlineHistory({
        interval: i,
        debug: true,
      })
    }

    subscribeToKlines(monitoredBybitSymbols, BOT_CONFIG.BYBIT_INTERVALS[0]);

    console.log("🚀 ~ highVolumeBybitSymbols :", highVolumeBybitSymbols.length)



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


