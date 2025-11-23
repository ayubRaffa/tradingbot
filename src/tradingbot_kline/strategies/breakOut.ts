import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory, restClient } from "../api"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData } from "../types"
import { isSpikeSurge } from "tradingbot_kline/indicators"
import { BOT_CONFIG, intervals } from "tradingbot_kline/config"
import { getBuyersSellersNum } from "tradingbot_kline/Handlers"
import { coinsMap } from "tradingbot_kline/candles_Process"
import { getKey } from "tradingbot_kline/utils"









// export async function BreakOutStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
//   try {

//     const lastHistory = candlesHistory[candlesHistory.length - 1]


//     //*green Candle
//     // if (lastHistory.kline.close - lastHistory.kline.open <= 0) return
//     if (lastHistory.heiken.close - lastHistory.heiken.open <= 0) return



//     //*price change
//     const priceChangePct = (lastHistory.kline.close - lastHistory.kline.open) / lastHistory.kline.open * 100
//     if (priceChangePct < 5)
//       return



//     //*atr spike
//     if (!isSpikeSurge(candlesHistory.map(e => e?.indicators?.atr).filter(e => e), "atr"))
//       return



//     // *volume breakout detection
//     if (!isSpikeSurge(candlesHistory.map(e => e.kline.volume), "volume"))
//       return





//     const [PublicTrade,] = await Promise.all([
//       restClient.getPublicTradingHistory({ symbol, category: "spot", limit: 200, }),

//     ])





//     //* PublicTrade
//     const { buyersNum, sellersNum } = getBuyersSellersNum(PublicTrade.result.list)
//     // const trendNature = Score.finalScore >= 0.75 ? "continue" : (Score.finalScore <= 0.45 ? "fade" : "neutral")




//     traderBoy().send(`
//     🚀  BreakOutStrategy: ${symbol},
//       buyersNum + sellersNum: ${buyersNum + sellersNum}
//       `)



//     return "breakOut"

//   } catch (error) {
//     logger.error('Error handling Kline update:', error);
//     await traderBoy().send(`error BreakOutStrategy: ${error.toString()}`)
//   }
// }


export async function BreakOutStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
  try {

    const failStep = ""

    const lastHistory = candlesHistory[candlesHistory.length - 1]

    if (lastHistory.indicators.ma.e.s > lastHistory.indicators.ma.e.m
      && lastHistory.kline.c > lastHistory.indicators.ma.e.s
    ) {
      // if (candlesHistory.slice(-3).find(e => e.indicators.er35 >= 0.3)) {
      if (!(candlesHistory.slice(-100, -10).find(e => e.indicators.er35 >= 0.2))) {
        if (lastHistory.kline.c > candlesHistory.slice(-100, -2).map(e => e.kline.c).sort((a, b) => b - a)[0]) {


          // await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })
          // const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium))

          // if (MediumFrameState.slice(-1)[0].indicators.fdi < 1.5) {

          return "breakOut"
        }

        // } else failStep = "fdi on medium >1.5"

        // if (failStep)
        //   console.log("failStep", failStep, symbol, "movingAverageX_KAMA")


      }
      // }
    }



  } catch (error) {
    logger.error('Error handling Kline update:', error);
    await traderBoy().send(`error BreakOutStrategy: ${error.toString()}`)
  }
}

