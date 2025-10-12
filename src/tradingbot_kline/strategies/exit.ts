import { traderBoy } from "tradingbot_kline/alerts/telegram"
import logger from "tradingbot_kline/logger"
import { investedInstrument } from "tradingbot_kline/trades/risk-manager"
import { ExitTrade } from "tradingbot_kline/trades/trading"
import { CoinMapData } from "tradingbot_kline/types"

export async function RedHeikenExitStrategy(symbol: string, History: CoinMapData[]) {
  try {

    let redCandles = [...History].filter(e => e.heiken).reverse().map(e => e.heiken.open - e.heiken.close > 0 ? e : null)
    redCandles = redCandles.slice(0, redCandles.indexOf(null))
    if (redCandles.length) {
      const d = redCandles[redCandles.length - 1].heiken.open - redCandles[0].heiken.close
      traderBoy().send(`🚀 ~ RedHeikenExitStrategy ~  d: ${d}
        atr: ${History[History.length - redCandles.length].indicators.atr}
        lenght:${redCandles.length}`)
      if (d >= (History[History.length - redCandles.length].indicators.atr || 0))
        await ExitTrade(symbol)
    }

    if (!investedInstrument.brokeEven)
      return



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