// Enhanced configuration
const DYNAMIC_THRESHOLDS = true;
const MIN_CONFIDENCE_SCORE = 60;
const PORTFOLIO_SIZE = 10000; // Your portfolio size
const RISK_PERCENT = 2;

// Modified alert trigger
function shouldTriggerAlert(symbol, currentPrice, currentVolume, timestamp) {
  if (!DYNAMIC_THRESHOLDS) {
    // Use fixed thresholds
    const priceIncrease = calculatePriceIncrease(symbol, currentPrice, timestamp, 3);
    const volumeSpike = checkVolumeSpike(symbol, currentVolume, timestamp);

    return priceIncrease >= 8 && volumeSpike;
  }

  // Use dynamic thresholds based on market conditions
  const thresholds = getDynamicThresholds();
  const priceIncrease = calculatePriceIncrease(symbol, currentPrice, timestamp, thresholds.timeWindow);
  const volumeSpike = checkVolumeSpike(symbol, currentVolume, timestamp);

  if (priceIncrease >= thresholds.priceThreshold && volumeSpike >= thresholds.volumeMultiplier) {
    const rsi = calculateRSI(getPriceHistory(symbol));
    const confidence = generateConfidenceScore(priceIncrease, volumeSpike, rsi);

    return confidence >= MIN_CONFIDENCE_SCORE;
  }

  return false;
}

// Enhanced alert with position sizing
function triggerEnhancedAlert(symbol, data) {
  const positionSize = calculatePositionSize(data.confidence, PORTFOLIO_SIZE, RISK_PERCENT);

  console.log('\n🎯 **EARLY ENTRY OPPORTUNITY** 🎯');
  console.log('═'.repeat(60));
  console.log(`Symbol: ${symbol}`);
  console.log(`Current Price: $${data.currentPrice.toFixed(6)}`);
  console.log(`Increase: +${data.increasePercent.toFixed(2)}% in ${data.timeWindow}min`);
  console.log(`Volume: ${data.volumeSpike.toFixed(1)}x average`);
  console.log(`Confidence: ${data.confidence}/100`);
  console.log(`Suggested Position: $${positionSize.toFixed(2)}`);
  console.log(`Stop-Loss: -${(100 - data.confidence) / 2}% from entry`);
  console.log('═'.repeat(60));
}

// Adjust thresholds based on market volatility
function getDynamicThresholds() {
  // Calculate market volatility index
  const volatility = calculateMarketVolatility();

  return {
    priceThreshold: 5 + (volatility * 3), // 5-8% based on volatility
    volumeMultiplier: 1.5 + (volatility * 0.5), // 1.5-2x based on volatility
    timeWindow: volatility > 0.7 ? 2 : 3 // 2-3 minutes based on volatility
  };
}

// Enhanced Telegram alerts with quick action buttons
function sendEnhancedTelegramAlert(symbol, data, confidenceScore) {
  const message = `
🚀 **Early Momentum Alert** 🚀

*${symbol}* showing early signs of breakout:
📈 Price: $${data.currentPrice.toFixed(4)}
📊 Increase: +${data.increasePercent.toFixed(2)}% in 3min
📈 Volume: ${data.volumeSpike.toFixed(1)}x average
🎯 Confidence: ${confidenceScore}/100

Quick Analysis:
RSI: ${data.rsi || 'N/A'}
Market Cap: ${data.marketCap ? `$${(data.marketCap / 1000000).toFixed(1)}M` : 'N/A'}

Suggested Action:
Consider small position with tight stop-loss
    `;

  // Send with inline buttons for quick actions
}

// Add backtesting capability to refine parameters
async function runBacktest(days = 30) {
  console.log(`Running backtest for ${days} days...`);

  // This would fetch historical data and test our strategy
  // Adjust parameters based on backtest results
}

function calculatePositionSize(confidenceScore, portfolioSize, riskPercent = 2) {
  const riskAmount = portfolioSize * (riskPercent / 100);
  const positionSize = riskAmount * (confidenceScore / 100);
  return positionSize;
}

// Check if Bitcoin is pumping (altcoin season indicator)
async function checkMarketContext() {
  try {
    const restClient = new RestClientV5();
    const response = await restClient.getTickers({
      category: 'spot',
      symbol: 'BTCUSDT'
    });

    if (response.retCode === 0) {
      const btcChange = parseFloat(response.result.list[0].price24hPcnt) * 100;
      return btcChange < 2; // Altcoins often pump when BTC is stable
    }
  } catch (error) {
    console.error('Error checking market context:', error);
  }
  return true;
}
function generateConfidenceScore(priceIncrease, volumeSpike, rsi, marketCap) {
  let score = 0;

  // Price momentum (0-40 points)
  score += Math.min(40, priceIncrease * 2);

  // Volume confirmation (0-30 points)
  if (volumeSpike > 2) score += 30;
  else if (volumeSpike > 1.5) score += 20;
  else if (volumeSpike > 1.2) score += 10;

  // RSI not overbought (0-20 points)
  if (rsi < 70) score += 20;
  else if (rsi < 80) score += 10;

  // Market cap weight (0-10 points)
  if (marketCap > 1000000000) score += 10; // Large cap
  else if (marketCap > 500000000) score += 5; // Mid cap

  return Math.min(100, score);
}
// Calculate RSI for additional confirmation
function calculateRSI(prices, period = 14) {
  if (prices.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= period; i++) {
    const difference = prices[i] - prices[i - 1];
    if (difference >= 0) {
      gains += difference;
    } else {
      losses -= difference;
    }
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}
// Check multiple timeframes for confirmation
function checkMultipleTimeframes(symbol, currentPrice, timestamp) {
  const timeframes = [1, 3, 5]; // minutes
  const increases = [];

  timeframes.forEach(minutes => {
    const timeAgo = timestamp - (minutes * 60 * 1000);
    const pastPrice = getHistoricalPrice(symbol, timeAgo);
    if (pastPrice) {
      const increase = ((currentPrice - pastPrice) / pastPrice) * 100;
      increases.push({ minutes, increase });
    }
  });

  return increases;
}
let volumeHistory = new Map();

function checkVolumeSpike(symbol, currentVolume, timestamp) {
  if (!volumeHistory.has(symbol)) {
    volumeHistory.set(symbol, []);
    return false;
  }

  const history = volumeHistory.get(symbol);
  const fiveMinAgo = timestamp - (5 * 60 * 1000);
  const recentVolume = history.filter(v => v.timestamp > fiveMinAgo);

  if (recentVolume.length === 0) return false;

  const avgVolume = recentVolume.reduce((sum, v) => sum + v.volume, 0) / recentVolume.length;
  const volumeSpike = currentVolume / avgVolume;

  return volumeSpike > 2; // 2x volume increase
}