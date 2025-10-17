import { Strateries } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory, restClient } from "../api-client"
// import { getCombinedSignal } from "./bollingerband"
import { coinsMap } from "../candles_Process"
import { BOT_CONFIG } from "../config"
import { handlePublicTrade } from "../Handlers"
import { isVolumeSurge } from "../indicators"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData } from "../types"
import { getKey, groupConsecutive } from "../utiles"


const breakOutSymbols: string[] = []

const Options = (symbol: string) => ({ symbols: [symbol], UnConfirmed: true, omitHeiken: true })


// export let detectedSignals = 0
// export let breakoutAnalyzed = 0
// export let triggeredAlerts = 0


// export async function DivergenceStrategy(symbol: string, History: CoinMapData[]) {
//   try {

//     const lastHistory = History[History.length - 1]

//     if (lastHistory.kline.close >= lastHistory.indicators.band.sma) return

//     if (lastHistory.indicators.trend !== "bearish") return



//     const candles = History.map(k => k.kline)
//     const rsi = computeRSI_List(candles.map(k => k.close), 14,)
//     const divergences = detectBullishDivergences(candles, rsi, 10, 0.005)
//     divergences.forEach(d => logger.info("divergences", d))
//     if (divergences.length) traderBoy().send(`
//     divergences  ${symbol}
//       `)

//     return true
//   } catch (error) {
//     logger.error("🚀 ~ DivergenceStrategy ~ error:", error)
//     await traderBoy().send(error.toString())
//   }


// }
export async function OverSoldStrategy(symbol: string, History: CoinMapData[]): Promise<Strateries["name"]> {
  try {

    const lastCandle = History[History.length - 1]
    const prevCandle = History[History.length - 2]
    const ThirdCandle = History[History.length - 3]



    // const [lastCandle, prevCandle, ThirdHistory, ForthHistory] = History.slice().reverse()


    //*green Candle
    if (lastCandle.heiken.close <= lastCandle.heiken.open) return

    //*above lower band
    if (lastCandle.heiken.close <= lastCandle.indicators.band.lower) return


    //*previous candles bellow lower band
    if (
      !(prevCandle.indicators.band.lower > prevCandle.heiken.low
        || ThirdCandle.indicators.band.lower > ThirdCandle.heiken.low)
    ) return



    // if (lastCandle.indicators.adx < 25) return

    //*bb break
    // if (!(lastCandle.indicators.band.lower > lastCandle.kline.open && lastCandle.indicators.band.lower < lastCandle.kline.close))
    //   return


    await Promise.all([
      // GetKlineHistory("D", Options(symbol)),
      // GetKlineHistory("240", Options(symbol)),
      GetKlineHistory("60", Options(symbol)),
      // GetKlineHistory("1", Options(symbol)),
    ])

    // const keyHigh = getKey(symbol, '240')
    const key = getKey(symbol, '60')
    // const Dkey = getKey(symbol, 'D')
    // const keyTiny = getKey(symbol, '1')
    // 
    // const HigherCandleHistory = coinsMap.get(keyHigh).slice().reverse()
    const CandleHistory = coinsMap.get(key).slice().reverse()
    // const DCandleHistory = coinsMap.get(Dkey).slice().reverse()
    // const TinyCandleHistory = coinsMap.get(keyTiny).slice().reverse()

    // coinsMap.delete(keyHigh)
    // coinsMap.delete(Dkey)
    // coinsMap.delete(key)


    if (
      !(
        // HigherCandleHistory[1].indicators.trend === "bullish" && (HigherCandleHistory[1].indicators.adx > HigherCandleHistory[2].indicators.adx)
        // && DCandleHistory[0].indicators.trend === "bullish" && (DCandleHistory[0].indicators.adx > DCandleHistory[1].indicators.adx)
        // CandleHistory[1].indicators.trend === "bullish" && (CandleHistory[1].indicators.adx > CandleHistory[2].indicators.adx)
        // || CandleHistory[2].indicators.trend === "bullish" && (CandleHistory[2].indicators.adx > CandleHistory[3].indicators.adx)
        // && TinyCandleHistory[0].indicators.trend === "bullish" && (TinyCandleHistory[1].indicators.adx > TinyCandleHistory[2].indicators.adx)
        CandleHistory[0].indicators.trend === "bullish"
      )
    ) return




    // traderBoy().send(`
    //   OverSoldStrategy: ${symbol}
    //   `
    // )


    return "oversold"


  } catch (error) {
    logger.error("🚀 ~ OverSoldStrategy ~ error:", error)
    // await traderBoy().send(error.toString())
  }


}
export async function MultiFrameAdxStrategy(symbol: string, History: CoinMapData[]): Promise<Strateries["name"]> {
  try {
    const lastCandle = History[History.length - 1]
    const prevCandle = History[History.length - 2]

    // if (lastCandle.indicators.atr / lastCandle.indicators.band.sma < 0.0015) return

    //green candle
    if (lastCandle.heiken.close - lastCandle.heiken.open <= 0) return


    // no lower wick || prev  red
    // if (lastCandle.heiken.open - lastCandle.heiken.low > 0 && prevCandle.heiken.open < prevCandle.heiken.close) return
    // if (Math.abs(prevCandle.heiken.close - prevCandle.heiken.open) > lastCandle.heiken.close - lastCandle.heiken.open) return


    if (lastCandle.indicators.ma.medium > lastCandle.kline.close) return

    if (/* lastCandle.indicators.trend === "bearish" || */ prevCandle.indicators.adx >= lastCandle.indicators.adx) return

    await Promise.all([
      // GetKlineHistory("240", Options(symbol)),
      GetKlineHistory("60", Options(symbol)),
      GetKlineHistory("15", Options(symbol)),
      // GetKlineHistory("1", Options(symbol)),
    ])


    //* regime check
    // const keyHigh = getKey(symbol, '240')
    const key = getKey(symbol, '60')
    const keyLow = getKey(symbol, '15')
    // const keyTiny = getKey(symbol, '1')

    // const HigherCandle = coinsMap.get(keyHigh)?.slice()?.reverse()
    // const tinyCandle = coinsMap.get(keyTiny).slice().reverse()
    const LowerCandle = coinsMap.get(keyLow).slice().reverse()
    const Candle = coinsMap.get(key).slice().reverse()



    if (!(
      Candle[0].indicators.trend === "bullish" && Candle[0].indicators.adx > Candle[1].indicators.adx
      && LowerCandle[0].indicators.trend === "bullish" && LowerCandle[0].indicators.adx > LowerCandle[1].indicators.adx
      // && tinyCandle[0].indicators.trend === "bullish" && tinyCandle[0].indicators.adx > tinyCandle[1].indicators.adx
      // && LowerCandle.kline.close > LowerCandle.kline.open
    )) return

    // if (HigherCandle && (HigherCandle[0].indicators.trend === "bearish" && HigherCandle[0].indicators.adx > HigherCandle[1].indicators.adx))
    //   return



    // traderBoy().send(`
    //       MultiFrameAdxStrategy: ${symbol}
    //       `)



    return "MultiFrameAdx"


  } catch (error) {
    logger.error("🚀 ~ multiStrategy ~ error:", error)
    // await traderBoy().send(error.toString())
  }


}
export async function BreakOutStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strateries["name"]> {
  try {

    const lastHistory = candlesHistory[candlesHistory.length - 1]
    const fifthCandle = candlesHistory[candlesHistory.length - 5]

    // breakoutAnalyzed++

    if (!lastHistory.indicators) throw Error("lastHistory.indicators")



    const didBrokeOut = breakOutSymbols.includes(symbol)

    //*green Candle
    const priceChange = lastHistory.kline.close - lastHistory.kline.open
    if (priceChange < 0) return


    //*price change
    const priceChangePct = (lastHistory.kline.close - lastHistory.kline.open) / lastHistory.kline.open * 100
    if (priceChangePct < BOT_CONFIG.MIN_PRICE_CHANGE_PCT && !didBrokeOut)
      return



    //*atr spike
    if (priceChange < fifthCandle.indicators.atr * BOT_CONFIG.ATR_SPIKE_THRESHOLD && fifthCandle.indicators.atr < 0.5 && !didBrokeOut)
      return



    // *volume breakout detection
    if (!isVolumeSurge(candlesHistory.map(e => e.kline.volume)) && !didBrokeOut)
      return


    //*bb break
    // if (lastHistory.indicators.band.upper > lastHistory.kline.close)
    //   return


    // detectedSignals++



    //* bb extreme
    // const widestBBWInHistory = [...candlesHistory].slice(-30, candlesHistory.length - 2).map(e => e?.indicators?.bbw || 0).sort((a, b) => b - a)[0]
    // const currentBBW = lastHistory.indicators.bbw
    // const isBBWExtreme = currentBBW > widestBBWInHistory


    // //* short adx check
    // const isTrending = lastHistory.indicators.adx > 25 && lastHistory.indicators.trend === "bullish"


    // const largeWick = lastHistory.kline.high / lastHistory.kline.close >= 2



    const [PublicTrade,] = await Promise.all([
      restClient.getPublicTradingHistory({ symbol, category: "spot", limit: 200, }),
      // restClient.getOrderbook({ symbol, category: "spot", limit: 200 }),
      // GetKlineHistory("60", Options(symbol)),
    ])


    //* regime check
    // const key = getKey(symbol, '60')
    // const HigherCandleHistory = coinsMap.get(key)


    // const isRegimeBearish = HigherCandleHistory
    //   ? HigherCandleHistory[HigherCandleHistory.length - 1].indicators.trend === "bearish"
    //   : false

    // coinsMap.delete(key)



    //* order book checks
    // const {
    //   hasBarrier,
    //   direction,
    //   imbalance,
    //   reason
    // } = handleOrderBook(OrderBook.result, lastHistory.kline.close) || {}


    //* PublicTrade
    const { buyersNum, sellersNum } = handlePublicTrade(PublicTrade.result.list)
    // const trendNature = Score.finalScore >= 0.75 ? "continue" : (Score.finalScore <= 0.45 ? "fade" : "neutral")

    if (buyersNum + sellersNum < 60) return

    // triggeredAlerts++


    //! final Decision
    // const finalDecision = (function () {
    //   let whyNotGenuine = ""
    //   // if (trendNature === "fade")
    //   // whyNotGenuine = whyNotGenuine + 'fading trend -'
    //   // if (largeWick)
    //   //   whyNotGenuine = whyNotGenuine + 'wick too large -'
    //   if (buyersNum < 20)
    //     whyNotGenuine = whyNotGenuine + 'very few buyers -'
    //   if (buyersNum + sellersNum < 50)
    //     whyNotGenuine = whyNotGenuine + 'very few trades -'
    //   if (!isTrending)
    //     whyNotGenuine = whyNotGenuine + 'no trend -'
    //   if (isRegimeBearish)
    //     whyNotGenuine = whyNotGenuine + 'Regime is bearish -'
    //   if (!isBBWExtreme)
    //     whyNotGenuine = whyNotGenuine + 'band not wide -'
    //   // if (hasBarrier && direction === "resistance")
    //   //   whyNotGenuine = whyNotGenuine + 'resistance barrier detected -'
    //   return whyNotGenuine || "genuine"
    // })()

    traderBoy().send(`
      BreakOutStrategy: ${lastHistory.kline.symbol},
      `)
    /*  isBBWExtreme:${isBBWExtreme}
     isRegimeBearish:${isRegimeBearish} */


    // if (finalDecision !== "genuine") return


    //!trade execution

    // addDeleteAfter(breakOutSymbols, symbol, 1000 * 60 * 60 * 2)

    return "breakOut"

  } catch (error) {
    logger.error('Error handling Kline update:', error);
    await traderBoy().send(`error BreakOutStrategy: ${error.toString()}`)
  }
}
export async function movingAverageXStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strateries["name"]> {
  try {



    const [lastHistory, , ThirdHistory] = candlesHistory.slice().reverse()
    const { kline, indicators: { ma } } = lastHistory

    if (ma.long >= ma.medium) return

    if (ma.short < ma.medium) return

    if (ThirdHistory.indicators.ma.medium <= ThirdHistory.indicators.ma.short) return


    // traderBoy().send(`averages X: ${JSON.stringify(ma)} ${symbol}`);

    return "movingAverageX"

  } catch (error) {
    logger.error('Error handling squeezeStrategy:', error);
    traderBoy().send(`error squeezeStrategy: ${error.toString()}`)
  }
}
export async function testStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strateries["name"]> {
  try {



    const lastHistory = candlesHistory[candlesHistory.length - 1]
    const prevHistory = candlesHistory[candlesHistory.length - 2]

    // if (lastHistory.indicators.atr / lastHistory.indicators.band.sma < 0.0015) return
    if (lastHistory.indicators.ma.medium > lastHistory.kline.close) return

    const group = groupConsecutive([...candlesHistory].slice(-25).map(e => {
      if (!e.heiken) return null
      if (e.heiken.close > e.heiken.open) return 1
      return 2
    }).filter(e => e)).slice(1, -1).filter(e => e.includes(1))

    const clean = group.every(e => e.length >= 4)

    if (!clean) return


    // if (prevHistory.heiken.close > prevHistory.heiken.open) return

    if (lastHistory.heiken.close <= lastHistory.heiken.open) return



    await Promise.all([
      // GetKlineHistory("D", Options(symbol)),
      // GetKlineHistory("240", Options(symbol)),
      GetKlineHistory("60", Options(symbol)),
      // GetKlineHistory("1", Options(symbol)),
    ])

    const key = getKey(symbol, '60')

    const HighHistory = coinsMap.get(key)

    if (!HighHistory || !HighHistory.length) {
      console.count(symbol + " candlesHistory undef");
    }

    if (HighHistory[HighHistory.length - 1].indicators.trend !== "bullish")
      return



    // traderBoy().send(`should go long: ${JSON.stringify(lastHistory.heiken)} ${symbol}`);

    return "breakOut"

  } catch (error) {
    logger.error('Error handling squeezeStrategy:', error);
    traderBoy().send(`error squeezeStrategy: ${error.toString()}`)
  }
}

