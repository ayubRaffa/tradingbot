import { Kline } from "tradingbot_tickers/backtest/types";
import { subscribeToOrderBook, subscribeToPublicTrade, unsubscribeFromKlines, unsubscribeToOrderBook, unsubscribeToPublicTrade } from "./api-client";
import { TRADING_CONFIG } from "./config";
import { breakOutSymbol } from "./Handler";
import { klinesHistory } from "./kline-processor";
import { KlineData, OrderBook, TradeBuffer } from "./types";
import nodeMailer from "./alerts/mail";
import logger from "./logger";
import { sleep } from "./utiles";
import { PublicTradeV5 } from "bybit-api";




/** ADX period for trend strength check */
const ADX_PERIOD = 14;

/** Supertrend parameters (ATR period and multiplier) */
const ST_ATR_PERIOD = 14;
const ST_MULTIPLIER = 3;





//todo
/** minimum total quote depth (bid+ask) in the checked window to trust the imbalance */
const MIN_QUOTE_DEPTH = 100_000; // adjust by asset: $100k example



/* ==== runtime config ==== */


/** Flags / buffers used when a confirmation window is in flight */

// export let lastOrderBook: OrderBook = { bids: [], asks: [] };

export let OrderbookSnapshots = new Map<string, { bidQuote: number; askQuote: number }[]>();
export let confirmTradeBuffer: { side: "Buy" | "Sell"; sizeBase: number; price: number; ts: number }[] = [];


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
export function computeATR_Wilder(candlesArr: KlineData[], period = ST_ATR_PERIOD): (number | null)[] {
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
export function computeSuperTrendState(candlesArr: KlineData[], atrPeriod = ST_ATR_PERIOD, multiplier = ST_MULTIPLIER) {
  const atrArr = computeATR_Wilder(candlesArr, atrPeriod);
  const atr = atrArr[atrArr.length - 1]
  if (candlesArr.length < atrPeriod + 2) return { trend: "short", atr }; // insufficient data, default "short" conservative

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

  return { trend: trendIsLong ? "long" : "short", atr: atrArr[atrArr.length - 1] }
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
export function computeOrderbookImbalance(ob: OrderBook, coinPrice: number, pct: number, top: number) {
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
  return { imb: imb.toFixed(1), bidQ: bidQ.toFixed(1), askQ: askQ.toFixed(1) };
}

/** channel high = highest 'high' among last N candles excluding current closed candle */
export function channelHigh(n = TRADING_CONFIG.CHANNEL_LOOKBACK): number {
  // logger.error("breakOutSymbol.symbol is empty")
  const candles = klinesHistory.get(breakOutSymbol.symbol)

  if (candles.length < n + 1) return -Infinity;
  const arr = candles.slice(-n - 1, -1);
  return Math.max(...arr.map((c) => c.high));
}


export function publicTradeConf(TradeBuffer: TradeBuffer[]) {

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

