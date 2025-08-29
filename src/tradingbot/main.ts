/**
 * Main application file for the Crypto Momentum Monitor
 * Coordinates all modules and handles the main event loop
 */

import { TRADING_CONFIG } from './config';
import { getHighVolumeSymbols, initializeWebSocket, subscribeToSymbols, unsubscribeFromSymbols, closeWebSocket } from './api-client';
import { checkVolumeSpike, cleanupVolumeAlerts, volumeAlerts } from './volume-detector';
// import { updatePriceHistory, checkPriceConfirmation, getPriceArray } from './price-confirmer';
import { triggerVolumeAlert, triggerTradingAlert, cleanupAlerts } from './alert-system';
import { calculatePositionSize, calculateStopLoss, calculateTakeProfit } from './risk-manager';
import { generateConfidenceScore } from './alert-system';
import { formatNumber, formatPercent, clearConsole, sleep } from './utils';
import { TickerData } from './types';
// import { checkRSICondition, cleanupRSIAlerts } from './price-confirmer';
import { triggerRSIAlert } from './alert-system';
import { checkPriceBullishConfirmation, cleanupRSIAlerts, updatePriceHistory } from './price-confirmer';
import { calculateRSI, getPriceArray } from './data-processor';
import { DEFAULT_EXECUTION_CONFIG, loadExecutionConfig, validateConfig } from './executeTrade/config';
import { executeTrade, getAccountBalance, getCurrentMode, initializeExecution, switchMode } from './executeTrade/switch';
import { TradeOrder } from './executeTrade/types';

// Load execution configuration
const executionConfig = loadExecutionConfig();
// Validate configuration
const configErrors = validateConfig(executionConfig);
if (configErrors.length > 0) {
  console.error('Configuration errors:');
  configErrors.forEach(error => console.error(`- ${error}`));
  console.log('Using default configuration for paper trading');
  initializeExecution(DEFAULT_EXECUTION_CONFIG);
} else {
  initializeExecution(executionConfig);
}

// Application state
let monitoredSymbols: TickerData[] = [];
let isMonitoring: boolean = false;
let displayInterval: NodeJS.Timeout | null = null;
let refreshInterval: NodeJS.Timeout | null = null;
let cleanupInterval: NodeJS.Timeout | null = null;
let accountDisplay: NodeJS.Timeout | null = null;

let tradesOrder: TradeOrder[] = []

/**
 * Handles WebSocket update events from Bybit
 * Processes ticker data and detects trading opportunities
 */
function handleWebSocketUpdate(data: any): void {
  if (!data || !data.topic || !data.topic.includes('tickers')) return;

  try {
    const tickerData = Array.isArray(data.data) ? data.data[0] : data.data;
    if (!tickerData || !tickerData.symbol) return;

    const symbol = tickerData.symbol;

    // Only process if we're monitoring this symbol
    if (!monitoredSymbols.some(s => s.symbol === symbol)) return;

    const newPrice = parseFloat(tickerData.lastPrice);
    const newVolume = parseFloat(tickerData.volume24h || '0');
    const timestamp = Date.now();

    if (isNaN(newPrice)) return;

    // Update price history with sampling
    updatePriceHistory(symbol, newPrice, timestamp);

    // STAGE 1: Check for volume spike first
    const volumeSpike = checkVolumeSpike(symbol, newVolume, timestamp);

    if (volumeSpike) {
      // Set the price at the time of volume spike
      volumeSpike.priceAtSpike = newPrice;

      // Trigger volume alert (first stage detection)
      triggerVolumeAlert(symbol, volumeSpike.volumeRatio, newPrice, timestamp);
    }

    // STAGE 2: Check for price confirmation on existing volume alerts
    if (volumeAlerts.has(symbol)) {
      const alert = volumeAlerts.get(symbol)!;

      if (!alert.confirmed) {
        const isConfirmed = checkPriceBullishConfirmation(symbol, newPrice, timestamp);

        if (isConfirmed) {
          // STAGE 3: Generate full trading alert after confirmation
          const rsi = getPriceArray(symbol) ? calculateRSI(getPriceArray(symbol)!, TRADING_CONFIG.RSI_PERIOD) : null;
          const confidenceScore = generateConfidenceScore(alert.priceIncrease!, alert.volumeRatio, rsi);

          if (confidenceScore >= TRADING_CONFIG.MIN_CONFIDENCE_SCORE) {
            (async () => {
              const availableBalance = (await getAccountBalance()).availableBalance
              const positionSize = calculatePositionSize(symbol, availableBalance, confidenceScore);
              const stopLoss = calculateStopLoss(confidenceScore, newPrice);
              const takeProfit = calculateTakeProfit(newPrice, alert.priceIncrease!);

              triggerTradingAlert(symbol, {
                currentPrice: newPrice,
                priceIncrease: alert.priceIncrease!,
                volumeSpike: alert.volumeRatio,
                rsi,
                confidenceScore,
                positionSize,
                stopLoss,
                takeProfit
              });

              console.log("🚀 ~ handleWebSocketUpdate ~ data:", data)
              handleTradingSignal(symbol, {
                currentPrice: newPrice,
                positionSize
              })
            })()
          }
        }
      }
    }

  } catch (error) {
    console.error('Error processing update:', (error as Error).message);
  }
}

/**
 * WebSocket event handlers for connection management
 */
const wsEventHandlers = {
  update: handleWebSocketUpdate,
  open: (data: any) => console.log('✅ WebSocket connected to Bybit'),
  response: (data: any) => {
    if (data.op === 'subscribe' && data.success) {
      console.log('✅ Successfully subscribed to:', data.args?.join(', ') || 'symbols');
    }
  },
  error: (error: Error) => console.error('WebSocket error:', error.message),
  close: () => console.log('WebSocket connection closed')
};

/**
 * Generates display content for the console
 * Shows active alerts, top symbols, and system status
 */
function generateDisplayContent(): string {
  let content = '\n' + '═'.repeat(70) + '\n';
  content += '🎯 VOLUME-FIRST CRYPTO MOMENTUM MONITOR WITH RSI\n';
  content += '═'.repeat(70) + '\n';
  content += `⏰ ${new Date().toLocaleTimeString()} | ${monitoredSymbols.length} symbols\n`;
  content += `📊 Min Volume: $${formatNumber(TRADING_CONFIG.MINIMUM_VOLUME)}\n`;
  content += `🔔 Volume Spike: ${TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD}x average\n`;
  content += `✅ Price Confirm: ${TRADING_CONFIG.PRICE_CONFIRMATION_THRESHOLD}% increase\n`;
  content += `📈 RSI Overbought: >${TRADING_CONFIG.RSI_OVERBOUGHT} | Oversold: <${TRADING_CONFIG.RSI_OVERSOLD}\n`;
  content += '═'.repeat(70) + '\n';

  // Show active volume alerts
  if (volumeAlerts.size > 0) {
    content += '📢 ACTIVE VOLUME ALERTS:\n';
    let alertCount = 0;

    volumeAlerts.forEach((alert, symbol) => {
      if (alertCount < 5) { // Show max 5 alerts
        const status = alert.confirmed ? '✅ CONFIRMED' : '⏳ PENDING';
        const priceInfo = alert.confirmed ? ` | Price: +${alert.priceIncrease?.toFixed(2)}%` : '';
        content += `${symbol}: ${status} | Vol: ${alert.volumeRatio.toFixed(2)}x${priceInfo}\n`;
        alertCount++;
      }
    });

    content += '\n';
  }

  // Show top symbols by volume
  const topSymbols = [...monitoredSymbols]
    .sort((a, b) => b.volume24h - a.volume24h)
    .slice(0, 5);

  if (topSymbols.length > 0) {
    content += '📈 TOP VOLUME SYMBOLS:\n';
    topSymbols.forEach((coin, index) => {
      content += `${index + 1}. ${coin.symbol.padEnd(10)} - $${formatNumber(coin.volume24h)}\n`;
    });
  }

  return content;
}
// Add a function to display account status
async function displayAccountStatus(): Promise<void> {
  try {
    const balance = await getAccountBalance();
    const mode = getCurrentMode();

    console.log(`\n=== ACCOUNT STATUS (${mode} MODE) ===`);
    console.log(`Total Balance: $${balance.totalBalance.toFixed(2)}`);
    console.log(`Available Balance: $${balance.availableBalance.toFixed(2)}`);

    if (balance.positions.length > 0) {
      console.log('\nPositions:');
      balance.positions.forEach(position => {
        console.log(`${position.symbol}: ${position.quantity} @ $${position.entryPrice.toFixed(2)}`);
        console.log(`  Current Value: $${position.currentValue.toFixed(2)}`);
        console.log(`  Unrealized P&L: $${position.unrealizedPnl.toFixed(2)}`);
      });
    }

    console.log('======================\n');
  } catch (error) {
    console.error('Error getting account status:', error);
  }
}

/**
 * Updates the console display with current system status
 */
function updateDisplay(): void {
  clearConsole();
  console.log(generateDisplayContent());
}

/**
 * Refreshes the list of monitored symbols based on volume
 */
async function refreshSymbolList(): Promise<void> {
  console.log('\n🔄 Refreshing symbol list based on volume...');
  const newSymbols = await getHighVolumeSymbols(
    TRADING_CONFIG.MAX_MONITORED_SYMBOLS,
    TRADING_CONFIG.MINIMUM_VOLUME
  );

  if (newSymbols.length > 0) {
    const oldSymbols = monitoredSymbols.map(s => s.symbol);
    const newSymbolNames = newSymbols.map(s => s.symbol);

    // Find symbols to add and remove
    const symbolsToAdd = newSymbolNames.filter(sym => !oldSymbols.includes(sym));
    const symbolsToRemove = oldSymbols.filter(sym => !newSymbolNames.includes(sym));

    // Unsubscribe from removed symbols
    if (symbolsToRemove.length > 0) {
      console.log('➖ Removing symbols:', symbolsToRemove.join(', '));
      unsubscribeFromSymbols(symbolsToRemove);
    }

    // Subscribe to new symbols
    if (symbolsToAdd.length > 0) {
      console.log('➕ Adding new symbols:', symbolsToAdd.join(', '));
      subscribeToSymbols(symbolsToAdd);
    }

    monitoredSymbols = newSymbols;
    console.log(`✅ Monitoring ${newSymbols.length} high-volume symbols`);
  }
}

/**
 * Cleans up old data to prevent memory issues
 */
function performCleanup(): void {
  cleanupVolumeAlerts();
  cleanupAlerts();
  cleanupRSIAlerts(); // Add RSI alert cleanup
  console.log('🧹 Performed cleanup of old data');
}



// Time window (in milliseconds) to consider an order "recent" (e.g., 5 minutes)


function isDuplicateOrder(symbol: string): boolean {
  // Check for same order ID within the time window
  const foundMatch = tradesOrder.find(e => e.symbol === symbol);
  if (!foundMatch || foundMatch.status !== "filled") return false
  if ((Date.now() - foundMatch.timestamp) < TRADING_CONFIG.ORDER_DUPLICATE_WINDOW) return true


  // Optional: Add additional checks here (e.g., same symbol/type/price/amount)
  // Example: Check for similar orders based on content within the time window
  // const duplicate = Object.entries(activeOrders).find(([id, timestamp]) => {
  //   return id !== order.id &&
  //          (Date.now() - timestamp) < ORDER_DUPLICATE_WINDOW &&
  //          // Add your custom similarity logic here
  // });
  // if (duplicate) return true;

  return false;
}



// Modify the trading signal handler to use the execution module
async function handleTradingSignal(symbol: string, signalData: {
  currentPrice: number,
  positionSize: number
}): Promise<void> {


  try {


    //todo handle order duplicate check logic
    // Check for duplicates before execution
    if (isDuplicateOrder(symbol)) {
      console.log(`Duplicate order ${symbol} rejected`);
      return;
    }

    // Now you can pass this quantity to your executeTrade function
    const order: TradeOrder = {
      symbol: symbol,
      // side: signalData.action,
      type: 'market',
      // price: signalData.entryPrice,
      quantity: signalData.positionSize,
      action: "buy",
      timestamp: Date.now()

    };



    console.log(`Executing ${order.action} order for ${order.quantity} ${order.symbol}...`);
    const result = await executeTrade(order);

    if (result.success) {

      order.status = "filled"
      order.timestamp = new Date().getTime()

      console.log(`Order executed successfully: ${result.orderId}`);
      console.log(`Filled price: $${result.filledPrice}, Commission: $${result.commission}`);

      // Update balance display
      const balance = await getAccountBalance();
      console.log(`New balance: $${balance.totalBalance.toFixed(2)}`);
    } else {
      order.status = "failed"
      order.timestamp = new Date().getTime()


      console.error(`Order failed: ${result.message}`);
    }

    // push order to orders list
    tradesOrder.push(order)


  } catch (error) {

    console.error('Error executing trade:', error);
  }
}

/**
 * Starts the monitoring process
 * Initializes WebSocket connection and sets up intervals
 */
async function startMonitoring(): Promise<void> {
  try {
    console.log('🚀 Starting Volume-First Crypto Momentum Monitor...\n');

    // Get initial symbols based on volume
    await refreshSymbolList();


    if (monitoredSymbols.length === 0) {
      throw new Error('No high-volume symbols found to monitor');
    }

    // Initialize WebSocket connection
    initializeWebSocket(wsEventHandlers);
    await sleep(2000); // Wait for connection

    // Subscribe to all monitored symbols
    const symbolNames = monitoredSymbols.map(s => s.symbol);
    subscribeToSymbols(symbolNames);

    isMonitoring = true;

    // Set up periodic tasks
    displayInterval = setInterval(updateDisplay, TRADING_CONFIG.DISPLAY_INTERVAL_MS);
    refreshInterval = setInterval(refreshSymbolList, TRADING_CONFIG.REFRESH_INTERVAL_MS);
    cleanupInterval = setInterval(performCleanup, TRADING_CONFIG.REFRESH_INTERVAL_MS);
    accountDisplay = setInterval(performCleanup, TRADING_CONFIG.REFRESH_INTERVAL_MS);
    accountDisplay = setInterval(displayAccountStatus, 5 * 60 * 1000); // Every 5 minutes

    // Display initial account status
    await displayAccountStatus();
    // Set up periodic account status updates

    console.log('\n✅ Monitoring started! Press Ctrl+C to stop.');
    console.log('🔔 Volume spikes will be detected first, then price confirmation');

  } catch (error) {
    console.error('❌ Failed to start monitoring:', (error as Error).message);
    stopMonitoring();
    process.exit(1);
  }
}

/**
 * Stops the monitoring process and cleans up resources
 */
function stopMonitoring(): void {
  console.log('\n🛑 Stopping monitoring...');

  // Clear intervals
  if (displayInterval) clearInterval(displayInterval);
  if (refreshInterval) clearInterval(refreshInterval);
  if (cleanupInterval) clearInterval(cleanupInterval);
  if (cleanupInterval) clearInterval(accountDisplay);
  if (accountDisplay) clearInterval(accountDisplay);

  isMonitoring = false;

  // Close WebSocket connection
  closeWebSocket();

  console.log('✅ Monitoring stopped and resources cleaned up');
}

/**
 * Handles graceful shutdown on SIGINT (Ctrl+C)
 */
process.on('SIGINT', async () => {
  console.log('\n🛑 Received shutdown signal...');
  stopMonitoring();
  await sleep(1000);
  process.exit(0);
});

/**
 * Handles graceful shutdown on SIGTERM
 */
process.on('SIGTERM', async () => {
  console.log('\n🛑 Received termination signal...');
  stopMonitoring();
  await sleep(1000);
  process.exit(0);
});


// Add command line interface for mode switching
process.stdin.on('data', (data) => {
  const input = data.toString().trim().toLowerCase();

  if (input === 'mode paper') {
    switchMode('PAPER');
    displayAccountStatus();
  } else if (input === 'mode live') {
    try {
      switchMode('LIVE');
      displayAccountStatus();
    } catch (error) {
      console.error('Failed to switch to live mode:', error);
    }
  } else if (input === 'status') {
    displayAccountStatus();
  } else if (input === 'help') {
    console.log('\nAvailable commands:');
    console.log('mode paper - Switch to paper trading mode');
    console.log('mode live - Switch to live trading mode');
    console.log('status - Show account status');
    console.log('help - Show this help message');
  }
});


// Start the application
startMonitoring().catch(console.error);