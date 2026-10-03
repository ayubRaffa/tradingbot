import { BOT_CONFIG } from "config"
import { calculateRSI, getEMA } from "indicators"
import { InstrumentsState, Strategies } from "types"
import { aggregate, getSortDirection, IntervalToMinutes, sumGroups } from "utils"

export const tradeCount = {}
// const m: Record<string, number> = {}
// const mm: Record<string, number> = {}
// const mmm: Record<string, number> = {}
// const mmmm: Record<string, number> = {}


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


    if (candleHistory.length < 200) return []

    const Ks = candleHistory.map((e) => e.k)

    const { c, o } = lastHistory.k


    const multi = Math.max((1440 / 2) / minutes)

    const { c: lowC, o: lowO, v: lowV } = aggregate(Ks.slice(-3 * multi))
    const { c: medC, o: medO, l: medL, h: medH } = aggregate(Ks.slice(-50 * multi, -3 * multi))
    // const { c: highC, o: highO } = aggregate(Ks.slice(-100, -21))
    // const c = sumGroups(Ks.slice(-120), 12)

    if (
      lowO > lowC &&
      !candleHistory.slice(-20 * multi, -3 * multi - 1)
        .find((e) => e.inds?.atr * 9 > (lowO - lowC))
      &&
      medL > lowC
    ) {

      results.push("ssss")
    }

    if (
      lowO > lowC &&
      !candleHistory.slice(-20 * multi, -3 * multi - 1)
        .find((e) => e.inds?.atr * 5 > (lowO - lowC))
      &&
      medL > lowC
    ) {
      const sum = sumGroups(Ks, Math.min(18, 2 * multi))
      const rsi = calculateRSI(sum.map((e) => e.c))
      if (rsi < 25) {
        results.push("rsi")
        return results
      }
    }

    if (minutes >= 240) {
      const agg4 = aggregate(Ks.slice(-20))
      const agg3 = aggregate(Ks.slice(-4))

      if (

        (agg3.c - agg3.o) > lastHistory.inds.atr * 3 &&
        (agg4.c - agg4.o) > lastHistory.inds.atr * 6
        && (c - o) > 0// secondHistory.inds.atr

      )
        results.push("xxxs")


    }



    return results




  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return results

  }
}
