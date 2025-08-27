import { TRADING_CONFIG } from './config';
import { getHighVolumeSymbols, initializeWebSocket, subscribeToSymbols, closeWebSocket } from './api-client';
import {
  updatePriceHistory,
  updateVolumeHistory,
  currentPrices,
  priceChanges24h,
  calculatePriceIncrease,
  checkVolumeSpike,
  calculateRSI,
  getPriceArray
} from './data-processor';
import { shouldTriggerAlert, generateConfidenceScore, triggerAlert } from './alert-system';
import { calculatePositionSize, calculateStopLoss, calculateTakeProfit } from './risk-manager';
import { getMarketContext } from './market-analyzer';
import { formatNumber, formatPercent, clearConsole, sleep } from './utils';
import { TickerData } from './types';

let monitoredSymbols: TickerData[] = [];
let isMonitoring: boolean = false;

// WebSocket event handler
function handleWebSocketUpdate(data: any): void {
  if (!data || !data.topic || !data.topic.includes('tickers')) return;

  try {
    const tickerData = Array.isArray(data.data) ? data.data[0] : data.data;
    if (!tickerData || !tickerData.symbol) return;

    const symbol = tickerData.symbol;
    const newPrice = parseFloat(tickerData.lastPrice);
    const newVolume = parseFloat(tickerData.volume24h || '0');
    const timestamp = Date.now();

    if (isNaN(newPrice)) return;

    // Update data stores
    currentPrices.set(symbol, newPrice);
    updatePriceHistory(symbol, newPrice, timestamp);
    updateVolumeHistory(symbol, newVolume, timestamp);

    // Check for trading signals
    checkTradingSignal(symbol, newPrice, newVolume, timestamp);

  } catch (error) {
    console.error('Error processing update:', (error as Error).message);
  }
}

// WebSocket event handlers
const wsEventHandlers = {
  update: handleWebSocketUpdate,
  open: (data: any) => console.log('✅ WebSocket connected'),
  response: (data: any) => {
    if (data.op === 'subscribe' && data.success) {
      console.log('✅ Subscribed to:', data.args?.join(', ') || 'symbols');
    }
  },
  error: (error: Error) => console.error('WebSocket error:', error.message),
  close: () => console.log('WebSocket connection closed')
};

// Check for trading signals
function checkTradingSignal(symbol: string, currentPrice: number, currentVolume: number, timestamp: number): void {
  const priceIncrease = calculatePriceIncrease(symbol, currentPrice, timestamp, TRADING_CONFIG.TIME_WINDOW_MS);
  const volumeSpike = checkVolumeSpike(symbol, currentVolume, timestamp);
  const priceArray = getPriceArray(symbol, TRADING_CONFIG.RSI_PERIOD + 1);
  const rsi = priceArray ? calculateRSI(priceArray, TRADING_CONFIG.RSI_PERIOD) : null;

  if (shouldTriggerAlert(symbol, priceIncrease, volumeSpike, rsi, timestamp)) {
    const confidenceScore = generateConfidenceScore(priceIncrease, volumeSpike, rsi);

    if (confidenceScore >= TRADING_CONFIG.MIN_CONFIDENCE_SCORE) {
      const positionSize = calculatePositionSize(confidenceScore);
      const stopLoss = calculateStopLoss(confidenceScore, currentPrice);
      const takeProfit = calculateTakeProfit(currentPrice, priceIncrease);

      triggerAlert(symbol, {
        currentPrice,
        priceIncrease,
        volumeSpike,
        rsi,
        confidenceScore,
        positionSize,
        stopLoss,
        takeProfit
      });
    }
  }
}

// Display status
function displayStatus(): void {
  // clearConsole();
  console.log('\n' + '═'.repeat(70));
  console.log('🎯 HIGH-VOLUME CRYPTO MONITOR - EARLY MOMENTUM DETECTION');
  console.log('═'.repeat(70));
  console.log(`⏰ ${new Date().toLocaleTimeString()} | ${monitoredSymbols.length} symbols`);
  console.log(`📊 Min Volume: $${formatNumber(TRADING_CONFIG.MINIMUM_VOLUME)}`);
  console.log(`🔔 Alert: ${TRADING_CONFIG.PRICE_THRESHOLD}% in 3min + 2x volume`);
  console.log('═'.repeat(70));

  // Show top symbols by volume
  const topSymbols = [...monitoredSymbols]
    .sort((a, b) => b.volume24h - a.volume24h)
    .slice(0, 8);

  if (topSymbols.length > 0) {
    console.log('📈 TOP VOLUME SYMBOLS:');
    topSymbols.forEach((coin, index) => {
      const currentPrice = currentPrices.get(coin.symbol) || coin.lastPrice;
      // console.log("🚀 ~ displayStatus ~ currentPrice:", formatNumber(currentPrice))
      const change = currentPrice ? ((currentPrice - coin.lastPrice) / coin.lastPrice) * 100 : 0;
      console.log(`${index + 1}. ${coin.symbol.padEnd(10)} - ${currentPrice} - $${formatNumber(coin.volume24h)} - ${formatPercent(change)}`);
    });
  }
}

// Refresh symbol list
async function refreshSymbolList(): Promise<void> {
  console.log('\n🔄 Refreshing symbol list...');
  const newSymbols = await getHighVolumeSymbols(TRADING_CONFIG.MAX_MONITORED_SYMBOLS, TRADING_CONFIG.MINIMUM_VOLUME);

  if (newSymbols.length > 0) {
    monitoredSymbols = newSymbols;
    const symbolNames = newSymbols.map(s => s.symbol);

    // Update subscriptions
    // if (isMonitoring) {
    //   subscribeToSymbols(symbolNames);
    // }

    console.log(`✅ Monitoring ${newSymbols.length} high-volume symbols`);
  }
}

// Main monitoring function
async function startMonitoring(): Promise<void> {
  try {

    // Get initial symbols
    await refreshSymbolList();

    if (monitoredSymbols.length === 0) {
      throw new Error('No high-volume symbols found');
    }

    // Initialize WebSocket
    initializeWebSocket(wsEventHandlers);
    await sleep(2000);

    // Subscribe to symbols
    const symbolNames = monitoredSymbols.map(s => s.symbol);
    subscribeToSymbols(symbolNames);

    isMonitoring = true;

    // Start display updates
    const displayInterval = setInterval(displayStatus, TRADING_CONFIG.DISPLAY_INTERVAL_MS);

    // Refresh symbols periodically
    // const refreshInterval = setInterval(refreshSymbolList, TRADING_CONFIG.REFRESH_INTERVAL_MS);

    console.log('\n✅ Monitoring started! Press Ctrl+C to stop.');
    console.log('🔔 Early momentum alerts will appear here');

    // Handle shutdown
    process.on('SIGINT', async () => {
      console.log('\n🛑 Shutting down...');
      clearInterval(displayInterval);
      // clearInterval(refreshInterval);
      isMonitoring = false;
      closeWebSocket();
      await sleep(1000);
      process.exit(0);
    });

  } catch (error) {
    console.error('❌ Failed to start monitoring:', (error as Error).message);
    closeWebSocket();
    process.exit(1);
  }
}

// Start the application
startMonitoring().catch(console.error);