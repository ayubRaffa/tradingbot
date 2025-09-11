/**
 * breakout-bot.ts
 *
 * Single-file TypeScript breakout+flow confirmation bot (Bybit v5 public spot WS).
 *
 * IMPORTANT:
 * - This is a detection + demo execution template. It logs a "mock order" when criteria match.
 * - DO NOT use this with real money until you thoroughly test/backtest and add REST signing,
 *   position sizing, error handling and rate-limits for order placement.
 *
 * Dependencies:
 *   npm i ws
 *
 * Run:
 *   npx ts-node breakout-bot.ts
 */

import WebSocket from "ws";

/* =========================
   ========== CONFIG =======
   ========================= */

/** Trading symbol to monitor (Bybit spot example) */
const SYMBOL = "SOLUSDT";

/** Bybit public spot WS (v5) */
const WS_URL = "wss://stream.bybit.com/v5/public/spot";

/* --- breakout detection params --- */

/** Lookback window to compute channel breakout (number of closed candles) */
const CHANNEL_LOOKBACK = 20;

/** Normalized volume multiplier (current / avg) threshold */
const VOL_MULTIPLIER = 3.0;

/** ADX period for trend strength check */
const ADX_PERIOD = 14;

/** Supertrend parameters (ATR period and multiplier) */
const ST_ATR_PERIOD = 10;
const ST_MULTIPLIER = 3;

/* --- confirmation window (short tape + orderbook check) --- */

/** ms to collect trades/orderbook after breakout to confirm flow */
const CONFIRM_WINDOW_MS = 3000;

/** orderbook imbalance threshold (bidQuote / (bidQuote+askQuote)) */
const IMBALANCE_THRESHOLD = 0.70;

/** minimum buy ratio in trades (quote-weighted) during confirm window */
const TAPE_BUY_RATIO = 0.60;

/** how far around mid price we consider for imbalance (±pct) */
const IMB_PCT = 0.005; // ±0.5%

/** how many top orderbook levels to use when summing depth */
const IMB_TOP_LEVELS = 10;

/** minimum total quote depth (bid+ask) in the checked window to trust the imbalance */
const MIN_QUOTE_DEPTH = 100_000; // adjust by asset: $100k example

/** min trade size in base units to ignore dust */
const MIN_TRADE_SIZE_BASE = 0.0001;

/* ==== runtime config ==== */

/** maximum stored candles */
const MAX_CANDLES = 1000;

/* =========================
   ========== TYPES ========
   ========================= */

type Candle = {
  start: number; // ms timestamp
  end: number;   // ms timestamp
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number; // base volume
};

type OrderBook = {
  bids: [number, number][]; // [price, size(base)]
  asks: [number, number][];
};

type PublicTrade = {
  T: number; // timestamp ms
  s: string; // symbol
  v: string; // size (string)
  p: string; // price (string)
  S: "Buy" | "Sell";
  // other fields ignored
};

/* =========================
   ========== STATE ========
   ========================= */

/** Stored closed candles (most recent last) */
const candles: Candle[] = [];

/** Latest orderbook snapshot (populated from orderbook.50 messages) */
let lastOrderBook: OrderBook = { bids: [], asks: [] };

/** Buffer of public trades (we keep a short rolling buffer used during confirmation) */
let recentTrades: { side: "Buy" | "Sell"; sizeBase: number; price: number; ts: number }[] = [];

/** last trade price (for price follow-through checks) */
let lastTradePrice = 0;

/** Flags / buffers used when a confirmation window is in flight */
let confirming = false;
let confirmStartTimestamp = 0;
let confirmFirstOrderbookSnapshot: { bidQuote: number; askQuote: number } | null = null;
let confirmLastOrderbookSnapshot: { bidQuote: number; askQuote: number } | null = null;
let confirmTradeBuffer: { side: "Buy" | "Sell"; sizeBase: number; price: number; ts: number }[] = [];

/* =========================
   ========== HELPERS ======
   ========================= */

/**
 * safeAvg - compute average of numbers
 */
function safeAvg(arr: number[]): number {
  if (!arr.length) return 0;
  return arr.reduce((s, x) => s + x, 0) / arr.length;
}

/* -------------------------
   Candle helpers
   ------------------------- */

/** compute normalized volume: current volume / average(prev N candles volumes) */
function normalizedVolumeRatio(n = 20): number {
  if (candles.length < n + 1) return 0;
  const latest = candles[candles.length - 1].volume;
  const past = candles.slice(-n - 1, -1).map((c) => c.volume);
  const avg = past.reduce((s, v) => s + v, 0) / past.length;
  return avg > 0 ? latest / avg : 0;
}

/** channel high = highest 'high' among last N candles excluding current closed candle */
function channelHigh(n = CHANNEL_LOOKBACK): number {
  if (candles.length < n + 1) return -Infinity;
  const arr = candles.slice(-n - 1, -1);
  return Math.max(...arr.map((c) => c.high));
}

/** channel low = lowest 'low' among last N candles excluding current closed candle */
function channelLow(n = CHANNEL_LOOKBACK): number {
  if (candles.length < n + 1) return Infinity;
  const arr = candles.slice(-n - 1, -1);
  return Math.min(...arr.map((c) => c.low));
}

/* -------------------------
   Orderbook helpers
   ------------------------- */

/**
 * sumDepthQuote(levels)
 * - levels: array of [priceStr/number, sizeStr/number]
 * - returns total quote currency amount = sum(price * size)
 * - We accept numbers already (we store as numbers), so price*size yields quote
 */
function sumDepthQuoteNumeric(levels: [number, number][], top = IMB_TOP_LEVELS): number {
  const take = levels.slice(0, top);
  return take.reduce((acc, [p, s]) => {
    if (!isFinite(p) || !isFinite(s)) return acc;
    return acc + p * s;
  }, 0);
}

/** compute imbalance around mid-price within ±pct range using top levels (returns {imb, bidQ, askQ}) */
function computeOrderbookImbalance(ob: OrderBook, pct = IMB_PCT, top = IMB_TOP_LEVELS): { imb: number; bidQ: number; askQ: number } {
  if (!ob.bids.length || !ob.asks.length) return { imb: 0.5, bidQ: 0, askQ: 0 };
  const bestBid = ob.bids[0][0];
  const bestAsk = ob.asks[0][0];
  const mid = (bestBid + bestAsk) / 2;
  const lower = mid * (1 - pct);
  const upper = mid * (1 + pct);

  const bidsNear = ob.bids.filter(([price]) => price >= lower);
  const asksNear = ob.asks.filter(([price]) => price <= upper);

  const bidQ = sumDepthQuoteNumeric(bidsNear, top);
  const askQ = sumDepthQuoteNumeric(asksNear, top);
  const total = bidQ + askQ;
  const imb = total > 0 ? bidQ / total : 0.5;
  return { imb, bidQ, askQ };
}

/* -------------------------
   Trade helpers (tape)
   ------------------------- */

/** push trade into rolling buffer and drop old items beyond a certain ms window */
export function storeRecentTrade(side: "Buy" | "Sell", sizeBase: number, price: number, ts: number) {
  recentTrades.push({ side, sizeBase, price, ts });
  // keep only last 10s to be safe; other functions will filter shorter windows
  const cutoff = Date.now() - 10_000;
  while (recentTrades.length && recentTrades[0].ts < cutoff) recentTrades.shift();
}

/** compute buy ratio (quote-weighted) for last ms window */
function tradeBuyRatio(ms = 3000): number {
  const now = Date.now();
  const window = recentTrades.filter((t) => now - t.ts <= ms);
  let buyQuote = 0;
  let sellQuote = 0;
  for (const t of window) {
    const q = t.sizeBase * t.price;
    if (t.side === "Buy") buyQuote += q;
    else sellQuote += q;
  }
  const tot = buyQuote + sellQuote;
  return tot > 0 ? buyQuote / tot : 0;
}

/* -------------------------
   ADX (Wilder) implementation
   ------------------------- */

/**
 * computeADX
 * - Returns ADX( period ) computed using standard Wilder smoothing
 * - Input: candles array with {high, low, close}, must be ordered oldest -> newest
 * - Implementation notes in comments below
 */
function computeADX(candlesArr: Candle[], period = ADX_PERIOD): number {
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

/* -------------------------
   ATR + Supertrend implementation
   ------------------------- */

/**
 * computeATR_Wilder:
 * - returns array of ATR values (same index as candles, undefined for first entries until enough data)
 * - uses Wilder smoothing: first ATR is simple average of first 'period' TRs, then ATR(i) = (ATR(i-1)*(period-1) + TR(i))/period
 */
function computeATR_Wilder(candlesArr: Candle[], period = ST_ATR_PERIOD): (number | null)[] {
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
function computeSupertrendState(candlesArr: Candle[], atrPeriod = ST_ATR_PERIOD, multiplier = ST_MULTIPLIER): "long" | "short" {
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

/* =========================
   ========== WS ==========
   ========================= */

/** Connect & subscribe */
function startWs() {
  const ws = new WebSocket(WS_URL);

  ws.on("open", () => {
    console.log(new Date().toISOString(), "WS connected. Subscribing to channels...");

    // subscribe to kline 1m (you can change interval if you prefer)
    const klineArg = `kline.1.${SYMBOL}`; // 1m candles; adjust if you use different timeframe
    const obArg = `orderbook.50.${SYMBOL}`; // top 50 levels
    const tradeArg = `publicTrade.${SYMBOL}`;

    const payload = { op: "subscribe", args: [klineArg, obArg, tradeArg] };
    ws.send(JSON.stringify(payload));
    console.log("Subscribed to:", payload.args.join(", "));
  });

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw.toString());

      // Bybit sometimes wraps data in arrays; normalize
      // KLINE message example: { topic: "kline.1.SYMBOL", data: [ { start, end, open, high, low, close, volume, confirm } ] }
      if (msg.topic && String(msg.topic).startsWith("kline")) {
        const data = Array.isArray(msg.data) ? msg.data : [msg.data];
        for (const k of data) {
          // confirm field indicates closed candle in Bybit v5
          const isClosed = k.confirm === true || k.confirm === "true";
          if (isClosed) {
            // parse numbers safely
            const closed: Candle = {
              start: Number(k.start || k.t || 0),
              end: Number(k.end || k.T || 0),
              open: Number(k.open ?? k.o ?? k[1] ?? 0),
              high: Number(k.high ?? k.h ?? 0),
              low: Number(k.low ?? k.l ?? 0),
              close: Number(k.close ?? k.c ?? 0),
              volume: Number(k.volume ?? k.v ?? 0),
            };
            // push to candles buffer (keep max)
            candles.push(closed);
            if (candles.length > MAX_CANDLES) candles.shift();

            // after pushing candle, attempt breakout detection on newly closed candle
            onNewClosedCandle();
          }
        }
      }

      // ORDERBOOK messages: { topic: "orderbook.50.SYMBOL", data: { a: [ [price,size], ...], b: [...] } }
      if (msg.topic && String(msg.topic).startsWith("orderbook")) {
        const d = Array.isArray(msg.data) ? msg.data[0] : msg.data;
        if (d && d.a && d.b) {
          // convert strings to numbers and store
          const asks = (d.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
          const bids = (d.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
          lastOrderBook = { bids, asks };

          // if confirming, update last snapshot for later assessment
          if (confirming) {
            const { imb, bidQ, askQ } = computeOrderbookImbalance(lastOrderBook, IMB_PCT, IMB_TOP_LEVELS);
            confirmLastOrderbookSnapshot = { bidQuote: bidQ, askQuote: askQ };
          }
        }
      }

      // PUBLIC TRADES: { topic: "publicTrade.SYMBOL", data: [ {T, s, v, p, S, ...}, ... ] }
      if (msg.topic && String(msg.topic).startsWith("publicTrade")) {
        const trades = msg.data as PublicTrade[] | PublicTrade;
        const arr = Array.isArray(trades) ? trades : [trades];
        for (const t of arr) {
          const sizeBase = Number((t as any).v);
          const price = Number((t as any).p);
          const side = (t as any).S === "Buy" ? "Buy" : "Sell";
          const ts = Number((t as any).T || Date.now());
          lastTradePrice = price;

          // store into rolling buffer for momentum/trade ratio calculations
          if (isFinite(sizeBase) && sizeBase >= MIN_TRADE_SIZE_BASE && isFinite(price)) {
            storeRecentTrade(side, sizeBase, price, ts);

            // if confirming, also buffer to confirmTradeBuffer
            if (confirming) {
              confirmTradeBuffer.push({ side, sizeBase, price, ts });
            }
          }
        }
      }
    } catch (err) {
      console.error("Failed to parse WS message:", err);
    }
  });

  ws.on("error", (err) => {
    console.error("WS error:", err);
  });

  ws.on("close", () => {
    console.warn("WS closed. Reconnecting in 2s...");
    setTimeout(startWs, 2000);
  });
}

/* =========================
   ========== LOGIC ========
   ========================= */

/**
 * onNewClosedCandle()
 * Called each time a new closed candle is appended to 'candles' array.
 * This runs breakout detection (channel + volume + trend) and if passes,
 * it launches a confirmation window gathering trades + orderbook before executing.
 */
function onNewClosedCandle() {
  // sanity: need enough candles
  if (candles.length < CHANNEL_LOOKBACK + 1) return;

  const last = candles[candles.length - 1];
  const prevHigh = channelHigh(CHANNEL_LOOKBACK);
  const normVol = normalizedVolumeRatio(20);
  const breakout = last.close > prevHigh;

  // compute ADX & Supertrend using the full candles buffer (they handle not-enough-data gracefully)
  const adx = computeADX(candles, ADX_PERIOD);
  const stState = computeSupertrendState(candles, ST_ATR_PERIOD, ST_MULTIPLIER);

  // log small diagnostic (comment out to reduce noise)
  console.log(
    new Date(last.end).toISOString(),
    `close=${last.close.toFixed(6)} breakout=${breakout}`,
    `normVol=${normVol.toFixed(2)}x`,
    `ADX=${adx.toFixed(1)}`,
    `ST=${stState}`
  );

  // Check basic filters: breakout, volume spike, ADX + Supertrend trend alignment
  const volOK = normVol >= VOL_MULTIPLIER;
  const trendOK = adx > 20 && stState === "long"; // long-specific check; for shorts you'd invert
  if (breakout && volOK && trendOK) {
    console.log("→ Candidate breakout detected. Starting confirmation window...");
    startConfirmationWindow(last.close);
  }
}

/**
 * startConfirmationWindow(breakoutClose)
 * - Captures first orderbook snapshot (if available), clears buffers, and collects trades for CONFIRM_WINDOW_MS.
 * - At the end, evaluates orderbook imbalance + trade flow and decides to execute or abort.
 */
function startConfirmationWindow(breakoutClose: number) {
  if (confirming) {
    // if a confirmation is already in flight, skip to avoid overlap
    console.log("Confirmation already in flight. Skipping new one.");
    return;
  }
  confirming = true;
  confirmStartTimestamp = Date.now();
  confirmTradeBuffer = [];
  confirmFirstOrderbookSnapshot = null;
  confirmLastOrderbookSnapshot = null;

  // capture first OB snapshot immediately (if we have a snapshot)
  if (lastOrderBook.bids.length && lastOrderBook.asks.length) {
    const { imb, bidQ, askQ } = computeOrderbookImbalance(lastOrderBook, IMB_PCT, IMB_TOP_LEVELS);
    confirmFirstOrderbookSnapshot = { bidQuote: bidQ, askQuote: askQ };
    // Also set last snapshot equal initially
    confirmLastOrderbookSnapshot = { bidQuote: bidQ, askQuote: askQ };
  } else {
    console.log("No orderbook snapshot available at confirmation start.");
  }

  //todo // Warm up: copy any recent trades that passed the size threshold
  // const now = Date.now();
  // const preWindow = recentTrades.filter((t) => now - t.ts <= 1000); // include last 1s if present
  // confirmTradeBuffer.push(...preWindow.map((t) => ({ side: t.side, sizeBase: t.sizeBase, price: t.price, ts: t.ts })));


  // also ensure lastTradePrice present
  // wait CONFIRM_WINDOW_MS then evaluate
  setTimeout(() => {
    evaluateConfirmation(breakoutClose);
  }, CONFIRM_WINDOW_MS);
}

/**
 * evaluateConfirmation(breakoutClose)
 * - Called after CONFIRM_WINDOW_MS to evaluate buffers and either trigger an order or abort.
 */
function evaluateConfirmation(breakoutClose: number) {
  try {
    // compute trade-weighted buy ratio in the confirmTradeBuffer
    let buyQuote = 0;
    let sellQuote = 0;
    for (const t of confirmTradeBuffer) {
      const q = t.sizeBase * t.price;
      if (t.side === "Buy") buyQuote += q;
      else sellQuote += q;
    }
    const totalQuote = buyQuote + sellQuote;
    const buyRatio = totalQuote > 0 ? buyQuote / totalQuote : 0;

    // compute average of first/last OB snapshots (if exist) to reduce instant noise
    let avgBidQ = 0;
    let avgAskQ = 0;
    if (confirmFirstOrderbookSnapshot && confirmLastOrderbookSnapshot) {
      avgBidQ = (confirmFirstOrderbookSnapshot.bidQuote + confirmLastOrderbookSnapshot.bidQuote) / 2;
      avgAskQ = (confirmFirstOrderbookSnapshot.askQuote + confirmLastOrderbookSnapshot.askQuote) / 2;
    } else if (confirmLastOrderbookSnapshot) {
      avgBidQ = confirmLastOrderbookSnapshot.bidQuote;
      avgAskQ = confirmLastOrderbookSnapshot.askQuote;
    } else if (confirmFirstOrderbookSnapshot) {
      avgBidQ = confirmFirstOrderbookSnapshot.bidQuote;
      avgAskQ = confirmFirstOrderbookSnapshot.askQuote;
    } else {
      // no OB data: treat as untrusted
      avgBidQ = 0;
      avgAskQ = 0;
    }

    const totalDepth = avgBidQ + avgAskQ;
    const imb = totalDepth > 0 ? avgBidQ / totalDepth : 0.5;

    console.log("=== Confirmation summary ===");
    console.log(`buyQuote=${buyQuote.toFixed(2)} sellQuote=${sellQuote.toFixed(2)} buyRatio=${(buyRatio * 100).toFixed(1)}%`);
    console.log(`avgBidQ=${avgBidQ.toFixed(0)} avgAskQ=${avgAskQ.toFixed(0)} imb=${imb.toFixed(3)} totalDepth=${totalDepth.toFixed(0)}`);
    console.log(`lastTradePrice=${lastTradePrice} breakoutClose=${breakoutClose}`);

    // Decision logic: require decent depth, imbalance > threshold and tape buyRatio >= threshold
    const depthOK = totalDepth >= MIN_QUOTE_DEPTH;
    const imbOK = imb >= IMBALANCE_THRESHOLD;
    const tapeOK = buyRatio >= TAPE_BUY_RATIO;
    // Additional: price follow-through: lastTradePrice > breakoutClose (even small) - optional
    const priceFollow = lastTradePrice > breakoutClose * 1.0002; // moved slightly above breakout (0.02%)

    if (depthOK && imbOK && tapeOK && priceFollow) {
      console.log(">>> Confirmed: entering MARKET LONG (mock).");
      executeMockMarketOrder("Buy", 1); // NOTE: size=1 base unit as example; replace with position sizing
    } else {
      console.log(">>> Confirmation failed. No trade.");
      if (!depthOK) console.log("- reason: insufficient depth");
      if (!imbOK) console.log("- reason: imbalance not strong enough");
      if (!tapeOK) console.log("- reason: trade flow not biased to buys");
      if (!priceFollow) console.log("- reason: no immediate price follow-through");
    }
  } catch (err) {
    console.error("Error during confirmation evaluation:", err);
  } finally {
    // reset confirmation state
    confirming = false;
    confirmFirstOrderbookSnapshot = null;
    confirmLastOrderbookSnapshot = null;
    confirmTradeBuffer = [];
  }
}

/* =========================
   ========== EXEC ========
   ========================= */

/**
 * executeMockMarketOrder(side, sizeBase)
 * - This logs the intended order. Replace this with a real REST API call to execute actual orders.
 * - If you implement real execution: ensure signed REST call, proper error handling, retry logic, and rate-limit.
 */
function executeMockMarketOrder(side: "Buy" | "Sell", sizeBase: number) {
  console.log(`[MOCK ORDER] ${side} ${sizeBase} ${SYMBOL} at market (timestamp=${new Date().toISOString()})`);
  // Example: send to REST client here (commented)
  // await placeMarketOrderREST(side, SYMBOL, sizeBase);
}

/* =========================
   ========== START ========
   ========================= */

console.log("Starting breakout bot (demo). Symbol:", SYMBOL);
startWs();

/* =========================
   ========== NOTES ========
   =========================
 - This code is intentionally verbose for education and debugging.
 - Tuning parameters (thresholds, windows, depths) must be adapted per-symbol and timeframe.
 - Replace mock order function with your signed REST order function after thorough testing.
 - Add persistent logging, metrics, and backtest logs if you want to evaluate performance.
 - Consider adding:
    - rate limiter for subscriptions / REST calls,
    - persistent reconnection strategy with exponential backoff,
    - multiple-symbol scanning,
    - per-symbol parameterization,
    - safer position-sizing & stop-loss logic.
 ========================= */
