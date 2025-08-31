/**
* Main application file for Kline-based breakout detection
*/

import { TRADING_CONFIG } from './config';
import { initializeKlineWebSocket, subscribeToKlines, unsubscribeFromKlines, closeWebSocket } from './api-client';
import { processKlineData, detectBreakoutSignal, checkKlineAlert, createKlineAlert, cleanupKlineAlerts } from './kline-processor';
import { triggerKlineAlert } from './alert-system';
import { getHighVolumeSymbols } from './api-client'; // This function would need to be implemented
import { clearConsole, formatNumber, sleep } from './utiles';
// import { formatNumber, clearConsole, sleep } from './utils';

let monitoredSymbols: string[] = [];
let isMonitoring: boolean = false;

/**
 * Handles WebSocket Kline updates
 */
function handleKlineUpdate(data: any): void {
  console.log("🚀 ~ handleKlineUpdate ~ data:", data)
  if (!data || !data.topic) return;

  try {
    // Process Kline data
    const klineData = processKlineData(data);
    if (!klineData) return;

    // Only process if we're monitoring this symbol
    if (!monitoredSymbols.includes(klineData.symbol)) return;

    // Detect breakout signals
    const signal = detectBreakoutSignal(klineData.symbol, klineData);
    if (!signal) return;

    // Check if we should trigger an alert
    if (checkKlineAlert(klineData.symbol, signal, Date.now())) {
      // Determine breakout type
      let breakoutType: 'volume' | 'price' | 'combined' = 'price';
      if (signal.volumeRatio > TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD * 1.5) {
        breakoutType = signal.priceChange > TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD ?
          'combined' : 'volume';
      }

      createKlineAlert(klineData.symbol, signal, breakoutType);
      triggerKlineAlert(signal, breakoutType);
    }

  } catch (error) {
    console.error('Error processing Kline update:', error);
  }
}

/**
 * WebSocket event handlers
 */
const wsEventHandlers = {
  update: handleKlineUpdate,
  open: (data: any) => console.log('✅ WebSocket connected to Bybit Kline stream'),
  response: (data: any) => {
    if (data.op === 'subscribe') {
      console.log('✅ Subscribed to Kline stream:', data.req_id || 'unknown');
    }
  },
  error: (error: Error) => console.error('WebSocket error:', error.message),
  close: () => console.log('WebSocket connection closed')
};

/**
 * Displays current monitoring status
 */
function displayStatus(): void {
  clearConsole();
  console.log('\n' + '═'.repeat(70));
  console.log('📊 KLINE BREAKOUT MONITOR');
  console.log('═'.repeat(70));
  console.log(`⏰ ${new Date().toLocaleTimeString()} | ${monitoredSymbols.length} symbols`);
  console.log(`📈 Interval: ${TRADING_CONFIG.KLINE_INTERVAL} minutes`);
  console.log(`📊 Min Volume: $${formatNumber(TRADING_CONFIG.MINIMUM_VOLUME)}`);
  console.log(`🔔 Volume Spike: ${TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD}x`);
  console.log(`🎯 Price Breakout: ${TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD}%`);
  console.log('═'.repeat(70));

  // Add any additional status information here
}

/**
 * Refreshes the list of monitored symbols
 */
async function refreshSymbolList(): Promise<void> {
  console.log('\n🔄 Refreshing symbol list...');

  // This function would fetch high-volume symbols from Bybit
  const highVolumeSymbols = await getHighVolumeSymbols(
    TRADING_CONFIG.MAX_MONITORED_SYMBOLS,
  );

  const newSymbols = highVolumeSymbols.map(s => s.symbol);
  const oldSymbols = [...monitoredSymbols];

  // Find symbols to add and remove
  const symbolsToAdd = newSymbols.filter(sym => !oldSymbols.includes(sym));
  const symbolsToRemove = oldSymbols.filter(sym => !newSymbols.includes(sym));

  // Update subscriptions
  if (symbolsToRemove.length > 0) {
    unsubscribeFromKlines(symbolsToRemove, TRADING_CONFIG.KLINE_INTERVAL);
  }

  if (symbolsToAdd.length > 0) {
    subscribeToKlines(symbolsToAdd, TRADING_CONFIG.KLINE_INTERVAL);
  }

  monitoredSymbols = newSymbols;
  console.log(`✅ Monitoring ${newSymbols.length} symbols`);
}

/**
 * Starts the monitoring process
 */
async function startMonitoring(): Promise<void> {
  try {
    console.log('🚀 Starting Kline Breakout Monitor...\n');

    // Get initial symbols
    await refreshSymbolList();

    if (monitoredSymbols.length === 0) {
      throw new Error('No symbols to monitor');
    }

    // Initialize WebSocket connection
    initializeKlineWebSocket(wsEventHandlers);
    await sleep(2000);

    // Subscribe to Kline streams
    subscribeToKlines(monitoredSymbols, TRADING_CONFIG.KLINE_INTERVAL);

    isMonitoring = true;

    // Set up periodic tasks
    const displayInterval = setInterval(displayStatus, TRADING_CONFIG.DISPLAY_INTERVAL_MS);
    const refreshInterval = setInterval(refreshSymbolList, TRADING_CONFIG.REFRESH_INTERVAL_MS);
    const cleanupInterval = setInterval(cleanupKlineAlerts, TRADING_CONFIG.REFRESH_INTERVAL_MS);

    console.log('\n✅ Monitoring started! Press Ctrl+C to stop.');

    // Handle graceful shutdown
    process.on('SIGINT', async () => {
      clearInterval(displayInterval);
      clearInterval(refreshInterval);
      clearInterval(cleanupInterval);

      isMonitoring = false;
      closeWebSocket();

      console.log('\n🛑 Monitoring stopped');
      process.exit(0);
    });

  } catch (error) {
    console.error('❌ Failed to start monitoring:', error);
    process.exit(1);
  }
}

// Start the application
startMonitoring().catch(console.error);