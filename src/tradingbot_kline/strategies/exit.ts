import { traderBoy } from "tradingbot_kline/alerts/telegram"
import logger from "tradingbot_kline/logger"
import { ExitTrade } from "tradingbot_kline/trades/trading"
import { CoinMapData } from "tradingbot_kline/types"

export async function RedHeikenExitStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastCandle = History[History.length - 1]



    if ((lastCandle.heiken.open - lastCandle.heiken.close) / lastCandle.heiken.close > 0.002) {
      await ExitTrade(symbol)
    }



    return true
  } catch (error) {
    logger.error("🚀 ~ ExitStrategy ~ error:", error)
    await traderBoy().send(error.toString())
  }


}
export async function candleBreakOutTPStrategy(symbol: string, History: CoinMapData[]) {
  try {

    const lastCandle = History[History.length - 1]


    if (lastCandle.heiken.close <= lastCandle.heiken.open) {
      await ExitTrade(symbol)
    }



    return true
  } catch (error) {
    logger.error("🚀 ~ ExitStrategy ~ error:", error)
    await traderBoy().send(error.toString())
  }


}