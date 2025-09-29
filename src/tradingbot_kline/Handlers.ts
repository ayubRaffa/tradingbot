// import { triggerKlineAlert } from "./alert-system";
import { OrderbookResponseV5 } from "bybit-api";
import { traderBoy } from "./alerts/telegram";
import { processKlineRawData } from "./kline-processor";
import logger from "./logger";
import { TradeBuffer } from "./types";
import { GetKlineHistory, restClient } from "./api-client";
import { BOT_CONFIG } from "./config";
import { detectBarrier } from "./orderbook_barrierd";
import { ExecuteTrade } from "./trades/trading";
import { coinsMap } from "./candles_Process";
import { isVolumeSurge } from "./indicators";
import { getKey } from "./utiles";


export let detectedSignals = 0
export let breakoutAnalyzed = 0

export let triggeredAlerts = 0


// export const minAtr = Math.pow(Number(BOT_CONFIG.KLINE_INTERVAL), 0.6) * 0.1



export async function handleKlineUpdate(data) {
  if (!data) return;

  try {

    // Process Kline data
    const symbol = processKlineRawData(data);
    if (!symbol) return;


    const candlesHistory = coinsMap.get(getKey(symbol))

    const lastHistory = candlesHistory[candlesHistory.length - 1]
    const prevHistory = candlesHistory[candlesHistory.length - 2]


    // ExecuteTrade(lastHistory.kline)


    breakoutAnalyzed++

    if (!lastHistory.indicators) {
      console.log('lastHistory', lastHistory.kline)
      console.log('lastHistory', lastHistory.indicators)
      throw "lastHistory.indicators"
    }

    //!step 1 break out detection

    //*green Candle
    const priceChange = lastHistory.kline.close - lastHistory.kline.open
    if (priceChange < 0) return


    //*price change
    const priceChangePct = (lastHistory.kline.close - lastHistory.kline.open) / lastHistory.kline.open * 100
    if (priceChangePct < BOT_CONFIG.MIN_PRICE_CHANGE_PCT) {
      return
    }


    //*atr spike
    if (priceChange < prevHistory.indicators.atr * BOT_CONFIG.ATR_SPIKE_THRESHOLD) {
      return
    }


    // *volume breakout detection
    if (!isVolumeSurge(candlesHistory.map(e => e.kline.volume))) {
      return
    }

    //*bb break
    if (lastHistory.indicators.band.upper > lastHistory.kline.high) {
      return
    }

    detectedSignals++

    //! step 2 confirm breakout


    //* bb extreme
    const widestBBWInHistory = [...candlesHistory].slice(-26, candlesHistory.length - 2).map(e => e?.indicators?.bbw || 0).sort((a, b) => b - a)[0]
    const currentBBW = lastHistory.indicators.bbw
    const isBBWExtreme = currentBBW > widestBBWInHistory


    //* short adx check
    const isTrending = lastHistory.indicators.adx > 25 && lastHistory.indicators.trend === "bullish"


    const largeWick = lastHistory.kline.high / lastHistory.kline.close >= 2.5



    const [OrderBook, PublicTrade,] = await Promise.all([
      restClient.getOrderbook({ symbol, category: "spot", limit: 200 }),
      restClient.getPublicTradingHistory({ symbol, category: "spot", limit: 200, }),
      GetKlineHistory("60", BOT_CONFIG.LIMIT_HISTORY, [symbol]),
    ])


    //* regime check
    const key = getKey(symbol, '60')
    const HigherCandleHistory = [...coinsMap.get(key)].reverse()

    const isRegimeBearish = (HigherCandleHistory[0].indicators.adx > 25 && HigherCandleHistory[0].indicators.trend === "bearish")
    const isRegimeBullish = (HigherCandleHistory[0].indicators.adx > 25 && HigherCandleHistory[0].indicators.trend === "bullish")

    const regime = (isRegimeBearish ? "Bearish" : (isRegimeBullish ? "Bullish" : "sideWays"))

    coinsMap.delete(key)



    //* order book checks
    const {
      hasBarrier,
      direction,
      imbalance,
      reason
    } = handleOrderBook(OrderBook.result, lastHistory.kline.close) || {}


    //* PublicTrade
    const { buyRatio, buyersNum, sellersNum, Score } = handlePublicTrade(PublicTrade.result.list, lastHistory.kline.timestamp)
    const trendNature = Score.finalScore >= 0.75 ? "continue" : (Score.finalScore <= 0.45 ? "fade" : "neutral")


    triggeredAlerts++


    //! final Decision
    const finalDecision = (function () {
      let whyNotGenuine = ""
      // if (trendNature === "fade")
      // whyNotGenuine = whyNotGenuine + 'fading trend -'
      if (largeWick)
        whyNotGenuine = whyNotGenuine + 'wick too large -'
      if (buyersNum < 10)
        whyNotGenuine = whyNotGenuine + 'very few buyers -'
      if (!isTrending)
        whyNotGenuine = whyNotGenuine + 'no trend -'
      if (isRegimeBearish)
        whyNotGenuine = whyNotGenuine + 'Regime is bearish -'
      if (!isBBWExtreme)
        whyNotGenuine = whyNotGenuine + 'band not wide -'
      if (hasBarrier && direction === "resistance")
        whyNotGenuine = whyNotGenuine + 'resistance barrier detected -'
      return whyNotGenuine || "genuine"
    })()


    traderBoy().send(`
      symbol: ${lastHistory.kline.symbol},
      prevAtr: ${prevHistory.indicators.atr},
      priceChange: ${priceChange}
      priceChangePct: ${priceChangePct}

      adx: ${lastHistory.indicators.adx},

      regime : ${regime}
          ${HigherCandleHistory[0].indicators.adx.toFixed(2)}
          ${HigherCandleHistory[0].indicators.trend}

      SignalScore : ${Score.finalScore} : ${trendNature}

      distribution: ${Score.distribution}
      buyRatio: ${buyRatio},
      buyersNum: ${buyersNum},
      sellersNum: ${sellersNum},

      imb:
        $hasBarrier:${hasBarrier},
        direction: ${direction},

       ${imbalance ? `imbalance:
          sizeImbalance: ${imbalance.sizeImbalance}
          weightedImbalance: ${imbalance.weightedImbalance},` : ''}

       ${reason ? `reason: ${reason}` : ''}

      finalDecision : ${finalDecision}

      `)


    //!trade execution

    // if (finalDecision === "genuine") {
    //   ExecuteTrade(lastHistory.kline)
    // }


  } catch (error) {
    logger.error('Error handling Kline update:', error);
    // await traderBoy().send(`error: ${JSON.stringify(error)}`)
    process.exit(1)
  }
}

function handlePublicTrade(trades, openTs: number) {
  // const trades = msg.data as TradeMsg[] | TradeMsg;
  const arr = Array.isArray(trades) ? trades : [trades];


  const lastNMinuteTradeBuffer: TradeBuffer[] = []

  console.log("🚀 ~ handlePublicTrade ~ arr:", arr.length)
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

  console.log("🚀 ~ handlePublicTrade ~ lastNMinuteTradeBuffer:", lastNMinuteTradeBuffer.length)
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

  const Score = analyzeSpikeNature(lastNMinuteTradeBuffer, openTs)


  return { buyRatio, buyersNum, sellersNum, Score }
  // await sleep(2000)



}

function handleOrderBook(d: OrderbookResponseV5, lastPrice: number) {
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
