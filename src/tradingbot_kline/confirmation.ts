import { unsubscribeFromKlines } from "./api-client";
import { TRADING_CONFIG } from "./config";
import { breakoutClose, buyVolWindow, firstAskSum, firstBidSum, lastAskSum, lastBidSum, lastTradePrice, resetWindow, sellVolWindow } from "./handler";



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

export let inConfirm = false;

let confirmTimer: ReturnType<typeof setTimeout> | null = null;





export function startConfirmation(symbol: string) {
  if (inConfirm) return;

  inConfirm = true;
  // unsubscribeFromKlines("all")
  resetWindow();

  console.log(`⏱️ Starting ${TRADING_CONFIG.CONFIRM_WINDOW_MS / 1000}s confirmation window...`);

  confirmTimer = setInterval(() => {
    finalizeDecision(symbol);
  }, 1000);

  setTimeout(() => {
    confirmTimer.close()
    inConfirm = false;
  }, TRADING_CONFIG.CONFIRM_WINDOW_MS);
}

function finalizeDecision(symbol: string) {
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
    lastTradePrice > breakoutClose * (1 + TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD * 0.5);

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
  console.log(`Symbol: ${symbol}  Interval: 5m`);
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