import { traderBoy } from "tradingbot_kline/alerts/telegram"
import logger from "tradingbot_kline/logger"
import { ExitTrade } from "tradingbot_kline/trades/trading"
import { TradeValues } from "tradingbot_kline/trades/types"
import { CoinMapData, Instruments } from "tradingbot_kline/types"

export async function RedHeikenExitStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastCandle = History[History.length - 1]



    if (lastCandle.heiken.close >= lastCandle.heiken.open)
      return

    if (lastCandle.heiken.high - lastCandle.heiken.close < (lastCandle.indicators.atr || 0))
      return

    if (lastCandle.heiken.open - lastCandle.heiken.low >= lastCandle.heiken.high - lastCandle.heiken.close)
      return


    await ExitTrade(symbol)

    return true
  } catch (error) {
    logger.error("🚀 ~ ExitStrategy ~ error:", error)
    await traderBoy().send(error.toString())
  }


}
export async function CloseBelowMaExit(symbol: string, History: CoinMapData[], tradedInstrument: TradeValues) {
  try {

    const lastCandle = History[History.length - 1]


    if (tradedInstrument.brokeEven) return null

    if (lastCandle.kline.close > tradedInstrument.highestPrice * (1 - (tradedInstrument.entryPosition.xPercent / 100)))
      return

    ExitTrade(symbol)

  } catch (error) {
    logger.error("🚀 ~ ExitStrategy ~ error:", error)
    await traderBoy().send(error.toString())
  }


}