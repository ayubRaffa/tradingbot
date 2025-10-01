import { traderBoy } from "./alerts/telegram"
import { GetKlineHistory, restClient } from "./api-client"
import { getCombinedSignal } from "./bollingerband"
import { coinsMap } from "./candles_Process"
import { BOT_CONFIG } from "./config"
import { handlePublicTrade } from "./Handlers"
import { isVolumeSurge } from "./indicators"
import logger from "./logger"
import { ExecuteTrade } from "./trades/trading"
import { CoinMapData } from "./types"
import { addDeleteAfter, getKey } from "./utiles"

const breakOutSymbols: string[] = []

export let detectedSignals = 0
export let breakoutAnalyzed = 0
export let triggeredAlerts = 0

export async function OverSoldStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastHistory = History[History.length - 1]


    // const [lastHistory, prevHistory, ThirdHistory, ForthHistory] = History.slice().reverse()


    //*green Candle
    const priceChange = lastHistory.kline.close - lastHistory.kline.open
    if (priceChange < 0) return


    //*bb break
    if (!(lastHistory.indicators.band.lower > lastHistory.kline.low && lastHistory.indicators.band.lower < lastHistory.kline.close))
      return



    traderBoy().send(`
      OverSoldStrategy: ${symbol}
      adx :${lastHistory.indicators.adx}
      `
    )


  } catch (error) {
    logger.error("🚀 ~ SecondStrategy ~ error:", error)
    await traderBoy().send(JSON.stringify(error))
  }


}
export async function MultiFrameAdxStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastCandle = History.slice().reverse()[0]

    if (lastCandle.kline.close - lastCandle.kline.open < 0) return
    if (lastCandle.indicators.atr / lastCandle.indicators.band.sma < 0.002) return
    if (lastCandle.indicators.adx < 30 || lastCandle.indicators.trend !== "bullish") return


    await Promise.all([
      GetKlineHistory("60", { symbols: [symbol], InConfirmed: true }),
      GetKlineHistory("1", { symbols: [symbol], InConfirmed: true }),
      GetKlineHistory("15", { symbols: [symbol], InConfirmed: true }),
    ])


    //* regime check
    const keyHigh = getKey(symbol, '60')
    const key = getKey(symbol, '15')
    const keyLow = getKey(symbol, '1')
    const HigherCandleHistory = coinsMap.get(keyHigh).slice().reverse()[0]
    const LowerCandleHistory = coinsMap.get(keyLow).slice().reverse()[0]
    const CandleHistory = coinsMap.get(key).slice().reverse()[0]


    //*green Candle
    if (CandleHistory.kline.close - CandleHistory.kline.open < 0) return

    //*atr spike
    if (CandleHistory.indicators.atr / CandleHistory.indicators.band.sma < 0.002) return


    if (
      CandleHistory.indicators.adx >= 30 && CandleHistory.indicators.trend === "bullish"
      && HigherCandleHistory.indicators.adx >= 30 && HigherCandleHistory.indicators.trend === "bullish"
      && LowerCandleHistory.indicators.adx >= 30 && LowerCandleHistory.indicators.trend === "bullish"
    ) {
      traderBoy().send(`
          MultiFrameAdxStrategy: ${symbol}

          `)
    }

    coinsMap.delete(keyHigh)
    coinsMap.delete(key)
    // coinsMap.delete(keyLow)



  } catch (error) {
    logger.error("🚀 ~ SecondStrategy ~ error:", error)
    await traderBoy().send(JSON.stringify(error))
  }


}
export async function BreakOutStrategy(symbol: string, candlesHistory: CoinMapData[]) {
  try {

    const lastHistory = candlesHistory[candlesHistory.length - 1]
    const prevHistory = candlesHistory[candlesHistory.length - 2]

    breakoutAnalyzed++

    if (!lastHistory.indicators) throw "lastHistory.indicators"



    const didBrokeOut = breakOutSymbols.includes(symbol)

    //*green Candle
    const priceChange = lastHistory.kline.close - lastHistory.kline.open
    if (priceChange < 0) return


    //*price change
    const priceChangePct = (lastHistory.kline.close - lastHistory.kline.open) / lastHistory.kline.open * 100
    if (priceChangePct < BOT_CONFIG.MIN_PRICE_CHANGE_PCT && !didBrokeOut) {
      return
    }


    //*atr spike
    if (priceChange < prevHistory.indicators.atr * BOT_CONFIG.ATR_SPIKE_THRESHOLD && prevHistory.indicators.atr < 0.2 && !didBrokeOut) {
      return
    }


    // *volume breakout detection
    if (!isVolumeSurge(candlesHistory.map(e => e.kline.volume)) && !didBrokeOut) {
      return
    }

    //*bb break
    if (lastHistory.indicators.band.upper > lastHistory.kline.high) {
      return
    }

    detectedSignals++



    //* bb extreme
    const widestBBWInHistory = [...candlesHistory].slice(-30, candlesHistory.length - 2).map(e => e?.indicators?.bbw || 0).sort((a, b) => b - a)[0]
    const currentBBW = lastHistory.indicators.bbw
    const isBBWExtreme = currentBBW > widestBBWInHistory


    //* short adx check
    const isTrending = lastHistory.indicators.adx > 25 && lastHistory.indicators.trend === "bullish"


    // const largeWick = lastHistory.kline.high / lastHistory.kline.close >= 2



    const [PublicTrade,] = await Promise.all([
      restClient.getPublicTradingHistory({ symbol, category: "spot", limit: 200, }),
      // restClient.getOrderbook({ symbol, category: "spot", limit: 200 }),
      GetKlineHistory("60", { symbols: [symbol], InConfirmed: true }),
    ])


    //* regime check
    const key = getKey(symbol, '60')
    const HigherCandleHistory = coinsMap.get(key)


    const isRegimeBearish = HigherCandleHistory
      ? HigherCandleHistory[HigherCandleHistory.length - 1].indicators.trend === "bearish"
      : false

    coinsMap.delete(key)



    //* order book checks
    // const {
    //   hasBarrier,
    //   direction,
    //   imbalance,
    //   reason
    // } = handleOrderBook(OrderBook.result, lastHistory.kline.close) || {}


    //* PublicTrade
    const { buyersNum, sellersNum } = handlePublicTrade(PublicTrade.result.list, lastHistory.kline.timestamp)
    // const trendNature = Score.finalScore >= 0.75 ? "continue" : (Score.finalScore <= 0.45 ? "fade" : "neutral")


    triggeredAlerts++


    //! final Decision
    const finalDecision = (function () {
      let whyNotGenuine = ""
      // if (trendNature === "fade")
      // whyNotGenuine = whyNotGenuine + 'fading trend -'
      // if (largeWick)
      //   whyNotGenuine = whyNotGenuine + 'wick too large -'
      if (buyersNum < 10)
        whyNotGenuine = whyNotGenuine + 'very few buyers -'
      if (!isTrending)
        whyNotGenuine = whyNotGenuine + 'no trend -'
      if (isRegimeBearish)
        whyNotGenuine = whyNotGenuine + 'Regime is bearish -'
      if (!isBBWExtreme)
        whyNotGenuine = whyNotGenuine + 'band not wide -'
      // if (hasBarrier && direction === "resistance")
      //   whyNotGenuine = whyNotGenuine + 'resistance barrier detected -'
      return whyNotGenuine || "genuine"
    })()

    if (finalDecision !== "genuine") return


    traderBoy().send(`
      symbol: ${lastHistory.kline.symbol},
      prevAtr: ${prevHistory.indicators.atr},
      priceChange: ${priceChange}
      priceChangePct: ${priceChangePct}

      buyersNum: ${buyersNum},
      sellersNum: ${sellersNum},
      `)


    //!trade execution

    if (finalDecision === "genuine") {
      addDeleteAfter(breakOutSymbols, symbol, 1000 * 60 * 60 * 2)
      ExecuteTrade(lastHistory.kline)
    }


  } catch (error) {
    logger.error('Error handling Kline update:', error);
    // await traderBoy().send(`error: ${JSON.stringify(error)}`)
    process.exit(1)
  }
}