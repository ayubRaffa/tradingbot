import { Strategies } from "tradingbot_kline/trades/types"
import { traderBoy } from "../alerts/telegram"
import { GetKlineHistory, restClient } from "../api-client"
import { coinsMap } from "../candles_Process"
// import { isVolumeSurge } from "./indicators"
import logger from "../logger"
import { CoinMapData, indicators } from "../types"
import { getKey } from "../utils"
import { computeRSI_List, computeStochRSI_Last, isSpikeSurge } from "tradingbot_kline/indicators"
import { BOT_CONFIG } from "tradingbot_kline/config"
import { getBuyersSellersNum } from "tradingbot_kline/Handlers"

const Options = (symbol: string) => ({ symbols: [symbol], UnConfirmed: true, limit: 200, debug: true })


function isGoldenCross(symbol: string, ma: indicators["ma"], forthPrev: indicators["ma"], atr: number) {
  if (ma.e.medium >= ma.sm.long && forthPrev.e.medium < forthPrev.sm.long) return true
  if (
    (ma.e.medium < ma.sm.long && ma.sm.long - ma.e.medium < atr && ma.e.medium - forthPrev.e.medium > atr * 0.5)
  ) {
    traderBoy().send(` preGolderCross symbol: ${symbol}`);
    return true
  }
  return false
};

export async function movingAverageXStrategy(symbol: string, candlesHistory: CoinMapData[]): Promise<Strategies["name"]> {
  try {



    const [lastHistory, , , , fifthHistory] = candlesHistory.slice().reverse()
    const { heiken, indicators: { atr, ma }, kline } = lastHistory

    //* green heiken
    // eslint-disable-next-line no-constant-condition
    if (true/* heiken.close > heiken.open */) {

      //* golden cross accrued
      if (isGoldenCross(symbol, ma, fifthHistory.indicators.ma, atr)) {

        const mediumEmaList = candlesHistory.slice(-50).map(e => e.indicators.ma.e.medium)
        const longEmaList = candlesHistory.slice(-50).map(e => e.indicators.ma.sm.long)

        let largestPoint = 0
        longEmaList.forEach((longEma, i) => {
          largestPoint = Math.max(Math.abs(longEma - mediumEmaList[i]), largestPoint)
        });

        //* filter 1
        if (largestPoint > atr) {

          //* filter 2
          if (kline.close - ma.e.medium < atr * 5) {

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
              if (highFrameCandle.indicators?.trend === "bullish") {


                const keyMedium = getKey(symbol, intervalMedium)
                const MediumFrameCandleCloses = coinsMap.get(keyMedium).map(e => e.kline.close)

                const RsiList = computeRSI_List(MediumFrameCandleCloses, 25)
                const mediumStockRsi = computeStochRSI_Last(MediumFrameCandleCloses, RsiList, 14, 30)

                if (RsiList.find(e => e > 60 || e < 40)) {

                  if (mediumStockRsi.signal === "bullish") {

                    traderBoy().send(`
                      ${symbol}
                      rsi : ${RsiList[RsiList.length - 1]}
                      mediumStockRsi: ${JSON.stringify(mediumStockRsi)}:
                      `);

                    //! match 
                    return "movingAverageX"




                  }
                  else traderBoy().send(`
                    mediumStockRsi : ${JSON.stringify(mediumStockRsi)} ${symbol}`);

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

