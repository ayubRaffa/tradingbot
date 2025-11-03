import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory, restClient } from "../api-client"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData, indicators } from "../types"
import { getKey } from "../utils"
import { computeRSI_List, isSpikeSurge } from "tradingbot_kline/indicators"
import { BOT_CONFIG } from "tradingbot_kline/config"
import { getBuyersSellersNum } from "tradingbot_kline/Handlers"

const Options = (symbol: string) => ({ symbols: [symbol], UnConfirmed: true, limit: 200, debug: true })


// export async function OverSoldStrategy(symbol: string, History: CoinMapData[]): Promise<Strategies["name"]> {
//   try {

//     const [lastCandle, prevCandle, ThirdCandle, forthCandle] = History.slice().reverse()





//     if (lastCandle.indicators.ma.smma <= lastCandle.indicators.band.lower)
//       return



//     if (
//       prevCandle.indicators.ma.smma > prevCandle.indicators.band.lower
//       && ThirdCandle.indicators.ma.smma > ThirdCandle.indicators.band.lower
//       && forthCandle.indicators.ma.smma > forthCandle.indicators.band.lower
//     ) return

//     //*price above SMMA
//     // if (lastCandle.kline.close < lastCandle.indicators.ma.smma) return





//     //*green Candle
//     if (lastCandle.heiken.close <= lastCandle.heiken.open) return
//     if (lastCandle.kline.close <= lastCandle.kline.open) return

//     // await Promise.all([
//     //   GetKlineHistory("60", Options(symbol)),
//     // ])

//     // const key = getKey(symbol, '60')
//     // const CandleHistory = coinsMap.get(key).slice().reverse()

//     // if (CandleHistory[0].indicators.trend === "bearish" && CandleHistory[1].indicators.trend === "bearish") return


//     return "oversold"


//   } catch (error) {
//     logger.error("🚀 ~ OverSoldStrategy ~ error:", error)
//     // await traderBoy().send(error.toString())
//   }


// }
// export async function MultiFrameAdxStrategy(symbol: string, History: CoinMapData[]): Promise<Strategies["name"]> {
//   try {
//     const lastCandle = History[History.length - 1]
//     const prevCandle = History[History.length - 2]

//     // if (lastCandle.indicators.atr / lastCandle.indicators.band.sma < 0.0015) return

//     //green candle
//     if (lastCandle.kline.close <= lastCandle.kline.open) return
//     if (lastCandle.heiken.close <= lastCandle.heiken.open) return


//     // no lower wick || prev  red
//     // if (lastCandle.heiken.open - lastCandle.heiken.low > 0 && prevCandle.heiken.open < prevCandle.heiken.close) return
//     // if (Math.abs(prevCandle.heiken.close - prevCandle.heiken.open) > lastCandle.heiken.close - lastCandle.heiken.open) return


//     if (lastCandle.indicators.ma.medium > lastCandle.kline.close) return

//     if ((lastCandle.indicators.ma.short - lastCandle.indicators.ma.long) < lastCandle.indicators.atr * 1.5) return


//     if (/* lastCandle.indicators.trend === "bearish" || */ prevCandle.indicators.adx >= lastCandle.indicators.adx) return

//     await Promise.all([
//       // GetKlineHistory("240", Options(symbol)),
//       GetKlineHistory("60", Options(symbol)),
//       GetKlineHistory("15", Options(symbol)),
//       // GetKlineHistory("1", Options(symbol)),
//     ])


//     //* regime check
//     // const keyHigh = getKey(symbol, '240')
//     const key = getKey(symbol, '60')
//     const keyLow = getKey(symbol, '15')
//     // const keyTiny = getKey(symbol, '1')

//     // const HigherCandle = coinsMap.get(keyHigh)?.slice()?.reverse()
//     // const tinyCandle = coinsMap.get(keyTiny).slice().reverse()
//     const LowerCandle = coinsMap.get(keyLow).slice().reverse()
//     const Candle = coinsMap.get(key).slice().reverse()



//     if (!(
//       Candle[0].indicators.trend === "bullish" && Candle[0].indicators.adx > Candle[1].indicators.adx
//       && LowerCandle[0].indicators.trend === "bullish" && LowerCandle[0].indicators.adx > LowerCandle[1].indicators.adx
//       // && tinyCandle[0].indicators.trend === "bullish" && tinyCandle[0].indicators.adx > tinyCandle[1].indicators.adx
//       // && LowerCandle.kline.close > LowerCandle.kline.open
//     )) return

//     // if (HigherCandle && (HigherCandle[0].indicators.trend === "bearish" && HigherCandle[0].indicators.adx > HigherCandle[1].indicators.adx))
//     //   return



//     // traderBoy().send(`
//     //       MultiFrameAdxStrategy: ${symbol}
//     //       `)



//     return "MultiFrameAdx"


//   } catch (error) {
//     logger.error("🚀 ~ multiStrategy ~ error:", error)
//     // await traderBoy().send(error.toString())
//   }


// }
// export async function maAlignStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
//   try {



//     const [lastHistory, secondHistory, ThirdHistory, ForthHistory] = candlesHistory.slice().reverse()
//     // const { indicators: { ma, trend, atr } } = lastHistory

//     if (lastHistory.kline.close <= lastHistory.kline.open) return
//     if (lastHistory.heiken.close <= lastHistory.heiken.open) return

//     if (lastHistory.indicators.trend !== "bullish") return

//     if (lastHistory.indicators.ma.long > lastHistory.indicators.ma.medium) return
//     if (lastHistory.indicators.ma.medium > lastHistory.indicators.ma.short) return
//     if (lastHistory.indicators.ma.short > lastHistory.indicators.ma.ema) return

//     if (secondHistory.indicators.ma.short > lastHistory.indicators.ma.short) return
//     if (secondHistory.indicators.ma.medium > lastHistory.indicators.ma.medium) return

//     if (ThirdHistory.indicators.ma.short > secondHistory.indicators.ma.short) return
//     if (ThirdHistory.indicators.ma.medium > secondHistory.indicators.ma.medium) return

//     if (ForthHistory.indicators.ma.short > ThirdHistory.indicators.ma.short) return
//     if (ForthHistory.indicators.ma.medium > ThirdHistory.indicators.ma.medium) return

//     // traderBoy().send(`
//     //   maAlign ${symbol}
//     //   bigger than atr: ${(lastHistory.indicators.ma.short - lastHistory.indicators.ma.long) > lastHistory.indicators.atr * 2}
//     //   `);

//     if ((lastHistory.indicators.ma.short - lastHistory.indicators.ma.long) < lastHistory.indicators.atr * 1.5) return


//     return "maAlign"

//   } catch (error) {
//     logger.error('Error handling maAlignStrategy:', error);
//     traderBoy().send(`error maAlignStrategy: ${error.toString()}`)
//   }
// }

function isGoldenCross(symbol: string, ma: indicators["ma"], forthPrev: indicators["ma"], atr: number) {
  if (ma.e.medium > ma.sm.long && forthPrev.e.medium < forthPrev.sm.long) return true
  if (
    (ma.e.medium < ma.sm.long && ma.sm.long - ma.e.medium < atr && ma.e.medium - forthPrev.e.medium > atr)
  ) {
    traderBoy().send(` preGolderCross symbol: ${symbol}`);
    return true
  }
  return false
};

export async function movingAverageXStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
  try {



    const [lastHistory, , , ForthHistory] = candlesHistory.slice().reverse()
    const { heiken, indicators: { atr, ma }, kline } = lastHistory

    //* green heiken
    if (heiken.close > heiken.open) {

      //* golden cross accrued
      if (isGoldenCross(symbol, ma, ForthHistory.indicators.ma, atr)) {

        const mediumEmaList = candlesHistory.slice(-50).map(e => e.indicators.ma.e.medium)
        const longEmaList = candlesHistory.slice(-50).map(e => e.indicators.ma.sm.long)

        let largestPoint = 0
        longEmaList.forEach((longEma, i) => {
          largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
        });
        //* filter 1
        if (largestPoint > atr) {

          //* filter 2
          if (ma.e.Short - ma.e.medium < atr * 3.5) {

            const intervalHigh = "30" as const
            const intervalMedium = "5" as const

            await Promise.all([
              GetKlineHistory(intervalHigh, Options(symbol)),
              GetKlineHistory(intervalMedium, Options(symbol)),
            ])


            //* regime check
            const keyHigh = getKey(symbol, intervalHigh)

            const highFrameCandle = coinsMap.get(keyHigh).slice(-1)[0]

            //* high frame atr
            if (highFrameCandle.indicators.atr / highFrameCandle.kline.close >= 0.0075) {
              //* trend
              if (highFrameCandle.indicators?.ma.e.medium < highFrameCandle.indicators?.ma.e.Short) {


                const keyMedium = getKey(symbol, intervalMedium)
                const MediumFrameCandle = coinsMap.get(keyMedium)
                const RsiList = computeRSI_List(MediumFrameCandle.map(e => e.kline.close), 25)
                if (RsiList.find(e => e > 60 || e < 40)) {


                  //! match 
                  return "movingAverageX"
                }
                else traderBoy().send(`
                  RsiList : ${RsiList[RsiList.length - 1]} ${symbol}`);

              }
              else traderBoy().send(`
                  symbol: ${symbol}
                  smma: ${ma.sm.long}
                  medium > short`);

            }
            else traderBoy().send(`
                symbol: ${symbol}
                smma: ${ma.sm.long}
                atr / close < 0.008`);

          }
          else traderBoy().send(`
              : ${symbol}
              kline.close - ma.ema.medium > atr * 4 ${kline.close - ma.e.medium}
              atr ${atr}`);

        }
        else traderBoy().send(`
         ${symbol}
         smma: ${ma.sm.long}
         e: ${ma.e.long}
          atr : ${atr / kline.close * 100}
          largestPoint to price: ${largestPoint / kline.close * 100} `);

      }
    }


    return null

  } catch (error) {
    logger.error('Error handling movingAverageXStrategy:', error);
    traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
  }
}



export async function BreakOutStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
  try {

    const lastHistory = candlesHistory[candlesHistory.length - 1]


    //*green Candle
    // if (lastHistory.kline.close - lastHistory.kline.open <= 0) return
    if (lastHistory.heiken.close - lastHistory.heiken.open <= 0) return



    //*price change
    const priceChangePct = (lastHistory.kline.close - lastHistory.kline.open) / lastHistory.kline.open * 100
    if (priceChangePct < BOT_CONFIG.MIN_PRICE_CHANGE_PCT)
      return



    //*atr spike
    if (!isSpikeSurge(candlesHistory.map(e => e?.indicators?.atr).filter(e => e), "atr"))
      return



    // *volume breakout detection
    if (!isSpikeSurge(candlesHistory.map(e => e.kline.volume), "volume"))
      return





    const [PublicTrade,] = await Promise.all([
      restClient.getPublicTradingHistory({ symbol, category: "spot", limit: 200, }),

    ])





    //* PublicTrade
    const { buyersNum, sellersNum } = getBuyersSellersNum(PublicTrade.result.list)
    // const trendNature = Score.finalScore >= 0.75 ? "continue" : (Score.finalScore <= 0.45 ? "fade" : "neutral")




    traderBoy().send(`
    🚀  BreakOutStrategy: ${symbol},
      buyersNum + sellersNum: ${buyersNum + sellersNum}
      `)



    return "breakOut"

  } catch (error) {
    logger.error('Error handling Kline update:', error);
    await traderBoy().send(`error BreakOutStrategy: ${error.toString()}`)
  }
}



// export async function resistanceBreakStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
//   try {


//     const lastHistory = candlesHistory[candlesHistory.length - 1]
//     const prevHistory = candlesHistory[candlesHistory.length - 2]


//     const highestH = candlesHistory.slice(0, -30).sort((a, b) => b.kline.close - a.kline.close)[0]

//     if (lastHistory.kline.close <= highestH.kline.close) return

//     if (prevHistory.kline.close > highestH.kline.close) return


//     traderBoy().send(`
//     🚀  resistanceBreakStrategy: ${symbol},
//       `)



//     return "breakOut"

//   } catch (error) {
//     logger.error('Error resistanceBreakStrategy:', error);
//     await traderBoy().send(`error resistanceBreakStrategy: ${error.toString()}`)
//   }
// }