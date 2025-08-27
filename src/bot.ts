const { RestClientV5, WebsocketClient } = require('bybit-api');

// Global state
let monitoredSymbols = [];
let currentPrices = new Map();
let priceChanges24h = new Map();
let priceHistory = new Map();
let wsClient = null;
let updateInterval = null;
let alertCooldown = new Map();

// Configuration
const MINIMUM_VOLUME = 500000; // Minimum 24h volume threshold
// More sensitive detection for earlier entry
const ABNORMAL_INCREASE_THRESHOLD = 8; // Reduced from 20% to 8%
const TIME_WINDOW_MS = 3 * 60 * 1000; // Reduced from 5min to 3min
const ALERT_COOLDOWN_MS = 2 * 60 * 1000; // Shorter cooldown for rapid movements

// Get symbols with sufficient volume from REST API
async function getHighVolumeSymbols(limit = 50) {
  try {
    const restClient = new RestClientV5();
    const response = await restClient.getTickers({
      category: 'spot',
      limit: 200
    });

    if (response.retCode !== 0) {
      throw new Error(`API Error: ${response.retMsg}`);
    }

    // Filter symbols by volume and other criteria
    return response.result.list
      .filter(ticker => {
        const volume = parseFloat(ticker.volume24h || 0);
        const hasSufficientVolume = volume >= MINIMUM_VOLUME;
        const hasPriceData = ticker.lastPrice && ticker.price24hPcnt;

        return hasSufficientVolume && hasPriceData;
      })
      .map(ticker => ({
        symbol: ticker.symbol,
        lastPrice: parseFloat(ticker.lastPrice),
        priceChange24h: parseFloat(ticker.price24hPcnt) * 100,
        volume24h: parseFloat(ticker.volume24h),
        turnover24h: parseFloat(ticker.turnover24h || 0)
      }))
      .sort((a, b) => b.volume24h - a.volume24h) // Sort by volume descending
      .slice(0, limit);

  } catch (error) {
    console.error('Error fetching high volume symbols:', error.message);
    return [];
  }
}

// Initialize WebSocket client
function initializeWebSocket() {
  wsClient = new WebsocketClient({
    testnet: false
  });

  // Set up event handlers
  wsClient.on('update', handleWebSocketUpdate);
  wsClient.on('open', handleWebSocketOpen);
  wsClient.on('response', handleWebSocketResponse);
  wsClient.on('error', handleWebSocketError);
  wsClient.on('close', handleWebSocketClose);
}

// Handle WebSocket messages
function handleWebSocketUpdate(data) {
  if (!data || !data.topic) return;

  if (data.topic.includes('tickers')) {
    processTickerUpdate(data);
  }
}

function processTickerUpdate(data) {
  try {
    const tickerData = Array.isArray(data.data) ? data.data[0] : data.data;

    if (!tickerData || !tickerData.symbol) return;

    const symbol = tickerData.symbol;
    const newPrice = parseFloat(tickerData.lastPrice);
    const new24hChange = parseFloat(tickerData.price24hPcnt) * 100;
    const timestamp = Date.now();

    if (isNaN(newPrice) || isNaN(new24hChange)) return;

    // Update current price
    currentPrices.set(symbol, newPrice);

    // Update 24h change if available
    if (new24hChange !== 0) {
      priceChanges24h.set(symbol, new24hChange);
    }

    // Update price history for 5-minute tracking
    updatePriceHistory(symbol, newPrice, timestamp);

    // Check for abnormal price increases
    checkForAbnormalIncrease(symbol, newPrice, timestamp);

  } catch (error) {
    console.error('Error processing ticker update:', error.message);
  }
}

// Update price history for a symbol
function updatePriceHistory(symbol, price, timestamp) {
  if (!priceHistory.has(symbol)) {
    priceHistory.set(symbol, []);
  }

  const history = priceHistory.get(symbol);
  history.push({ price, timestamp });

  // Keep only the last 30 minutes of data
  const thirtyMinutesAgo = timestamp - (30 * 60 * 1000);
  const filteredHistory = history.filter(entry => entry.timestamp > thirtyMinutesAgo);
  priceHistory.set(symbol, filteredHistory);
}

// Check for abnormal price increases
function checkForAbnormalIncrease(symbol, currentPrice, currentTimestamp) {
  const history = priceHistory.get(symbol);
  if (!history || history.length < 2) return;

  // Find the price 5 minutes ago
  const fiveMinutesAgo = currentTimestamp - TIME_WINDOW_MS;
  const pastPriceEntry = history.find(entry => entry.timestamp <= fiveMinutesAgo);

  if (!pastPriceEntry) return; // Not enough history yet

  const pastPrice = pastPriceEntry.price;
  const priceIncrease = ((currentPrice - pastPrice) / pastPrice) * 100;

  // Check if increase exceeds threshold and not in cooldown
  const lastAlertTime = alertCooldown.get(symbol) || 0;
  const isCooldownOver = (currentTimestamp - lastAlertTime) > ALERT_COOLDOWN_MS;

  if (priceIncrease >= ABNORMAL_INCREASE_THRESHOLD && isCooldownOver) {
    triggerAbnormalIncreaseAlert(symbol, currentPrice, pastPrice, priceIncrease, currentTimestamp);
    alertCooldown.set(symbol, currentTimestamp);
  }
}

// Trigger alert for abnormal price increase
function triggerAbnormalIncreaseAlert(symbol, currentPrice, pastPrice, increasePercent, timestamp) {
  console.log('\n🚨🚨🚨 ABNORMAL PRICE INCREASE ALERT 🚨🚨🚨');
  console.log('═'.repeat(60));
  console.log(`Symbol: ${symbol}`);
  console.log(`Current Price: $${currentPrice.toFixed(8)}`);
  console.log(`Price 5 mins ago: $${pastPrice.toFixed(8)}`);
  console.log(`Increase: ${increasePercent.toFixed(2)}% in 5 minutes`);
  console.log(`Time: ${new Date(timestamp).toLocaleTimeString()}`);
  console.log('═'.repeat(60));
  console.log('⚠️  Potential early movement detected!');

  // Additional notification methods can be added here
}

// WebSocket event handlers
function handleWebSocketOpen(data) {
  console.log('✅ WebSocket connected successfully');
}

function handleWebSocketResponse(data) {
  if (data.op === 'subscribe') {
    if (data.success) {
      console.log('✅ Successfully subscribed to:', data.ret_msg || data.args.join(', '));
    } else {
      console.log('❌ Subscription failed:', data.ret_msg);
    }
  }
}

function handleWebSocketError(error) {
  console.error('WebSocket error:', error.message);
}

function handleWebSocketClose() {
  console.log('WebSocket connection closed');
}

// Subscribe to ticker updates
async function subscribeToTickers(symbols) {
  if (!wsClient || symbols.length === 0) return;

  console.log('Subscribing to ticker updates for high-volume symbols...');

  const topics = symbols.map(symbol => `tickers.${symbol}`);

  try {
    wsClient.subscribeV5(topics, 'spot');
    console.log(`📡 Sent subscription request for ${symbols.length} high-volume symbols`);
  } catch (error) {
    console.error('Error using subscribeV5:', error.message);

    // Fallback to traditional subscribe method
    console.log('Trying fallback subscription method...');
    try {
      symbols.forEach(symbol => {
        wsClient.subscribe(`tickers.${symbol}`);
      });
    } catch (fallbackError) {
      console.error('Fallback subscription also failed:', fallbackError.message);
    }
  }
}

// Display current status
function displayStatus() {
  console.clear();
  console.log('\n' + '═'.repeat(70));
  console.log('🎯 HIGH VOLUME COINS MONITOR - ABNORMAL INCREASE ALERTS');
  console.log('═'.repeat(70));
  console.log(`⏰ ${new Date().toLocaleTimeString()} | ${monitoredSymbols.length} symbols`);
  console.log(`📊 Minimum volume: $${MINIMUM_VOLUME.toLocaleString()}`);
  console.log(`🔔 Alert threshold: ${ABNORMAL_INCREASE_THRESHOLD}% in 5 minutes`);
  console.log('═'.repeat(70));

  // Show top 10 symbols by volume
  const topByVolume = [...monitoredSymbols]
    .sort((a, b) => b.volume24h - a.volume24h)
    .slice(0, 10);

  if (topByVolume.length > 0) {
    console.log('📈 TOP 10 BY VOLUME:');
    topByVolume.forEach((coin, index) => {
      console.log(`${index + 1}. ${coin.symbol.padEnd(12, ' ')} - $${coin.volume24h.toLocaleString()} volume`);
    });
  }

  console.log(`\n📊 Monitoring ${priceHistory.size} symbols for abnormal increases`);
}

// Refresh symbol list periodically
async function refreshSymbolList() {
  console.log('\n🔄 Refreshing high-volume symbols list...');

  const newHighVolumeSymbols = await getHighVolumeSymbols(50);
  const newSymbols = newHighVolumeSymbols.map(p => p.symbol);

  // Check if we need to update subscriptions
  const currentSymbols = monitoredSymbols.map(p => p.symbol);
  const symbolsToAdd = newSymbols.filter(sym => !currentSymbols.includes(sym));

  if (symbolsToAdd.length > 0) {
    console.log('➕ Adding new high-volume symbols:', symbolsToAdd.join(', '));
    await subscribeToTickers(symbolsToAdd);
  }

  // Update monitored symbols
  monitoredSymbols = newHighVolumeSymbols;

  // Update initial data
  newHighVolumeSymbols.forEach(coin => {
    priceChanges24h.set(coin.symbol, coin.priceChange24h);
    currentPrices.set(coin.symbol, coin.lastPrice);
  });
}

// Main function
async function startMonitoring() {
  try {
    console.log('🚀 Starting High Volume Coins Monitor...\n');
    console.log(`📊 Minimum volume: $${MINIMUM_VOLUME.toLocaleString()}`);
    console.log(`🔔 Alert threshold: ${ABNORMAL_INCREASE_THRESHOLD}% in 5 minutes\n`);

    // Get initial high-volume symbols
    monitoredSymbols = await getHighVolumeSymbols(50);

    if (monitoredSymbols.length === 0) {
      throw new Error('No high-volume symbols found to monitor');
    }

    console.log('📊 High-volume symbols found:');
    monitoredSymbols.forEach((coin, index) => {
      console.log(`${index + 1}. ${coin.symbol}: $${coin.volume24h.toLocaleString()} volume`);
    });

    // Initialize WebSocket
    initializeWebSocket();

    // Give WebSocket time to connect
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Subscribe to tickers
    console.log('\nAttempting subscription...');
    await subscribeToTickers(monitoredSymbols.map(p => p.symbol));

    // Set up periodic display updates
    updateInterval = setInterval(displayStatus, 3000);

    // Refresh symbol list every 10 minutes
    setInterval(refreshSymbolList, 10 * 60 * 1000);

    console.log('\n✅ Monitoring started! Press Ctrl+C to stop.');
    console.log('🔔 Abnormal increase alerts will be shown here');

  } catch (error) {
    console.error('❌ Failed to start monitoring:', error.message);
    stopMonitoring();
  }
}

// Cleanup function
function stopMonitoring() {
  if (updateInterval) {
    clearInterval(updateInterval);
  }
  if (wsClient) {
    wsClient.closeAll();
  }
  console.log('\n🛑 Monitoring stopped');
}





// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down...');
  stopMonitoring();
  process.exit(0);
});

// Start the monitor
startMonitoring().catch(console.error);


