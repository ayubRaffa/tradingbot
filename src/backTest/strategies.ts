import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BOT_CONFIG } from "config"
import { InstrumentsState, OHLC, OHLCT, Strategies } from "types"
import { getKey, IntervalToMinutes } from "utils"
import { GetBinanceKlineHistory } from "trades/binance/api"

export const tradeCount = [0, 0]


const stableCoins = ["ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]

export async function StrategiesV2(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  if (stableCoins.includes(symbol)) return []



  const results = []

  const minutes = IntervalToMinutes(BOT_CONFIG.BACK_TEST_INTERVAL)

  const threshold =
    minutes <= 1
      ? 15
      : minutes <= 15
        ? 15
        : 15

  const [lastHistory, secondHistory, third] = candlesHistory.slice(-4).reverse()


  try {



    if (!third.inds || !lastHistory.k.c || !lastHistory.inds.atr)
      return []


    const { c, o } = lastHistory.k
    const priceChange = (c - o) / o




    // if (
    //   secondHistory.inds.atr / secondHistory.k.c > .002 &&
    //   (c - o) < -secondHistory.inds.atr * 15) {
    //   tradeCount[0]++
    //   results.push("atr-second" + threshold)
    // }



    if (
      secondHistory.inds.atr / secondHistory.k.c > .0005 &&
      (c - o) < -secondHistory.inds.atr * 20) {
      tradeCount[1]++
      results.push("atr-last" + threshold)
    }

    if (
      secondHistory.inds.atr / secondHistory.k.c > .001 &&
      (c - o) < -secondHistory.inds.atr * 10) {
      tradeCount[0]++
      results.push("atr-" + threshold)
    }


    // if ((c - o) < -secondHistory.inds.atr28 * threshold)
    //   results.push("art28-" + threshold)



    return results


  } catch (error) {

    console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return []
  }
}

