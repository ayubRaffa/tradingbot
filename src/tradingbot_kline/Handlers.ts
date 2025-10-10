// import { triggerKlineAlert } from "./alert-system";
import { OrderbookResponseV5 } from "bybit-api";
import { processKlineRawData } from "./kline-processor";
import { TradeBuffer } from "./types";
import { BOT_CONFIG } from "./config";
import { detectBarrier } from "./orderbook_barrierd";
import { coinsMap } from "./candles_Process";
import { getKey, resetTimeout } from "./utiles";
import { MultiFrameAdxStrategy, OverSoldStrategy } from "./strategies/entry";
import { RedHeikenExitStrategy } from "./strategies/exit";
import { decidyInstrument } from "./trades/trading";
import { Strateries } from "./trades/types";
import { investedInstrument } from "./trades/risk-manager";


export let Candidats: { str: Strateries["name"], symbol: string }[] = []


export async function handleKlineUpdate(data) {
  const symbol = processKlineRawData(data);
  if (!symbol) return;

  resetTimeout(1000, AnalyzeKline)


}


async function AnalyzeKline() {

  if (investedInstrument && investedInstrument.orderStatus !== "Unfilled") {
    const CandlesHistory = coinsMap.get(getKey(investedInstrument.symbol))
    await RedHeikenExitStrategy(investedInstrument.symbol, CandlesHistory)
  }

  const entries = coinsMap.entries()


  for await (const [symbol, CandlesHistory] of entries) {
    //run strategies
    const s = await MultiFrameAdxStrategy(symbol, CandlesHistory);/*  || await OverSoldStrategy(symbol, CandlesHistory) */;

      ; (["1", "3", "5", "15", "60", "240", "D"])
        .filter(e => e !== BOT_CONFIG.KLINE_INTERVAL)
        .forEach(i => {
          coinsMap.delete(getKey(symbol, i))
        })

    if (s)
      Candidats.push({ str: s, symbol })
  }

  if (Candidats.length)
    decidyInstrument(Candidats)

  Candidats = []
  // const CandlesHistory = coinsMap.get(getKey(symbol))


}



export function handlePublicTrade(trades) {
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
      const NMinutesAgo = Date.now() - (+BOT_CONFIG.KLINE_INTERVAL * 60 * 1000);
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

export function handleOrderBook(d: OrderbookResponseV5, lastPrice: number) {
  // const d: OrderbookResponseV5 = Array.isArray(msg.data) ? msg.data[0] : msg.data;
  if (d && d.a && d.b) {
    // convert strings to numbers and store
    // const asks = (d.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
    // const bids = (d.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);


    // if confirming, update last snapshot for later assessment

    // return computeOrderbookImbalance({ bids, asks }, lastPrice, IMB_PCT, IMB_TOP_LEVELS);

    const asks = (d.a as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
    const bids = (d.b as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
    //
    const orderbook = { bids, asks };
    const midPrice = lastPrice;
    const candles = coinsMap.get(getKey(d.s)).map(e => e.kline)
    const avgVol = candles.slice(-20).reduce((s, c) => s + c.volume, 0) / 20;

    return detectBarrier(orderbook, candles, midPrice, avgVol, {
      baseWindowPct: 1,
      atrFactor: 1.5,
      bbwFactor: 0.5,
      requireStableOrders: true,
      minOrderAgeMs: 1200,
      imbalanceThreshold: 0.25, // 25% imbalance required to flag barrier
      useWeightedImbalance: true,
      minTotalSizeFactorOfAvgVol: 0.3,
    })
  }

}


// Types from Bybit REST API (public trades endpoint)
// export interface PublicTrade {
//   execId: string
//   symbol: string
//   price: string
//   size: string
//   side: "Buy" | "Sell"   // taker side
//   time: string           // ISO timestamp
// }

/**
 * Analyze a 3-minute candle's public trades and decide if a spike will continue or fade.
 *
 * @param trades - public trades from Bybit REST API (for a single 3-min candle window).
 * @param candleStart - timestamp (ms) of candle open.
 * @returns "continue" | "fade" | "neutral"
 */
export function analyzeSpikeNature(
  trades: TradeBuffer[],
  candleStart: number
) {
  const SECTIONS = 3
  const sectionDuration = 60_000 // 1 minute in ms

  // Split trades into 3 sections by minute
  const sections: TradeBuffer[][] = Array.from({ length: SECTIONS }, () => [])
  for (const t of trades) {
    const ts = new Date(t.ts).getTime()
    const offset = ts - candleStart
    if (offset < 0 || offset > 180_000) continue
    const idx = Math.floor(offset / sectionDuration)
    sections[idx].push(t)
  }

  // Compute stats per section
  type Stats = {
    cvd: number
    avgBuySize: number
    avgSellSize: number
    largeBuyRatio: number
    largeSellRatio: number
    buyersNum: number
    sellersNum: number
  }
  const stats: Stats[] = []

  for (const sec of sections) {
    if (sec.length === 0) {
      stats.push({
        cvd: 0,
        avgBuySize: 0,
        avgSellSize: 0,
        largeBuyRatio: 0,
        largeSellRatio: 0,
        buyersNum: 0,
        sellersNum: 0
      })
      continue
    }

    const buySizes: number[] = []
    const sellSizes: number[] = []
    let buyVol = 0
    let sellVol = 0
    let buyersNum: number = 0;
    let sellersNum: number = 0;

    for (const t of sec) {
      const size = parseFloat(t.size.toString())
      if (t.side === "Buy") {
        buyVol += size
        buyersNum++
        buySizes.push(size)
      } else {
        sellVol += size
        sellersNum++
        sellSizes.push(size)
      }
    }

    const cvd = buyVol - sellVol
    const avgBuySize = buySizes.length > 0 ? buyVol / buySizes.length : 0
    const avgSellSize = sellSizes.length > 0 ? sellVol / sellSizes.length : 0

    const allSizes = buySizes.concat(sellSizes)
    const medianSize =
      allSizes.length > 0
        ? allSizes.slice().sort((a, b) => a - b)[Math.floor(allSizes.length / 2)]
        : 0
    const largeThreshold = medianSize * 5

    const largeBuy =
      buySizes.filter((s) => s >= largeThreshold).length / (buySizes.length || 1)
    const largeSell =
      sellSizes.filter((s) => s >= largeThreshold).length / (sellSizes.length || 1)

    stats.push({
      cvd,
      avgBuySize,
      avgSellSize,
      largeBuyRatio: largeBuy,
      largeSellRatio: largeSell,
      buyersNum,
      sellersNum
    })
  }

  // ---------- Scoring logic ----------
  // 60% CVD trend, 25% large trade ratio, 15% avg trade size consistency

  // CVD trend: check if positive and stable/increasing
  const cvdTrendScore = (() => {
    const cvds = stats.map((s) => s.cvd)
    if (cvds.every((c) => c > 0)) {
      // reward if increasing or stable
      const increasing = cvds[1] >= cvds[0] && cvds[2] >= cvds[1]
      return increasing ? 1.0 : 0.7
    }
    if (cvds[0] > 0 && (cvds[1] <= 0 || cvds[2] <= 0)) {
      return 0.2
    }
    return 0.5
  })()

  // Large trade ratio: more weight if big buys dominate
  const largeRatioScore = (() => {
    const avgLargeBuy = stats.reduce((a, s) => a + s.largeBuyRatio, 0) / SECTIONS
    const avgLargeSell = stats.reduce((a, s) => a + s.largeSellRatio, 0) / SECTIONS
    if (avgLargeBuy > avgLargeSell && avgLargeBuy > 0.2) return 1.0
    if (avgLargeBuy > avgLargeSell) return 0.7
    return 0.3
  })()

  // Avg trade size consistency: buyers staying relatively strong
  const avgSizeScore = (() => {
    const buySizes = stats.map((s) => s.avgBuySize)
    if (buySizes.every((s) => s > 0)) {
      const variance =
        buySizes.reduce((a, v) => a + (v - buySizes[0]) ** 2, 0) / buySizes.length
      return variance < buySizes[0] * 0.5 ? 1.0 : 0.6
    }
    return 0.4
  })()

  const finalScore =
    cvdTrendScore * 0.6 + largeRatioScore * 0.25 + avgSizeScore * 0.151

  const [s1, s2, s3] = stats

  return {
    finalScore, distribution: `

    buyers 1: ${s1.buyersNum},  2: ${s2.buyersNum},  3: ${s3.buyersNum}
    sellers 1: ${s1.sellersNum},  2: ${s2.sellersNum},  3: ${s3.sellersNum}
    ` }

}
