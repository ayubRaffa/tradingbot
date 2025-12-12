// import { triggerKlineAlert } from "./alert-system";
import { AnalyzeKline, processKlineRawData } from "./kline_processor";
import { TradeBuffer } from "./types";
import { resetTimeout } from "./utils";
import { Strategies } from "./trades/types";
import { restClient } from "./api";
import { traderBoy } from "./alerts/telegram";



const is = []
export async function handleKlineUpdate(res) {
  const closedInterval = processKlineRawData(res)
  if (!closedInterval) return;

  if (!is.includes(closedInterval)) is.push(closedInterval)


  resetTimeout(1000, () => {
    AnalyzeKline(is)
    is.length = 0
  })

}




export function getBuyersSellersNum(trades) {
  // const trades = msg.data as TradeMsg[] | TradeMsg;
  const arr = Array.isArray(trades) ? trades : [trades];


  const lastNMinuteTradeBuffer: TradeBuffer[] = []

  for (const t of arr) {


    const size = Number((t).size);
    const price = Number((t).price);
    const side = (t).side === "Buy" ? "Buy" : "Sell";
    const ts = Number((t).time || Date.now());

    // store into rolling buffer for momentum/trade ratio calculations
    if ( /* && sizeBase >= MIN_TRADE_SIZE_BASE */ isFinite(price)) {
      const NMinutesAgo = Date.now() - (60 * 1000);
      if (ts >= NMinutesAgo) {

        lastNMinuteTradeBuffer.push({ price, side, ts, size })
      }

    }
  }
  let buyQuote = 0;
  let sellQuote = 0;
  let buyersNum: number = 0;
  let sellersNum: number = 0;

  for (const t of lastNMinuteTradeBuffer) {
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

  // const Score = analyzeSpikeNature(lastNMinuteTradeBuffer, openTs)


  return { buyRatio, buyersNum, sellersNum }
  // await sleep(2000)



}

export async function handleOrderBook(symbol: string,
  lastPrice: number,
  windowPct: number,
  side: "toBuy" | "toSell",
) {

  try {
    const { result } = await restClient.getOrderbook({ symbol, category: "spot", limit: 200 })

    if (result && result.a && result.b) {
      // convert strings to numbers and store
      const asks = (result.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
      const bids = (result.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);

      //
      const orderbook = { bids, asks };
      const midPrice = lastPrice;
      // const candles = coinsMap.get(getKey(result.s)).map(e => e.kline)
      // const avgVol = candles.slice(-10).reduce((s, c) => s + c.volume, 0) / 10;

      const upLimit = midPrice * (1 + windowPct / 100);
      const downLimit = midPrice * (1 - windowPct / 100);

      let inWindow: [number, number][]

      if (side === "toBuy") inWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      else if (side === "toSell") inWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      const accumulatedSizes = inWindow.reduce((a, c) => a + c[1], 0)

      //* ----------

      // upLimit = midPrice * (1 + higherWindowPct / 100);
      // downLimit = midPrice * (1 - higherWindowPct / 100);

      // const asksInWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      // const bidsInWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      // const askWeighted = asksInWindow.reduce((s, l) => s + l[1] * l[0], 0);
      // const bidWeighted = bidsInWindow.reduce((s, l) => s + l[1] * l[0], 0);

      // const weightedImbalance = askWeighted + bidWeighted === 0 ? 0 : (bidWeighted - askWeighted) / (askWeighted + bidWeighted);

      return { accumulatedSizes, upLimit, downLimit }

    }
  } catch (error) {
    await traderBoy().send(`getMaxPositionSize: ${error?.message ?? error}`);
  }
}

// --- Global accumulator state ---
interface QuoteAggData {
  bids: number; // Total buy volume
  asks: number; // Total sell volume
}

// let quoteAgg: QuoteAggData = { bids: 0, asks: 0, symbol: "" };
const quoteAggD = new Map<string, QuoteAggData>()


export function handlePublicTrade(data) {

  try {
    // Bybit sends trade data under data['data'] array
    const trades = data?.data;
    const symbol = trades[0].s

    if (!quoteAggD.has(symbol)) quoteAggD.set(symbol, { asks: 0, bids: 0 })

    const quotes = quoteAggD.get(symbol)

    if (!Array.isArray(trades)) return;
    for (const trade of trades) {
      const side = trade.S; // "Buy" or "Sell"
      const size = parseFloat(trade.V);

      if (side === "Buy") {
        quotes.bids += size;
      } else if (side === "Sell") {
        quotes.asks += size;
      }
    }
  } catch (err) {
    console.error("Error handling Bybit trade data:", err);
  }

}
// // --- Function to analyze aggressiveness ---
// export function getAggressiveness(symbol: string) {
//   const quotes = quoteAggD.get(symbol)
//   if (!quotes) {
//     traderBoy().send(`quotes is undefined ${symbol}`);
//     return null
//   }
//   const total = quotes.bids + quotes.asks;

//   if (total === 0) {
//     return { ratio: 0, dominantSide: "None", bids: 0, asks: 0 };
//   }

//   const ratio = quotes.bids / total; // Buy ratio
//   let dominantSide = "Neutral";

//   if (ratio > 0.55) dominantSide = "Buyers (Bulls)";
//   else if (ratio < 0.45) dominantSide = "Sellers (Bears)";

//   const a = {
//     bids: quotes.bids,
//     asks: quotes.asks,
//     ratio: ratio.toFixed(2),
//     dominantSide
//   };
//   quoteAggD.delete(symbol)
//   unsubscribeFromPublicTrade(symbol)
//   return a
// }


