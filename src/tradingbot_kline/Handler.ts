import { triggerKlineAlert } from "./alert-system";
import { inConfirm, startConfirmation } from "./confirmation";
import { createKlineAlert, detectBreakoutSignal, processKlineData } from "./kline-processor";
import logger from "./logger";
import { displayInterval, monitoredSymbols } from "./main";


type OrderBookEntry = [string, string]; // [price, size]
type TradeMsg = { T: number; v: string; p: string; S: "Buy" | "Sell"; L?: string; i?: string };


export let breakoutClose = 0;

// Running accumulators that are active only during the confirmation window.
// They measure executed trade volume where the aggressor was a buyer or a seller.
export let buyVolWindow = 0;
export let sellVolWindow = 0;

// Orderbook-snapshot tracking to compute trend (first snapshot at window start, last snapshot at window end)
export let firstAskSum = 0;
export let firstBidSum = 0;
export let lastAskSum = 0;
export let lastBidSum = 0;
export let haveFirstOB = false; // marks whether we captured the window's initial orderbook snapshot

// Latest executed trade price — used to check price follow-through relative to breakout close
export let lastTradePrice = 0;


export function resetWindow() {
  buyVolWindow = 0;
  sellVolWindow = 0;
  haveFirstOB = false;
  firstAskSum = 0;
  firstBidSum = 0;
  lastAskSum = 0;
  lastBidSum = 0;
}

export function handleKlineUpdate(data: any): void {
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

    breakoutClose = klineData.close

    //stop status display
    displayInterval.close()

    // start confirmation window
    if (!inConfirm)
      startConfirmation(signal.symbol)



    // Check if we should trigger an alert
    // if (checkKlineAlert(klineData.symbol, signal, Date.now())) {
    //   // Determine breakout type
    //   let breakoutType: 'volume' | 'price' | 'combined' = 'price';
    //   if (signal.volumeRatio > TRADING_CONFIG.VOLUME_SPIKE_THRESHOLD) {
    //     breakoutType = signal.priceChange > TRADING_CONFIG.PRICE_BREAKOUT_THRESHOLD ?
    //       'combined' : 'volume';
    //   }

    //   createKlineAlert(klineData.symbol, signal, breakoutType);
    //   triggerKlineAlert(signal, breakoutType);
    // }
    createKlineAlert(klineData.symbol, signal, "volume");
    triggerKlineAlert(signal, "volume");

  } catch (error) {
    logger.error('Error processing Kline update:', error);
  }
}


export function handlePublicTradeUpdate(msg) {
  const trades: TradeMsg[] = msg || [];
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

export function handleOrderBookUpdate(msg) {
  const d = msg;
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


/**
 * sumDepth:
 * - Input: an array of orderbook levels like [["43210.5","0.95"], ...]
 * - Output: total size (number) summed across levels.
 * - Purpose: quick numeric measure of visible liquidity on a side (top N).
 */
function sumDepth(levels: OrderBookEntry[]) {
  return levels.reduce((acc, [, size]) => acc + Number(size), 0);
}