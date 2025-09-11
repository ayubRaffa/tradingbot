// bybit-breakout-confirmation-annotated.ts
// Run with: bun bybit-breakout-confirmation-annotated.ts  (or ts-node / node + ts-node)

/**
 * This script:
 * 1. Subscribes to Bybit WebSocket topics: kline, publicTrade, orderbook.
 * 2. Detects a breakout when a candle closes with a price+volume spike.
 * 3. Starts a short confirmation window (e.g., 10s) after the breakout candle closes.
 * 4. During the window it:
 *    - aggregates executed trades (publicTrade) to measure aggressive buy/sell pressure,
 *    - samples orderbook snapshots (orderbook.50) to see if asks are thinning or stacking,
 *    - checks price follow-through,
 * 5. At window end it issues a clear, printed verdict: Continuation likely / Collapse risk / Neutral.
 *
 * The comments below explain WHY each part exists and WHAT it achieves.
 */

import WebSocket from "ws";

// ===================== CONFIG =====================
// Tweak these values to tune sensitivity for different symbols/timeframes.
const SYMBOL = "BTCUSDT";
const CATEGORY: "spot" | "linear" = "spot"; // "spot" uses the spot stream, "linear" would use linear futures stream

// Bybit v5 public WS endpoints (choose spot vs linear)
const WS_URL =
  CATEGORY === "spot"
    ? "wss://stream.bybit.com/v5/public/spot"
    : "wss://stream.bybit.com/v5/public/linear";

// Kline interval used as breakout trigger timeframe. Use "1","3","5","15","30","60","240","D","W","M"
const INTERVAL = "1";

// How much above previous high qualifies as a breakout price-wise.
// Example: 0.0015 = 0.15% above previous high.
// Purpose: avoid tiny noise being labeled as a breakout.
const PCT_BREAKOUT = 0.0015;

// Volume spike detection: require the closed candle's volume to exceed this multiplier of recent MA
// Purpose: ensure the breakout candle has real volume behind it, not a thin candle.
const VOL_MA_LEN = 10; // how many past candles used to compute the moving average of volume
const VOL_BOOST = 1.8; // closed candle volume must be > VOL_BOOST * MA(volume, VOL_MA_LEN)

// Confirmation window length (after breakout candle closing) during which we watch tape & orderbook.
const CONFIRM_WINDOW_MS = 10_000; // 10 seconds by default — adjust shorter/longer to taste

// Thresholds for trade-flow and orderbook decisions
const BUY_RATIO_STRONG = 0.65;  // >65% buy volume in window -> buyers dominate
const BUY_RATIO_WEAK = 0.35;    // <35% buy volume in window -> sellers dominate
const IMBALANCE_BULLISH = 0.55; // bids/(bids+asks) > 55% considered bullish orderbook

// ===================== STATE & TYPES =====================
// Simple types to keep code readable.
type OrderBookEntry = [string, string]; // [price, size]
type TradeMsg = { T: number; v: string; p: string; S: "Buy" | "Sell"; L?: string; i?: string };

// WebSocket instance
const ws = new WebSocket(WS_URL);

// Candle tracking: we keep lastClosedCandle and prevClosedCandle so we can compare close vs previous high
let lastClosedCandle: any = null;
let prevClosedCandle: any = null;

// Recent closed candle volumes for volume MA calculation
const recentVolumes: number[] = [];

// Running accumulators that are active only during the confirmation window.
// They measure executed trade volume where the aggressor was a buyer or a seller.
let buyVolWindow = 0;
let sellVolWindow = 0;

// Orderbook-snapshot tracking to compute trend (first snapshot at window start, last snapshot at window end)
let firstAskSum = 0;
let firstBidSum = 0;
let lastAskSum = 0;
let lastBidSum = 0;
let haveFirstOB = false; // marks whether we captured the window's initial orderbook snapshot

// Latest executed trade price — used to check price follow-through relative to breakout close
let lastTradePrice = 0;

// Breakout context: set when a breakout is detected and used in decision-making
let inConfirm = false;
let confirmTimer: ReturnType<typeof setTimeout> | null = null;
let breakoutClose = 0;

// ===================== UTILITIES =====================

/**
 * sumDepth:
 * - Input: an array of orderbook levels like [["43210.5","0.95"], ...]
 * - Output: total size (number) summed across levels.
 * - Purpose: quick numeric measure of visible liquidity on a side (top N).
 */
function sumDepth(levels: OrderBookEntry[]) {
  return levels.reduce((acc, [, size]) => acc + Number(size), 0);
}

/**
 * sma (simple moving average):
 * - Purpose: to compute baseline volume so we can detect volume spikes vs recent history.
 */
function sma(arr: number[]) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

// ===================== SUBSCRIPTION HELPERS =====================

/**
 * subscribe:
 * - Sends a subscription message to Bybit WS for three topics:
 *    1) kline.<INTERVAL>.<SYMBOL>   -> to detect closed candles and breakout triggers
 *    2) publicTrade.<SYMBOL>        -> to capture executed trades (tape) for buy/sell aggression
 *    3) orderbook.50.<SYMBOL>       -> to sample top 50 levels of bids/asks for liquidity context
 *
 * - Purpose: these three streams together let us detect a breakout (kline) and immediately validate it
 *   using executed trade activity (publicTrade) and the visible liquidity context (orderbook).
 */
function subscribe() {
  const args = [
    `kline.${INTERVAL}.${SYMBOL}`,
    `publicTrade.${SYMBOL}`,
    `orderbook.50.${SYMBOL}`,
  ];
  ws.send(JSON.stringify({ op: "subscribe", args }));
  console.log("✅ Subscribed to:", args.join(", "));
}

/**
 * resetWindow:
 * - Clears the accumulators and flags used during a confirmation window.
 * - Purpose: prepare clean state when starting each new confirmation period.
 */
function resetWindow() {
  buyVolWindow = 0;
  sellVolWindow = 0;
  haveFirstOB = false;
  firstAskSum = 0;
  firstBidSum = 0;
  lastAskSum = 0;
  lastBidSum = 0;
}

/**
 * startConfirmation:
 * - Called right after detecting a breakout candle close.
 * - Purpose: start collecting tape & orderbook data for CONFIRM_WINDOW_MS milliseconds and then call
 *   finalizeDecision to evaluate whether the breakout is likely to continue.
 *
 * - Guard: if a confirmation window is already running, we don't start another (prevents overlap).
 */
function startConfirmation() {
  if (inConfirm) return;
  inConfirm = true;
  resetWindow();

  console.log(`⏱️ Starting ${CONFIRM_WINDOW_MS / 1000}s confirmation window...`);

  confirmTimer = setTimeout(() => {
    finalizeDecision();
    inConfirm = false;
  }, CONFIRM_WINDOW_MS);
}

/**
 * finalizeDecision:
 * - This is the heart of the decision engine. It:
 *    1) computes trade-flow metrics (buyRatio),
 *    2) computes orderbook deltas (Δasks, Δbids) and imbalance,
 *    3) checks price follow-through,
 *    4) applies the verdict rules and prints a detailed summary.
 *
 * - Purpose: distill tape + orderbook + price reaction into a human-readable verdict.
 */
function finalizeDecision() {
  const total = buyVolWindow + sellVolWindow;
  const buyRatio = total > 0 ? buyVolWindow / total : 0;

  // orderbook deltas: negative Δasks => asks thinned (good for bulls), positive => asks stacked (bad)
  const deltaAsks = lastAskSum - firstAskSum;
  const deltaBids = lastBidSum - firstBidSum;
  const obImbalance =
    lastBidSum + lastAskSum > 0 ? lastBidSum / (lastBidSum + lastAskSum) : 0;

  // priceFollowThrough:
  // - We declare follow-through "true" if the last trade price moved above breakoutClose by a
  //   small fraction (here we use 50% of the PCT_BREAKOUT threshold) during the confirmation window.
  // - Purpose: ensure that even if tape & OB look ok, price actually reacted upward.
  const priceFollowThrough =
    lastTradePrice > breakoutClose * (1 + PCT_BREAKOUT * 0.5);

  const verdicts: string[] = [];

  // Verdict rules (expressed plainly):
  // - Continuation likely if:
  //    * buys dominate the tape (buyRatio > BUY_RATIO_STRONG)
  //    * asks decreased (deltaAsks < 0) => sell-side liquidity thinning
  //    * orderbook imbalance is bullish (more bids than asks)
  //    * AND price showed follow-through
  // - Collapse/stall risk if:
  //    * buys very weak (buyRatio < BUY_RATIO_WEAK) OR asks stacked (deltaAsks > 0)
  // - Otherwise Neutral / wait
  if (buyRatio > BUY_RATIO_STRONG && deltaAsks < 0 && obImbalance > IMBALANCE_BULLISH && priceFollowThrough) {
    verdicts.push("✅ Continuation likely");
  } else if (buyRatio < BUY_RATIO_WEAK || deltaAsks > 0) {
    verdicts.push("❌ Collapse/stall risk");
  } else {
    verdicts.push("🟡 Neutral / wait");
  }

  // Print a verbose, explicit summary so the trader (you) understands the raw metrics behind the verdict.
  console.log("\n========== CONFIRMATION SUMMARY ==========");
  console.log(`Symbol: ${SYMBOL}  Interval: ${INTERVAL}m`);
  console.log(`Breakout close: ${breakoutClose}`);
  console.log(`Last trade price: ${lastTradePrice}`);
  console.log(`Trade flow window: buy=${buyVolWindow.toFixed(6)} sell=${sellVolWindow.toFixed(6)} total=${total.toFixed(6)}`);
  console.log(`Buy ratio: ${(buyRatio * 100).toFixed(1)}%  (higher => buyers dominating)`);
  console.log(`Orderbook: firstAsks=${firstAskSum.toFixed(3)} lastAsks=${lastAskSum.toFixed(3)} Δasks=${deltaAsks.toFixed(3)} (neg=thinning)`);
  console.log(`           firstBids=${firstBidSum.toFixed(3)} lastBids=${lastBidSum.toFixed(3)} Δbids=${deltaBids.toFixed(3)} (pos=stacking)`);
  console.log(`Imbalance (bids/(bids+asks)): ${(obImbalance * 100).toFixed(1)}%  (higher => more bid-side liquidity)`);
  console.log(`Price follow-through: ${priceFollowThrough ? "yes (price moved higher)" : "no (price didn't follow)"} `);
  console.log(`Verdict: ${verdicts.join(" | ")}`);
  console.log("==========================================\n");

  // Reset window state (safety)
  resetWindow();
}

// ===================== WEBSOCKET HANDLERS =====================

ws.on("open", () => {
  // When connection opens, subscribe to required topics.
  console.log("🔌 Connected to Bybit WebSocket:", WS_URL);
  subscribe();
});

/**
 * Message handler:
 * - We expect three types of messages (kline, publicTrade, orderbook).
 * - Each block below parses the incoming message and updates state/accumulators accordingly.
 *
 * Important behavior:
 * - We only declare a candle "closed" when the kline message has confirm=true (Bybit uses this field).
 * - Only when a breakout is detected on a closed candle do we start a confirmation window.
 * - During the confirmation window we aggregate public trades and snapshot orderbook snapshots.
 */
ws.on("message", (raw) => {
  const msg = JSON.parse(raw.toString());

  // ----------------- KLINE handling (trigger) -----------------
  // Purpose: watch for a closed candle (“confirm=true”), compute volume MA, and detect breakout.
  if (msg.topic && msg.topic.startsWith("kline")) {
    // Kline payload sometimes is an array; normalize to array for convenience.
    const arr = Array.isArray(msg.data) ? msg.data : [msg.data];
    for (const k of arr) {
      // Bybit v5 kline objects usually include a `confirm` boolean flag that becomes true when the candle closes.
      const confirm = k.confirm === true || k.confirm === "true";
      if (confirm) {
        // Shift previous candle references so we can compare close vs previous high
        prevClosedCandle = lastClosedCandle;
        lastClosedCandle = k;

        // Maintain a rolling list of recent volumes for MA calculation
        const vol = Number(k.volume ?? k.v ?? 0);
        recentVolumes.push(vol);
        if (recentVolumes.length > VOL_MA_LEN) recentVolumes.shift();

        // Breakout detection needs a previous closed candle to compare its high
        if (prevClosedCandle) {
          const prevHigh = Number(prevClosedCandle.high ?? prevClosedCandle.h);
          const close = Number(k.close ?? k.c);

          // Compute volume MA excluding this just-closed candle (use older history)
          const volMA = sma(recentVolumes.slice(0, -1)); // the MA baseline
          const volOK = volMA > 0 ? vol > volMA * VOL_BOOST : true; // if no history, allow

          // priceOK: close must be X% above prevHigh (PCT_BREAKOUT)
          const priceOK = close > prevHigh * (1 + PCT_BREAKOUT);

          // If both price and (optionally) volume conditions hold, we signal a breakout.
          if (priceOK && volOK) {
            console.log(
              `🚀 Breakout detected @ close=${close} (prevHigh=${prevHigh}, vol=${vol.toFixed(
                2
              )} > MA≈${volMA.toFixed(2)})`
            );
            breakoutClose = close; // record the breakout close price for later follow-through checks
            startConfirmation(); // start the short confirmation window (collect tape + OB)
          } else {
            // For debugging: uncomment to see why breakouts were rejected
            // console.log(`No breakout: priceOK=${priceOK}, volOK=${volOK}`);
          }
        }
      }
    }
  }

  // ----------------- PUBLIC TRADES handling (tape / executed trades) -----------------
  // Purpose: measure real money hitting the market. This is the most trustworthy indicator of aggression.
  // - "S": "Buy" => aggressive buyer (market buy consumed asks)
  // - "S": "Sell" => aggressive seller (market sell consumed bids)
  if (msg.topic && msg.topic.startsWith("publicTrade")) {
    const trades: TradeMsg[] = msg.data || [];
    for (const t of trades) {
      // Update lastTradePrice so we can check price follow-through later
      lastTradePrice = Number(t.p);

      // Only aggregate tape during the confirmation window (we don't need all-time accumulation)
      if (inConfirm) {
        const size = Number(t.v);
        if (t.S === "Buy") buyVolWindow += size; // buyer aggression: market buys (demand)
        else sellVolWindow += size;              // seller aggression: market sells (supply)
      }
    }
  }

  // ----------------- ORDERBOOK handling (context / liquidity) -----------------
  // Purpose: detect whether sell-side liquidity (asks) is thinning or stacking after the breakout,
  // and whether bids are stacking as support. The orderbook gives context that trades alone cannot.
  if (msg.topic && msg.topic.startsWith("orderbook")) {
    const d = msg.data;
    if (!d || !d.a || !d.b) return; // be defensive: require both sides to be present

    // Sum sizes for top N levels (e.g., top 50) to get a compact liquidity metric.
    const aSum = sumDepth(d.a as OrderBookEntry[]); // total visible asks
    const bSum = sumDepth(d.b as OrderBookEntry[]); // total visible bids

    // During the confirmation window we take the first snapshot (to compute delta) and keep updating the last snapshot
    if (inConfirm) {
      if (!haveFirstOB) {
        // capture the starting liquidity snapshot for the window
        firstAskSum = aSum;
        firstBidSum = bSum;
        haveFirstOB = true;
      }
      // continually update the last snapshot so finalizeDecision can compute deltas
      lastAskSum = aSum;
      lastBidSum = bSum;
    }
  }
});

// Error/close handlers to help with debugging / reconnecting in production
ws.on("error", (e) => console.error("WS error:", e));
ws.on("close", () => console.log("WS closed"));

// ===================== USAGE / EXAMPLES (in comments) =====================
/**
 * Example console outputs you might see:
 *
 * Case A - Continuation likely
 * -----------------------------------------
 * 🚀 Breakout detected @ close=43250.2 (prevHigh=43180.0, vol=183.5 > MA≈95.4)
 * ⏱️ Starting 10s confirmation window...
 *
 * ========== CONFIRMATION SUMMARY ==========
 * Symbol: BTCUSDT  Interval: 1m
 * Breakout close: 43250.2
 * Last trade price: 43310.5
 * Trade flow window: buy=12.483500 sell=4.102300 total=16.585800
 * Buy ratio: 75.3%  (higher => buyers dominating)
 * Orderbook: firstAsks=98.124 lastAsks=82.441 Δasks=-15.683 (neg=thinning)
 *            firstBids=76.551 lastBids=91.773 Δbids=15.222 (pos=stacking)
 * Imbalance (bids/(bids+asks)): 52.7%  (higher => more bid-side liquidity)
 * Price follow-through: yes (price moved higher)
 * Verdict: ✅ Continuation likely
 *
 * Interpretation: Buyers kept executing aggressively, asks decreased (sell walls thinned),
 * bids grew a bit, and price moved higher again. All signs favor continuation.
 *
 *
 * Case B - Collapse/stall risk
 * -----------------------------------------
 * 🚀 Breakout detected @ close=43250.2 (...)
 * ⏱️ Starting 10s confirmation window...
 *
 * ... (10s later)
 *
 * Buy ratio: 28.4%
 * Δasks=+22.310 (asks stacked)
 * Imbalance: 43.1%
 * Price follow-through: no
 * Verdict: ❌ Collapse/stall risk
 *
 * Interpretation: Although a breakout candle was seen, buyers faded and sellers stacked liquidity,
 * price failed to push higher. Expect a pullback or chop — be cautious.
 */

/**
 * TIPS:
 * - Tune PCT_BREAKOUT and VOL_BOOST per symbol (small-cap tokens need different thresholds than BTC).
 * - Extend CONFIRM_WINDOW_MS if you want a longer confirmation (e.g., 30s or whole next candle).
 * - Add filters: ignore tiny trades (dust) or aggregate only trades above a minimum size.
 * - For production: add reconnect logic, logging to DB, and remove excessive console prints.
 */
