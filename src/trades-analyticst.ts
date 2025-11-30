// import { traderBoy } from "./alerts/telegram";
// import { restClient, subscribeToPublicTrade, unsubscribeFromPublicTrade } from "./api";
// import { coinsMap } from "./candles_Process";
// import { BOT_CONFIG } from "./config";
// import { handleOrderBook } from "./Handlers";
// // import { ExecuteTrade } from "./trades/trading";
// import { InstrumentsState, TradeBuffer } from "./types"
// import { getKey } from "./utils";

// export const lastNMinuteTradeBuffer = new Map<string, TradeBuffer[]>()

// export async function startAnalytics(symbol: string) {
//   lastNMinuteTradeBuffer.set(symbol, [])
//   const interval = +BOT_CONFIG.KLINE_INTERVAL * 60 * 1000 - 1_500
//   subscribeToPublicTrade(symbol)
//   setTimeout(() => {
//     const b = lastNMinuteTradeBuffer.get(symbol)
//     const results = analyzeSpikeNature(b, Date.now() - interval)
//     const coinMap = coinsMap.get(getKey(symbol))
//     coinMap[coinMap.length - 1].trades = results
//     unsubscribeFromPublicTrade(symbol)
//   }, interval);
// }

// export async function analysis(PrevCandle: InstrumentsState, lastCandle: InstrumentsState) {
//   if (!PrevCandle.trades) return

//   const { decision, distribution, } = PrevCandle.trades

//   const isBuyPressure = PrevCandle.trades.decision === "continue"
//     && PrevCandle.trades.isBuyersIncreasing
//     && PrevCandle.trades.totalBuyers >= 20

//   traderBoy().send(`
//     ${PrevCandle.kline.symbol}

//     distribution: ${distribution}

//     decision : ${decision}

//     isBuyPressure: ${isBuyPressure}

//     `)


//   if (!isBuyPressure) return

//   //* order book checks
//   const OrderBook = await restClient.getOrderbook({ symbol: PrevCandle.kline.symbol, category: "spot", limit: 200 })

//   const {
//     hasBarrier,
//     direction,
//   } = handleOrderBook(OrderBook.result, lastCandle.kline.close) || {}

//   if (hasBarrier && direction === "resistance") return

//   // return ExecuteTrade(lastCandle.kline)


// }



// /**
//  * Analyze a 3-minute candle's public trades and decide if a spike will continue or fade.
//  *
//  * @param trades - public trades from Bybit REST API (for a single 3-min candle window).
//  * @param candleStart - timestamp (ms) of candle open.
//  * @returns "continue" | "fade" | "neutral"
//  */
// export function analyzeSpikeNature(
//   trades: TradeBuffer[],
//   candleStart: number
// ) {
//   const SECTIONS = 3
//   const sectionDuration = 60_000 // 1 minute in ms

//   // Split trades into 3 sections by minute
//   const sections: TradeBuffer[][] = Array.from({ length: SECTIONS }, () => [])
//   for (const t of trades) {
//     const ts = new Date(t.ts).getTime()
//     const offset = ts - candleStart
//     if (offset < 0 || offset > 180_000) continue
//     const idx = Math.floor(offset / sectionDuration)
//     sections[idx].push(t)
//   }

//   // Compute stats per section
//   type Stats = {
//     cvd: number
//     avgBuySize: number
//     avgSellSize: number
//     largeBuyRatio: number
//     largeSellRatio: number
//     buyersNum: number
//     sellersNum: number
//   }
//   const stats: Stats[] = []

//   for (const sec of sections) {
//     if (sec.length === 0) {
//       stats.push({
//         cvd: 0,
//         avgBuySize: 0,
//         avgSellSize: 0,
//         largeBuyRatio: 0,
//         largeSellRatio: 0,
//         buyersNum: 0,
//         sellersNum: 0
//       })
//       continue
//     }

//     const buySizes: number[] = []
//     const sellSizes: number[] = []
//     let buyVol = 0
//     let sellVol = 0
//     let buyersNum: number = 0;
//     let sellersNum: number = 0;

//     for (const t of sec) {
//       const size = parseFloat(t.size.toString())
//       if (t.side === "Buy") {
//         buyVol += size
//         buyersNum++
//         buySizes.push(size)
//       } else {
//         sellVol += size
//         sellersNum++
//         sellSizes.push(size)
//       }
//     }

//     const cvd = buyVol - sellVol
//     const avgBuySize = buySizes.length > 0 ? buyVol / buySizes.length : 0
//     const avgSellSize = sellSizes.length > 0 ? sellVol / sellSizes.length : 0

//     const allSizes = buySizes.concat(sellSizes)
//     const medianSize =
//       allSizes.length > 0
//         ? allSizes.slice().sort((a, b) => a - b)[Math.floor(allSizes.length / 2)]
//         : 0
//     const largeThreshold = medianSize * 5

//     const largeBuy =
//       buySizes.filter((s) => s >= largeThreshold).length / (buySizes.length || 1)
//     const largeSell =
//       sellSizes.filter((s) => s >= largeThreshold).length / (sellSizes.length || 1)

//     stats.push({
//       cvd,
//       avgBuySize,
//       avgSellSize,
//       largeBuyRatio: largeBuy,
//       largeSellRatio: largeSell,
//       buyersNum,
//       sellersNum
//     })
//   }

//   // ---------- Scoring logic ----------
//   // 60% CVD trend, 25% large trade ratio, 15% avg trade size consistency

//   // CVD trend: check if positive and stable/increasing
//   const cvdTrendScore = (() => {
//     const cvds = stats.map((s) => s.cvd)
//     if (cvds.every((c) => c > 0)) {
//       // reward if increasing or stable
//       const increasing = cvds[1] >= cvds[0] && cvds[2] >= cvds[1]
//       return increasing ? 1.0 : 0.7
//     }
//     if (cvds[0] > 0 && (cvds[1] <= 0 || cvds[2] <= 0)) {
//       return 0.2
//     }
//     return 0.5
//   })()

//   // Large trade ratio: more weight if big buys dominate
//   const largeRatioScore = (() => {
//     const avgLargeBuy = stats.reduce((a, s) => a + s.largeBuyRatio, 0) / SECTIONS
//     const avgLargeSell = stats.reduce((a, s) => a + s.largeSellRatio, 0) / SECTIONS
//     if (avgLargeBuy > avgLargeSell && avgLargeBuy > 0.2) return 1.0
//     if (avgLargeBuy > avgLargeSell) return 0.7
//     return 0.3
//   })()

//   // Avg trade size consistency: buyers staying relatively strong
//   const avgSizeScore = (() => {
//     const buySizes = stats.map((s) => s.avgBuySize)
//     if (buySizes.every((s) => s > 0)) {
//       const variance =
//         buySizes.reduce((a, v) => a + (v - buySizes[0]) ** 2, 0) / buySizes.length
//       return variance < buySizes[0] * 0.5 ? 1.0 : 0.6
//     }
//     return 0.4
//   })()

//   const finalScore =
//     cvdTrendScore * 0.6 + largeRatioScore * 0.25 + avgSizeScore * 0.151

//   const decision = finalScore >= 0.75 ? "continue" : (finalScore <= 0.45 ? "fade" : "neutral") as "continue" | "fade" | "neutral"


//   const [s1, s2, s3] = stats

//   const totalBuyers = s1.buyersNum + s2.buyersNum + s3.buyersNum
//   const isBuyersIncreasing = s3.buyersNum > s2.buyersNum || s3.buyersNum > s1.buyersNum

//   return {
//     decision,
//     totalBuyers,
//     isBuyersIncreasing,
//     distribution: `
//     buyers 1: ${s1.buyersNum},  2: ${s2.buyersNum},  3: ${s3.buyersNum}
//     sellers 1: ${s1.sellersNum},  2: ${s2.sellersNum},  3: ${s3.sellersNum}
//     ` }

// }