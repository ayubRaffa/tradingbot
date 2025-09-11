import { Kline } from "tradingbot_tickers/backtest/types";
import { subscribeToOrderBook, subscribeToPublicTrade, unsubscribeFromKlines, unsubscribeToOrderBook, unsubscribeToPublicTrade } from "./api-client";
import { TRADING_CONFIG } from "./config";
import { breakOutSymbol } from "./Handler";
import { klinesHistory } from "./kline-processor";
import { KlineData } from "./types";
import nodeMailer from "./alerts/mail";
import logger from "./logger";
import { sleep } from "./utiles";
import { PublicTradeV5 } from "bybit-api";


type OrderBook = {
  bids: [number, number][]; // [price, size(base)]
  asks: [number, number][];
};
/** Trading symbol to monitor (Bybit spot example) */
const SYMBOL = "SOLUSDT";

/** Bybit public spot WS (v5) */
const WS_URL = "wss://stream.bybit.com/v5/public/spot";

/* --- breakout detection params --- */

/** Lookback window to compute channel breakout (number of closed candles) */
const CHANNEL_LOOKBACK = 14;

/** Normalized volume multiplier (current / avg) threshold */
const VOL_MULTIPLIER = 3.0;

/** ADX period for trend strength check */
const ADX_PERIOD = 14;

/** Supertrend parameters (ATR period and multiplier) */
const ST_ATR_PERIOD = 12;
const ST_MULTIPLIER = 3;





//todo
/** minimum total quote depth (bid+ask) in the checked window to trust the imbalance */
const MIN_QUOTE_DEPTH = 100_000; // adjust by asset: $100k example



/* ==== runtime config ==== */


/** Flags / buffers used when a confirmation window is in flight */

// export let lastOrderBook: OrderBook = { bids: [], asks: [] };

export let OrderbookSnapshots = new Map<string, { bidQuote: number; askQuote: number }[]>();
export let confirmTradeBuffer: { side: "Buy" | "Sell"; sizeBase: number; price: number; ts: number }[] = [];
export let lastNMinuteTradeBuffer: { side: "Buy" | "Sell"; price: number; ts: number, size }[] = []


/** Buffer of public trades (we keep a short rolling buffer used during confirmation) */
let recentTrades: { side: "Buy" | "Sell"; sizeBase: number; price: number; ts: number }[] = [];

/** push trade into rolling buffer and drop old items beyond a certain ms window */
export function storeRecentTrade(side: "Buy" | "Sell", sizeBase: number, price: number, ts: number) {
  recentTrades.push({ side, sizeBase, price, ts });
  // keep only last 10s to be safe; other functions will filter shorter windows
  const cutoff = Date.now() - 10_000;
  while (recentTrades.length && recentTrades[0].ts < cutoff) recentTrades.shift();
}
/**
 * computeATR_Wilder:
 * - returns array of ATR values (same index as candles, undefined for first entries until enough data)
 * - uses Wilder smoothing: first ATR is simple average of first 'period' TRs, then ATR(i) = (ATR(i-1)*(period-1) + TR(i))/period
 */
function computeATR_Wilder(candlesArr: KlineData[], period = ST_ATR_PERIOD): (number | null)[] {
  if (candlesArr.length < 2) return [];
  const TR: number[] = [];
  for (let i = 1; i < candlesArr.length; i++) {
    const cur = candlesArr[i];
    const prev = candlesArr[i - 1];
    const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
    TR.push(tr);
  }
  const atrArr: (number | null)[] = new Array(candlesArr.length).fill(null); // keep alignment with candles
  if (TR.length < period) {
    // not enough TRs to compute first ATR
    return atrArr;
  }
  // first ATR = avg of first 'period' TRs, aligned to candles index = period (since TR started at index1)
  let atr = TR.slice(0, period).reduce((s, x) => s + x, 0) / period;
  atrArr[period] = atr;
  for (let i = period; i < TR.length; i++) {
    atr = (atr * (period - 1) + TR[i]) / period;
    atrArr[i + 1] = atr; // TR index i corresponds to candle index i+1
  }
  return atrArr;
}

/**
 * computeSupertrendState:
 * - classical Supertrend algorithm (returns "long" | "short" for latest candle)
 * - steps (iterative):
 *   - compute ATR (Wilder)
 *   - compute basicUpper = (high+low)/2 + multiplier * ATR
 *   - compute basicLower = (high+low)/2 - multiplier * ATR
 *   - finalUpper = if basicUpper < prevFinalUpper or prevClose > prevFinalUpper then basicUpper else prevFinalUpper
 *   - finalLower = if basicLower > prevFinalLower or prevClose < prevFinalLower then basicLower else prevFinalLower
 *   - Supertrend = finalUpper or finalLower depending on price crossing
 */
/**
 * Compute SuperTrend state for the latest candle
 */
// export function computeSuperTrendState(
//   candles: KlineData[],
//   atrPeriod: number,
//   multiplier: number
// ): "bullish" | "bearish" | "neutral" {
//   if (candles.length <= atrPeriod) {
//     return "neutral"; // not enough data
//   }

//   // --- Step 1: ATR calculation (Wilder's smoothing recommended) ---
//   const trValues: number[] = [];
//   for (let i = 1; i < candles.length; i++) {
//     const highLow = candles[i].high - candles[i].low;
//     const highClose = Math.abs(candles[i].high - candles[i - 1].close);
//     const lowClose = Math.abs(candles[i].low - candles[i - 1].close);
//     trValues.push(Math.max(highLow, highClose, lowClose));
//   }

//   // Wilder's smoothing for ATR
//   let atr = trValues.slice(0, atrPeriod).reduce((a, b) => a + b, 0) / atrPeriod;
//   for (let i = atrPeriod; i < trValues.length; i++) {
//     atr = (atr * (atrPeriod - 1) + trValues[i]) / atrPeriod;
//   }

//   // --- Step 2: Basic bands (current candle) ---
//   const lastCandle = candles[candles.length - 1];
//   const midPrice = (lastCandle.high + lastCandle.low) / 2;
//   const upperBand = midPrice + multiplier * atr;
//   const lowerBand = midPrice - multiplier * atr;

//   // --- Step 3: SuperTrend signal ---
//   if (lastCandle.close > upperBand) return "bullish";
//   if (lastCandle.close < lowerBand) return "bearish";
//   return "neutral";
// }
export function computeSuperTrendState(candlesArr: KlineData[], atrPeriod = ST_ATR_PERIOD, multiplier = ST_MULTIPLIER): "long" | "short" {
  const atrArr = computeATR_Wilder(candlesArr, atrPeriod);
  if (candlesArr.length < atrPeriod + 2) return "short"; // insufficient data, default "short" conservative

  let finalUpper: number | null = null;
  let finalLower: number | null = null;
  let supertrend: number | null = null;
  let trendIsLong = true;

  for (let i = 0; i < candlesArr.length; i++) {
    const c = candlesArr[i];
    const atr = atrArr[i];
    if (atr == null) {
      // not enough data yet; skip building
      continue;
    }
    const basicUpper = (c.high + c.low) / 2 + multiplier * atr;
    const basicLower = (c.high + c.low) / 2 - multiplier * atr;

    if (finalUpper == null) finalUpper = basicUpper;
    if (finalLower == null) finalLower = basicLower;

    // finalUpper logic
    if (basicUpper < finalUpper || candlesArr[i - 1] && candlesArr[i - 1].close > finalUpper) {
      finalUpper = basicUpper;
    }
    // finalLower logic
    if (basicLower > finalLower || candlesArr[i - 1] && candlesArr[i - 1].close < finalLower) {
      finalLower = basicLower;
    }

    // determine Supertrend: if previous supertrend was finalUpper and close <= finalUpper -> trend short, else long
    if (supertrend == null) {
      supertrend = finalUpper;
      trendIsLong = c.close > supertrend;
    } else {
      if (trendIsLong) {
        if (c.close < finalLower) {
          // flip to short
          trendIsLong = false;
          supertrend = finalUpper; // store last relevant
        } else {
          supertrend = finalLower; // stay long
        }
      } else {
        if (c.close > finalUpper) {
          // flip to long
          trendIsLong = true;
          supertrend = finalLower;
        } else {
          supertrend = finalUpper;
        }
      }
    }
  }

  return trendIsLong ? "long" : "short";
}
/**
 * safeAvg - compute average of numbers
 */
function safeAvg(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}


export let inConfirm = false;

let confirmTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * computeADX
 * - Returns ADX( period ) computed using standard Wilder smoothing
 * - Input: candles array with {high, low, close}, must be ordered oldest -> newest
 * - Implementation notes in comments below
 */
export function computeADX(candlesArr: KlineData[], period = ADX_PERIOD): number {
  const data = candlesArr.slice(); // copy
  if (data.length < period + 2) return 0; // not enough data

  // 1) compute True Range (TR), +DM, -DM arrays
  const TR: number[] = [];
  const plusDM: number[] = [];
  const minusDM: number[] = [];

  for (let i = 1; i < data.length; i++) {
    const cur = data[i];
    const prev = data[i - 1];
    const highDiff = cur.high - prev.high;
    const lowDiff = prev.low - cur.low;

    const tr = Math.max(cur.high - cur.low, Math.abs(cur.high - prev.close), Math.abs(cur.low - prev.close));
    TR.push(tr);

    plusDM.push(highDiff > lowDiff && highDiff > 0 ? highDiff : 0);
    minusDM.push(lowDiff > highDiff && lowDiff > 0 ? lowDiff : 0);
  }

  // 2) Wilder's smoothing (first ATR/first smoothed DM are simple sums of first 'period' TR/+DM/-DM)
  let atr = TR.slice(0, period).reduce((s, x) => s + x, 0);
  let smPlusDM = plusDM.slice(0, period).reduce((s, x) => s + x, 0);
  let smMinusDM = minusDM.slice(0, period).reduce((s, x) => s + x, 0);

  // compute DX list for later ADX calc
  const DXs: number[] = [];

  // we'll now walk from index = period to end of arrays
  for (let i = period; i < TR.length; i++) {
    // Wilder smoothing: new = prev - (prev/period) + current
    atr = atr - atr / period + TR[i];
    smPlusDM = smPlusDM - smPlusDM / period + plusDM[i];
    smMinusDM = smMinusDM - smMinusDM / period + minusDM[i];

    const plusDI = (smPlusDM / atr) * 100;
    const minusDI = (smMinusDM / atr) * 100;
    const diff = Math.abs(plusDI - minusDI);
    const sum = plusDI + minusDI;
    const dx = sum === 0 ? 0 : (diff / sum) * 100;
    DXs.push(dx);
  }

  if (DXs.length < period) {
    // Not enough DXs to compute ADX properly; return average if possible
    return safeAvg(DXs);
  }

  // ADX is Wilder-smoothed average of DXs. First ADX = avg of first 'period' DXs, then smoothed same way.
  let adx = DXs.slice(0, period).reduce((s, x) => s + x, 0) / period;
  // continue smoothing for remaining DXs
  for (let i = period; i < DXs.length; i++) {
    adx = (adx * (period - 1) + DXs[i]) / period;
  }
  return adx;
}
function sumDepthQuoteNumeric(levels: [number, number][], top: number): number {
  const take = levels.slice(0, top);
  return take.reduce((acc, [p, s]) => {
    if (!isFinite(p) || !isFinite(s)) return acc;
    return acc + p * s;
  }, 0);
}
/** compute imbalance around mid-price within ±pct range using top levels (returns {imb, bidQ, askQ}) */
export function computeOrderbookImbalance(ob: OrderBook, coinPrice: number, pct: number, top: number): { imb: number; bidQ: number; askQ: number } {
  // if (!ob.bids.length || !ob.asks.length) return { imb: 0.5, bidQ: 0, askQ: 0 };
  // const bestBid = ob.bids[0][0];
  // const bestAsk = ob.asks[0][0];
  // const mid = (bestBid + bestAsk) / 2;
  // const lower = mid * (1 - pct);
  // const upper = mid * (1 + pct);

  const bidsNear = ob.bids.filter(([price]) => price >= (coinPrice - (coinPrice * pct)));
  const asksNear = ob.asks.filter(([price]) => price <= (coinPrice + (coinPrice * pct)));

  const bidQ = sumDepthQuoteNumeric(bidsNear, top);
  const askQ = sumDepthQuoteNumeric(asksNear, top);
  const total = bidQ + askQ;
  const imb = total > 0 ? bidQ / total : 0.5;
  return { imb, bidQ, askQ };
}
/** compute normalized volume: current volume / average(prev N candles volumes) */
export function normalizedVolumeRatio(n = 20): number {
  // logger.error("breakOutSymbol.symbol is empty")
  const candles = klinesHistory.get(breakOutSymbol.symbol)

  if (candles.length < n + 1) return 0;
  const latest = candles[candles.length - 1].volume;
  const past = candles.slice(-n - 1, -1).map((c) => c.volume);
  const avg = past.reduce((s, v) => s + v, 0) / past.length;
  return avg > 0 ? latest / avg : 0;
}
/** channel high = highest 'high' among last N candles excluding current closed candle */
export function channelHigh(n = TRADING_CONFIG.CHANNEL_LOOKBACK): number {
  // logger.error("breakOutSymbol.symbol is empty")
  const candles = klinesHistory.get(breakOutSymbol.symbol)

  if (candles.length < n + 1) return -Infinity;
  const arr = candles.slice(-n - 1, -1);
  return Math.max(...arr.map((c) => c.high));
}


export function publicTradeConf(TradeBuffer: typeof lastNMinuteTradeBuffer) {

  let buyQuote = 0;
  let sellQuote = 0;
  let buyersNum: number = 0;//= TradeBuffer.filter(t => t.side === "Buy").length
  let sellersNum: number = 0;

  for (const t of TradeBuffer) {
    const q = t.size * t.price;
    if (t.side === "Buy") {
      buyersNum++
      buyQuote += q;
    }
    else {
      sellersNum++
      sellQuote += q;
    }
  }
  const totalQuote = buyQuote + sellQuote;
  const buyRatio = totalQuote > 0 ? buyQuote / totalQuote : 0;



  return { buyRatio, buyersNum, sellersNum }
  // await sleep(2000)


}




// function evaluateConfirmation(position = "first") {
//   try {
//     // compute trade-weighted buy ratio in the confirmTradeBuffer
//     let buyQuote = 0;
//     let sellQuote = 0;
//     for (const t of confirmTradeBuffer) {
//       const q = t.sizeBase * t.price;
//       if (t.side === "Buy") buyQuote += q;
//       else sellQuote += q;
//     }
//     const totalQuote = buyQuote + sellQuote;
//     const buyRatio = totalQuote > 0 ? buyQuote / totalQuote : 0;

//     // compute average of first/last OB snapshots (if exist) to reduce instant noise
//     let avgBidQ = 0;
//     let avgAskQ = 0;
//     if (confirmFirstOrderbookSnapshot && confirmLastOrderbookSnapshot) {
//       if (confirmLastOrderbookSnapshot && confirmLastOrderbookSnapshot) {
//         avgBidQ = (confirmFirstOrderbookSnapshot.bidQuote + confirmLastOrderbookSnapshot.bidQuote) / 2;
//         avgBidQ = (confirmLastOrderbookSnapshot.bidQuote + confirmLastOrderbookSnapshot.bidQuote) / 2;
//         avgAskQ = (confirmFirstOrderbookSnapshot.askQuote + confirmLastOrderbookSnapshot.askQuote) / 2;
//         avgAskQ = (confirmLastOrderbookSnapshot.askQuote + confirmLastOrderbookSnapshot.askQuote) / 2;
//       } else if (confirmLastOrderbookSnapshot) {
//         avgBidQ = confirmLastOrderbookSnapshot.bidQuote;
//         avgAskQ = confirmLastOrderbookSnapshot.askQuote;
//       } else if (confirmFirstOrderbookSnapshot) {
//       } else if (confirmLastOrderbookSnapshot) {
//         avgBidQ = confirmFirstOrderbookSnapshot.bidQuote;
//         avgBidQ = confirmLastOrderbookSnapshot.bidQuote;
//         avgAskQ = confirmFirstOrderbookSnapshot.askQuote;
//         avgAskQ = confirmLastOrderbookSnapshot.askQuote;
//       } else {
//         // no OB data: treat as untrusted
//         avgBidQ = 0;
//         avgAskQ = 0;
//       }

//       const totalDepth = avgBidQ + avgAskQ;
//       const imb = totalDepth > 0 ? avgBidQ / totalDepth : 0.5;

//       console.log("=== Confirmation summary ===");
//       console.log(`buyQuote=${buyQuote.toFixed(2)} sellQuote=${sellQuote.toFixed(2)} buyRatio=${(buyRatio * 100).toFixed(1)}%`);
//       console.log(`avgBidQ=${avgBidQ.toFixed(0)} avgAskQ=${avgAskQ.toFixed(0)} imb=${imb.toFixed(3)} totalDepth=${totalDepth.toFixed(0)}`);
//       console.log(`lastTradePrice=${lastTradePrice} breakoutClose=${breakOutSymbol.closePrice}`);

//       // Decision logic: require decent depth, imbalance > threshold and tape buyRatio >= threshold
//       const depthOK = totalDepth >= MIN_QUOTE_DEPTH;
//       const imbOK = imb >= IMBALANCE_THRESHOLD;
//       const tapeOK = buyRatio >= TAPE_BUY_RATIO;
//       // Additional: price follow-through: lastTradePrice > breakoutClose (even small) - optional
//       const priceFollow = lastTradePrice > breakOutSymbol.closePrice * 1.0002; // moved slightly above breakout (0.02%)

//       let report: string = ''

//       if (depthOK && imbOK && tapeOK && priceFollow) {
//         report = ">>> Confirmed: entering MARKET LONG (mock)."
//         console.log(report);
//         //todo executeMockMarketOrder("Buy", 1); // NOTE: size=1 base unit as example; replace with position sizing
//       } else {
//         let r = ' '
//         if (!depthOK) r += ' - reason: insufficient depth';
//         if (!imbOK) r += ' - reason: imbalance not strong enough';
//         if (!tapeOK) r += ' - reason: trade flow not biased to buys';
//         if (!priceFollow) r += " - reason: no immediate price follow-through";
//         report = `>>> Confirmation failed. No trade.
//         `
//         logger.info(report)
//       }
//       nodeMailer().then(mail => mail.sendBreakOutAlert(breakOutSymbol.symbol, `${position} : ${report}`))
//     }
//   } catch (err) {
//     console.error("Error during confirmation evaluation:", err);
//   } finally {
//     // reset confirmation state
//     confirming = false;
//     confirmFirstOrderbookSnapshot = null;
//     confirmLastOrderbookSnapshot = null;
//     confirmLastOrderbookSnapshot = null;
//     confirmTradeBuffer = [];


//     //unsubscribe to orderbook and publicTrade for this symbol
//     unsubscribeToOrderBook(breakOutSymbol.symbol)
//     unsubscribeToPublicTrade(breakOutSymbol.symbol)

//     breakOutSymbol.symbol = ''
//     breakOutSymbol.timestamp = 0
//     breakOutSymbol.closePrice = 0
//     //todo    displayInterval.close()

//   }
// }

// function finalizeDecision(symbol: string) {
//   const total = buyVolWindow + sellVolWindow;
//   const buyRatio = total > 0 ? buyVolWindow / total : 0;

//   // orderbook deltas: negative Δasks => asks thinned (good for bulls), positive => asks stacked (bad)
//   const deltaAsks = lastAskSum - firstAskSum;
//   const deltaBids = lastBidSum - firstBidSum;
//   const obImbalance =
//     lastBidSum + lastAskSum > 0 ? lastBidSum / (lastBidSum + lastAskSum) : 0;

//   // priceFollowThrough:
//   // - We declare follow-through "true" if the last trade price moved above breakoutClose by a
//   //   small fraction (here we use 50% of the PCT_BREAKOUT threshold) during the confirmation window.
//   // - Purpose: ensure that even if tape & OB look ok, price actually reacted upward.

//   const priceFollowThrough =
//     lastTradePrice > breakoutClose * (1 + TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD * 0.5);

//   const verdicts: string[] = [];

//   // Verdict rules (expressed plainly):
//   // - Continuation likely if:
//   //    * buys dominate the tape (buyRatio > BUY_RATIO_STRONG)
//   //    * asks decreased (deltaAsks < 0) => sell-side liquidity thinning
//   //    * orderbook imbalance is bullish (more bids than asks)
//   //    * AND price showed follow-through
//   // - Collapse/stall risk if:
//   //    * buys very weak (buyRatio < BUY_RATIO_WEAK) OR asks stacked (deltaAsks > 0)
//   // - Otherwise Neutral / wait
//   if (buyRatio > BUY_RATIO_STRONG && deltaAsks < 0 && obImbalance > IMBALANCE_BULLISH && priceFollowThrough) {
//     verdicts.push("✅ Continuation likely");
//   } else if (buyRatio < BUY_RATIO_WEAK || deltaAsks > 0) {
//     verdicts.push("❌ Collapse/stall risk");
//   } else {
//     verdicts.push("🟡 Neutral / wait");
//   }

//   // Print a verbose, explicit summary so the trader (you) understands the raw metrics behind the verdict.
//   console.log("\n========== CONFIRMATION SUMMARY ==========");
//   console.log(`Symbol: ${symbol}  Interval: 5m`);
//   console.log(`Breakout close: ${breakoutClose}`);
//   console.log(`Last trade price: ${lastTradePrice}`);
//   console.log(`Trade flow window: buy=${buyVolWindow.toFixed(6)} sell=${sellVolWindow.toFixed(6)} total=${total.toFixed(6)}`);
//   console.log(`Buy ratio: ${(buyRatio * 100).toFixed(1)}%  (higher => buyers dominating)`);
//   console.log(`Orderbook: firstAsks=${firstAskSum.toFixed(3)} lastAsks=${lastAskSum.toFixed(3)} Δasks=${deltaAsks.toFixed(3)} (neg=thinning)`);
//   console.log(`           firstBids=${firstBidSum.toFixed(3)} lastBids=${lastBidSum.toFixed(3)} Δbids=${deltaBids.toFixed(3)} (pos=stacking)`);
//   console.log(`Imbalance (bids/(bids+asks)): ${(obImbalance * 100).toFixed(1)}%  (higher => more bid-side liquidity)`);
//   console.log(`Price follow-through: ${priceFollowThrough ? "yes (price moved higher)" : "no (price didn't follow)"} `);
//   console.log(`Verdict: ${verdicts.join(" | ")}`);
//   console.log("==========================================\n");

//   // Reset window state (safety)
//   resetWindow();
// }