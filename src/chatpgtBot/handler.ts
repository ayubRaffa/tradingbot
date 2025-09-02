/**
 * Breakout Confirmation Bot
 * -------------------------
 * Uses Bybit REST + WebSocket API to:
 *  1. Warm-up with last 20 klines to compute avg volume baseline
 *  2. Monitor real-time 5m candles for breakout detection
 *  3. Confirm breakout continuation/failure in a 30s window
 *
 * Market: Spot
 * Symbol: BTCUSDT
 */

import { RestClientV5, WebsocketClient } from "bybit-api";

// ================= CONFIG =================
const CONFIG = {
  market: "spot" as const,
  symbol: "BTCUSDT",
  interval: "5",            // 5-minute candle
  confirmWindowMs: 30_000,  // 30s confirmation window
  volMaLen: 20,             // moving average length
  volSpikeRatio: 1.5,       // 50% higher volume than avg = breakout
  bpsWindow: 10,            // order book depth: ±0.1%
  minAskThinningPct: -15,   // ask liquidity down 15%+ = bullish sign
  minBidBuildPct: 10,       // bid liquidity up 10%+ = bullish sign
  minBuyerAggressorShare: 60, // 60%+ trades are buyer-initiated = bullish
  verbose: true
};

// ================ STATE ===================
let avgVolume = 0;             // running average of candle volumes
let breakoutInProgress = false;
let confirmTimer: NodeJS.Timeout | null = null;

// ============== INIT CLIENTS ==============
const rest = new RestClientV5();
const ws = new WebsocketClient();

// =========== HELPER FUNCTIONS =============
function log(...args: any[]) {
  if (CONFIG.verbose) console.log(...args);
}

/**
 * Compute simple average from an array of numbers
 */
function mean(arr: number[]) {
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

// ============ WARM-UP STEP ================
async function warmupBaseline() {
  log("Fetching last 20 klines for volume baseline...");

  const resp = await rest.getKline({
    category: CONFIG.market,
    symbol: CONFIG.symbol,
    interval: CONFIG.interval as "1",
    limit: CONFIG.volMaLen,
  });

  const klines = resp.result.list; // array of [ts, open, high, low, close, volume, turnover]

  const vols = klines.map((c: any) => parseFloat(c[5])); // index 5 = volume
  avgVolume = mean(vols);

  log(`Baseline avg volume (last ${CONFIG.volMaLen} candles): ${avgVolume.toFixed(2)}`);
}

// ========== BREAKOUT HANDLER ==============
function handleCandle(candle: any) {
  const {timestamp, open, high, low, close, volume, confirm}= candle;

  // const isClosed = Date.now() > timestamp + 5 * 60 * 1000; // check if candle closed
  const isClosed = confirm

  if (!isClosed) return;

  // breakout condition = current vol > avg * ratio
  if (volume > avgVolume * CONFIG.volSpikeRatio) {
    const isBullish = close > open;
    log(`🚀 Breakout detected | Bullish=${isBullish} | Vol=${volume} vs Avg=${avgVolume}`);

    breakoutInProgress = true;

    // Start confirmation window
    confirmTimer = setTimeout(() => {
      finalizeBreakout(isBullish);
    }, CONFIG.confirmWindowMs);
  }

  // update average (EMA style for efficiency)
  avgVolume = (volume + avgVolume * (CONFIG.volMaLen - 1)) / CONFIG.volMaLen;
}

// =========== ORDER BOOK & TRADES ==========
let askLiquidityStart = 0;
let bidLiquidityStart = 0;
let buyerAggressorCount = 0;
let sellerAggressorCount = 0;

function handleOrderBook(snapshot: any) {
  if (!breakoutInProgress) return;

  const mid = (Number(snapshot.b[0][0]) + Number(snapshot.a[0][0])) / 2;

  // sum bids/asks within bpsWindow
  const bids = snapshot.b.filter((b: any) => (mid - Number(b[0])) / mid * 10000 < CONFIG.bpsWindow);
  const asks = snapshot.a.filter((a: any) => (Number(a[0]) - mid) / mid * 10000 < CONFIG.bpsWindow);

  const bidLiquidity = bids.reduce((s: number, b: any) => s + Number(b[1]), 0);
  const askLiquidity = asks.reduce((s: number, a: any) => s + Number(a[1]), 0);

  if (!askLiquidityStart) askLiquidityStart = askLiquidity;
  if (!bidLiquidityStart) bidLiquidityStart = bidLiquidity;

  log(`📊 OB Update | Bids=${bidLiquidity} Asks=${askLiquidity}`);
}

function handleTrades(trades: any[]) {
  if (!breakoutInProgress) return;

  for (const t of trades) {
    if (t.S === "Buy") buyerAggressorCount++;
    else sellerAggressorCount++;
  }
}

// ============ FINAL DECISION ==============
function finalizeBreakout(isBullish: boolean) {
  breakoutInProgress = false;

  const askChange = ((askLiquidityStart ? (askLiquidityStart - askLiquidityStart) : 0) / askLiquidityStart) * 100;
  const bidChange = ((bidLiquidityStart ? (bidLiquidityStart - bidLiquidityStart) : 0) / bidLiquidityStart) * 100;
  const totalAgg = buyerAggressorCount + sellerAggressorCount;
  const buyerShare = totalAgg > 0 ? (buyerAggressorCount / totalAgg) * 100 : 0;

  log("✅ Breakout confirmation window ended:");
  log(`   Ask Change: ${askChange.toFixed(2)}% (threshold=${CONFIG.minAskThinningPct}%)`);
  log(`   Bid Change: ${bidChange.toFixed(2)}% (threshold=${CONFIG.minBidBuildPct}%)`);
  log(`   Buyer Share: ${buyerShare.toFixed(1)}% (threshold=${CONFIG.minBuyerAggressorShare}%)`);

  if (isBullish &&
    askChange <= CONFIG.minAskThinningPct &&
    bidChange >= CONFIG.minBidBuildPct &&
    buyerShare >= CONFIG.minBuyerAggressorShare) {
    log("🔥 Bullish breakout CONFIRMED!");
  } else {
    log("❌ Breakout FAILED or Weak.");
  }

  // reset counters
  askLiquidityStart = 0;
  bidLiquidityStart = 0;
  buyerAggressorCount = 0;
  sellerAggressorCount = 0;
  confirmTimer = null;
}

// =============== MAIN =====================
(async () => {
  await warmupBaseline();

  // subscribe to klines
  ws.subscribeV5(`kline.${CONFIG.interval}.${CONFIG.symbol}`, CONFIG.market);
  // orderbook
  ws.subscribeV5(`orderbook.50.${CONFIG.symbol}`, CONFIG.market);
  // public trades
  ws.subscribeV5(`publicTrade.${CONFIG.symbol}`, CONFIG.market);

  ws.on("update", (msg) => {
    if (msg.topic?.startsWith("kline")) handleCandle(msg.data[0]);
    if (msg.topic?.startsWith("orderbook")) handleOrderBook(msg.data);
    if (msg.topic?.startsWith("publicTrade")) handleTrades(msg.data);
  });

  ws.on("open", () => log("✅ WebSocket connected"));
  ws.on("close", () => log("❌ WebSocket disconnected"));
  ws.on("error", (err) => console.error("WebSocket error:", err));
})();
