import { traderBoy } from "./alerts/telegram"
import { GetKlineHistory, restClient } from "./api-client"
// import { getCombinedSignal } from "./bollingerband"
import { coinsMap } from "./candles_Process"
import { BOT_CONFIG } from "./config"
import { handlePublicTrade } from "./Handlers"
import { computeRSI_List, detectBullishDivergences, isVolumeSurge } from "./indicators"
// import { isVolumeSurge } from "./indicators"
import logger from "./logger"
import { ExecuteTrade, ExitTrade } from "./trades/trading"
import { CoinMapData } from "./types"
import { addDeleteAfter, getKey } from "./utiles"


const breakOutSymbols: string[] = []

const Options = (symbol: string) => ({ symbols: [symbol], InConfirmed: true, omitHeiken: true })


export let detectedSignals = 0
export let breakoutAnalyzed = 0
export let triggeredAlerts = 0

export async function ExitStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastCandle = History[History.length - 1]

    if (lastCandle.heiken.close <= lastCandle.heiken.open) {
      await ExitTrade(symbol)
    }


    return true
  } catch (error) {
    logger.error("🚀 ~ SecondStrategy ~ error:", error)
    await traderBoy().send(error.toString())
  }


}
export async function DivergenceStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastHistory = History[History.length - 1]

    if (lastHistory.kline.close >= lastHistory.indicators.band.sma) return

    if (lastHistory.indicators.trend !== "bearish") return



    const candles = History.map(k => k.kline)
    const rsi = computeRSI_List(candles.map(k => k.close), 14,)
    const divergences = detectBullishDivergences(candles, rsi, 10, 0.005)
    divergences.forEach(d => logger.info("divergences", d))
    if (divergences.length) traderBoy().send(`
    divergences  ${symbol}
      `)

    return true
  } catch (error) {
    logger.error("🚀 ~ SecondStrategy ~ error:", error)
    await traderBoy().send(error.toString())
  }


}
export async function OverSoldStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastCandle = History[History.length - 1]
    const prevCandle = History[History.length - 2]

    if (lastCandle.indicators.atr / lastCandle.indicators.band.sma < 0.004) return

    // const [lastCandle, prevCandle, ThirdHistory, ForthHistory] = History.slice().reverse()


    //*green Candle
    if (lastCandle.heiken.close - lastCandle.heiken.open <= 0) return


    //green candle
    if (lastCandle.heiken.close - lastCandle.heiken.open < 0) return


    // no lower wick || prev  red
    if (lastCandle.heiken.open - lastCandle.heiken.low > 0) return
    if (Math.abs(prevCandle.heiken.close - prevCandle.heiken.open) > lastCandle.heiken.close - lastCandle.heiken.open) return


    if (prevCandle.indicators.trend !== "bearish") return

    // if (lastCandle.indicators.adx < 25) return

    //*bb break
    // if (!(lastCandle.indicators.band.lower > lastCandle.kline.open && lastCandle.indicators.band.lower < lastCandle.kline.close))
    //   return


    await Promise.all([
      GetKlineHistory("D", Options(symbol)),
      GetKlineHistory("240", Options(symbol)),
      // GetKlineHistory("60", Options(symbol)),
      GetKlineHistory("1", Options(symbol)),
    ])

    const keyHigh = getKey(symbol, '240')
    // const key = getKey(symbol, '60')
    const Dkey = getKey(symbol, 'D')
    const keyTiny = getKey(symbol, '1')

    const HigherCandleHistory = coinsMap.get(keyHigh).slice().reverse()
    // const CandleHistory = coinsMap.get(key).slice().reverse()
    const DCandleHistory = coinsMap.get(Dkey).slice().reverse()
    const TinyCandleHistory = coinsMap.get(keyTiny).slice().reverse()

    // coinsMap.delete(keyHigh)
    // coinsMap.delete(Dkey)
    // coinsMap.delete(key)


    if (
      !(
        HigherCandleHistory[0].indicators.trend === "bullish" && (HigherCandleHistory[1].indicators.adx > HigherCandleHistory[2].indicators.adx)
        && DCandleHistory[0].indicators.trend === "bullish" && (DCandleHistory[1].indicators.adx > DCandleHistory[2].indicators.adx)
        // && CandleHistory[0].indicators.trend === "bullish" && (CandleHistory[1].indicators.adx > CandleHistory[2].indicators.adx)
        && TinyCandleHistory[0].indicators.trend === "bullish" && (TinyCandleHistory[1].indicators.adx > TinyCandleHistory[2].indicators.adx)
      )
    ) return




    traderBoy().send(`
      OverSoldStrategy: ${symbol}
      `
    )

    ExecuteTrade(lastCandle, "oversold")
    return true


  } catch (error) {
    logger.error("🚀 ~ SecondStrategy ~ error:", error)
    // await traderBoy().send(error.toString())
  }


}
export async function MultiFrameAdxStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastCandle = History[History.length - 1]
    const prevCandle = History[History.length - 1]

    if (lastCandle.indicators.atr / lastCandle.indicators.band.sma < 0.004) return

    //green candle
    if (lastCandle.heiken.close - lastCandle.heiken.open < 0) return


    // no lower wick || prev  red
    if (lastCandle.heiken.open - lastCandle.heiken.low > 0) return
    if (Math.abs(prevCandle.heiken.close - prevCandle.heiken.open) > lastCandle.heiken.close - lastCandle.heiken.open) return



    if (!(lastCandle.indicators.trend === "bullish") && lastCandle[0].indicators.adx > lastCandle[1].indicators.adx) return

    await Promise.all([
      GetKlineHistory("240", Options(symbol)),
      GetKlineHistory("60", Options(symbol)),
      GetKlineHistory("15", Options(symbol)),
      GetKlineHistory("1", Options(symbol)),
    ])


    //* regime check
    const keyHigh = getKey(symbol, '240')
    const key = getKey(symbol, '60')
    const keyLow = getKey(symbol, '15')
    const keyTiny = getKey(symbol, '1')
    const HigherCandle = coinsMap.get(keyHigh).slice().reverse()
    const tinyCandle = coinsMap.get(keyTiny).slice().reverse()
    const LowerCandle = coinsMap.get(keyLow).slice().reverse()
    const Candle = coinsMap.get(key).slice().reverse()

    // coinsMap.delete(keyTiny)
    // coinsMap.delete(keyHigh)
    // coinsMap.delete(key)
    // coinsMap.delete(keyLow)


    if (!(
      Candle[0].indicators.trend === "bullish" && Candle[0].indicators.adx > Candle[1].indicators.adx
      && LowerCandle[0].indicators.trend === "bullish" && LowerCandle[0].indicators.adx > LowerCandle[1].indicators.adx
      && tinyCandle[0].indicators.trend === "bullish" && tinyCandle[0].indicators.adx > tinyCandle[1].indicators.adx
      // && LowerCandle.kline.close > LowerCandle.kline.open
      && HigherCandle[0].indicators.trend === "bullish" && HigherCandle[0].indicators.adx > HigherCandle[1].indicators.adx
    )) return

    // if (
    // !(LowerCandleHistory.indicators.band.lower > lastCandle.kline.low && LowerCandleHistory.indicators.band.lower < lastCandle.kline.high)
    // && !(lastCandle.indicators.band.lower > lastCandle.kline.low && lastCandle.indicators.band.lower < lastCandle.kline.high)
    // ) return

    const sma = lastCandle.indicators.band.sma
    const pullbackSmall = History.slice(-25).every(k => (sma ? (sma - k.kline.low) / sma < 0.03 : true));
    // const consecutiveHigher = History.slice(-6).every((c, i, arr) => i === 0 || c > arr[i - 1]);


    traderBoy().send(`
          MultiFrameAdxStrategy: ${symbol}
          pullbackSmall: ${pullbackSmall}
          `)


    ExecuteTrade(lastCandle, "MultiFrameAdx")

    return true


  } catch (error) {
    logger.error("🚀 ~ multiStrategy ~ error:", error)
    // await traderBoy().send(error.toString())
  }


}
export async function BreakOutStrategy(symbol: string, candlesHistory: CoinMapData[]) {
  try {

    const lastHistory = candlesHistory[candlesHistory.length - 1]
    const prevCandle = candlesHistory[candlesHistory.length - 2]

    breakoutAnalyzed++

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
    if (priceChange < prevCandle.indicators.atr * BOT_CONFIG.ATR_SPIKE_THRESHOLD && prevCandle.indicators.atr < 0.5 && !didBrokeOut)
      return



    // *volume breakout detection
    if (!isVolumeSurge(candlesHistory.map(e => e.kline.volume)) && !didBrokeOut)
      return


    //*bb break
    // if (lastHistory.indicators.band.upper > lastHistory.kline.close)
    //   return


    detectedSignals++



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

    triggeredAlerts++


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
    // ExecuteTrade(lastHistory, "breakOut")

    return true

  } catch (error) {
    logger.error('Error handling Kline update:', error);
    await traderBoy().send(`error BreakOutStrategy: ${error.toString()}`)
  }
}