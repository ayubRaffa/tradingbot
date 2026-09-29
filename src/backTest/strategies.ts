import { BOT_CONFIG } from "config"
import { getEMA } from "indicators"
import { InstrumentsState, Strategies } from "types"
import { aggregate, getSortDirection, IntervalToMinutes } from "utils"

export const tradeCount = {}
const m: Record<string, number> = {}
const mm: Record<string, number> = {}
const mmm: Record<string, number> = {}
const mmmm: Record<string, number> = {}


const blackList = ["BTTCUSDT", "MOVEUSDT", "FUSDUSDT", "USDPUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]
const whitelist = ["BTCUSDT", "ETHUSDT", "XRPUSDT", "SOLUSDT", "BNBUSDT", "DOGEUSDT", "ONGUSDT",
  "SUIUSDT", "TRXUSDT", "PUMPUSDT", "PEPEUSDT", "BMTUSDT", "SNDKBUSDT", "ZECUSDT", "TRUMPUSDT", "ENAUSDT", "TUTUSDT",
  "UUSDT", "PYTHUSDT", "LINKUSDT", "ADAUSDT", "LTCUSDT", "NEARUSDT", "XAUTUSDT", "TAOUSDT", "WLDUSDT",
  "PENGUUSDT", "BICOUSDT", "CRCLBUSDT", "AAVEUSDT", "XPLUSDT", "FDUSDUSDT", "XLMUSDT", "POLUSDT",
  "UNIUSDT", "EDENUSDT", "ZROUSDT", "EURIUSDT", "PORTALUSDT", "EURUSDT", "PAXGUSDT", "PROMUSDT", "SPCXBUSDT",
  "AVAXUSDT", "ONTUSDT", "HBARUSDT", "FETUSDT", "FFUSDT", "GRAMUSDT" /* */]
export async function StrategiesV2(symbol: string, candleHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  if (blackList.includes(symbol)) return []
  // if (!whitelist.includes(symbol)) return []



  const results = []

  const minutes = IntervalToMinutes(BOT_CONFIG.BACK_TEST_INTERVAL)

  const threshold =
    minutes <= 60
      ? .05
      : minutes <= 240
        ? .2
        : .25

  const [lastHistory, secondHistory, third] = candleHistory.slice(-4).reverse()




  try {



    if (!third.inds || !lastHistory.k.c || !lastHistory.inds.atr)
      return []



    const Ks = candleHistory.map((e) => e.k)



    // const slice = Ks.slice(-4)
    // const slice2 = Ks.slice(-30, -6)
    // const slice3 = candleHistory.slice(-200, -31).map((e) => e.k)

    const { c: lowC, o: lowO } = aggregate(Ks.slice(-3))
    const { c: medC, o: medO, l: medL } = aggregate(Ks.slice(-50, -3))
    // const { c: highC, o: highO } = aggregate(Ks.slice(-100, -21))


    if (
      lowO > lowC &&
      !candleHistory.slice(-10, -5)
        .find((e) => e.inds.atr * 5 > (lowO - lowC))
      &&
      medL > lowC /*&&
      lastHistory.k.o > lastHistory.k.c */
    )
      results.push("bs")

    if (
      lowO > lowC &&
      !candleHistory.slice(-10, -5)
        .find((e) => e.inds.atr * 4 > (lowO - lowC)) &&
      medL > lowC


    )
      results.push("bcw")



    return results




  } catch (error) {

    console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return results

  }
}

