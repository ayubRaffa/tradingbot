import { BOT_CONFIG } from "config"
import { InstrumentsState, Strategies } from "types"
import { aggregate, getSortDirection, IntervalToMinutes } from "utils"

export const tradeCount = {}
const m: Record<string, number> = {}


const stableCoins = ["USDPUSDT", "ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]
const whitelist = ["BTCUSDT", "ETHUSDT", "XRPUSDT", "SOLUSDT", "ZECUSDT", "BNBUSDT", "DOGEUSDT", "ONGUSDT",
  "SUIUSDT", "TRXUSDT", "PUMPUSDT", "PEPEUSDT", "BMTUSDT", "SNDKBUSDT", "TRUMPUSDT", "ENAUSDT", "TUTUSDT",
  "UUSDT", "PYTHUSDT", "LINKUSDT", "ADAUSDT", "LTCUSDT", "NEARUSDT", "XAUTUSDT", "TAOUSDT", "WLDUSDT",
  "PENGUUSDT", "BICOUSDT", "CRCLBUSDT", "AAVEUSDT", "XPLUSDT", "FDUSDUSDT", "XLMUSDT", "POLUSDT",
  "UNIUSDT", "EDENUSDT", "ZROUSDT", "EURIUSDT", "PORTALUSDT", "EURUSDT", "PAXGUSDT", "PROMUSDT", "SPCXBUSDT",
  "AVAXUSDT", "ONTUSDT", "HBARUSDT", "FETUSDT", "FFUSDT", "GRAMUSDT"/* */]
export async function StrategiesV2(symbol: string, candleHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  if (stableCoins.includes(symbol)) return []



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


    const { c, o, l, h, t, v } = lastHistory.k

    const priceChange = (c - o) / o

    if (symbol === "BTTCUSDT") return []
    if (symbol === "MOVEUSDT") return []

    if (!whitelist.includes(symbol)) return []
    if (stableCoins.includes(symbol)) return []

    // const aa = candleHistory.slice(-300, -2).filter((e) => e.k.l < secondHistory.k.l)
    // const bb = candleHistory.slice(-200, -5).filter((e) => e.k.h > secondHistory.k.c)

    // const cc = candleHistory.slice(-300).sort((a, b) => a.k.h - b.k.h)
    // const dd = candleHistory.slice(-500, -3).sort((b, a) => a.k.h - b.k.h)


    // if (
    //   cc?.length &&
    //   cc[0]?.k.t + 1000 * 60 * 400 * minutes < t &&
    //   third.k.c < cc[0]?.k.l &&
    //   secondHistory.k.c > cc[0]?.k.l &&
    //   priceChange > 0
    //   // lastHistory.inds.atr / c > 0.0001
    // ) {
    //   results.push("dess <")
    // }
    // if (
    //   cc?.length &&
    //   c === cc[0].k.c &&
    //   cc[1]?.k.t + 1000 * 60 * 250 * minutes < t &&
    //   priceChange > 0
    //   // lastHistory.inds.atr / c > 0.0001
    // ) {
    //   results.push(" <")
    // }



    // if (
    //   // aa?.length > 60 &&
    //   // !aa.find((e) => e.k.l - third.k.c > third.inds.atr) &&
    //   // secondHistory.k.c > third.k.c &&
    //   !candleHistory.slice(-50, -1).find((e) => Math.abs(e.k.c - e.k.o) * 1.5 > Math.abs(c - o))
    //   && priceChange < -0.1
    // )
    //   results.push(" -<>")




    // // console.log(symbol)

    // if (priceChange < -.25) {
    //   console.log(symbol)
    //   results.push("A")
    // }





    // if (
    //   aa?.length < 10 &&
    //   aa?.length > 2 &&
    //   !aa.find((e) => Math.abs(e.k.l - c) * 3 < lastHistory.inds.atr) &&
    //   lastHistory.inds.atr / c > 0.03
    // )
    //   results.push(" length")


    // if (
    //   !aa.find((e) => -(e.k.l - secondHistory.k.c) < secondHistory.inds.atr) &&
    //   lastHistory.inds.atr / c > 0.01 &&
    //   (c - o) / o > 0
    // )
    //   results.push(" l")

    // if (
    //   !bb.find((e) => -(e.k.h - c) < lastHistory.inds.atr) &&
    //   lastHistory.inds.atr / c > 0.01
    //   &&
    //   (c - o) / o > 0
    // )
    //   results.push(" h")



    // if (
    //   secondHistory.inds.atr / secondHistory.k.c > .0005 &&
    //   (c - o) < -secondHistory.inds.atr * 10) {
    //   results.push("atr-last" + threshold)
    // }

    // if (
    //   secondHistory.inds.atr / secondHistory.k.c > .001 &&
    //   (c - o) < -secondHistory.inds.atr * 5) {
    //   results.push("atr-" + threshold)
    // }






    // if ((c - o) > secondHistory.inds.atr * 4 &&
    //   getSortDirection(candleHistory.slice(-5, -1).map((e) => e.k.c)) === "ascending"
    // ) {
    //   // console.log(symbol)
    //   results.push("ass >")
    // }

    // if (
    //   (c - o) < -secondHistory.inds.atr &&
    //   !candleHistory.slice(-5, -1).find((e) => Math.abs(e.k.c - e.k.o) * 1.5 > -(c - o))
    //   &&
    //   getSortDirection(candleHistory.slice(-5).map((e) => e.k.c)) === "descending"
    // ) {
    //   // console.log(symbol)
    //   results.push("dess >")
    // }


    const slice = candleHistory.slice(-150).map((e) => e.k)

    // const agg = aggregate(slice.slice(-2))
    // {
    //   if ((agg.c - agg.o) / agg.o < -.2)
    //     results.push("agg")

    // }

    // const agg2 = aggregate(slice.slice(-4))

    // if ((agg2.c - agg2.o) / agg2.o < -.2) {
    //   results.push("agg2")

    // }


    const agg2 = aggregate(slice.slice(-200))
    const agg = aggregate(slice.slice(-40))
    // const agg0 = aggregate(slice.slice(-10))



    if (
      (agg.c - agg.o) > secondHistory.inds.atr * 8 &&
      (agg2.c - agg2.o) > secondHistory.inds.atr * 12
      && (c - o) > 0
    ) {
      results.push("agg2")
    }


    // if ((agg10.c - agg10.o) / agg10.o < -.2) {
    //   results.push("agg10@" + (agg10.c - agg10.o))

    // }
    // if (
    //   !candleHistory.slice(-50, -1).find((e) => Math.abs(e.k.c - e.k.o) * 1.5 > Math.abs(c - o))
    //   && (c - o) / o < -0.08
    // )
    //   results.push("6")


    // if ((c - o) < -secondHistory.inds.atr &&
    //   priceChange < -.1 &&
    //   !candleHistory.slice(-5, -1).find((e) => Math.abs(e.k.c - e.k.o) * 2 > -(c - o))
    //   &&
    //   getSortDirection(candleHistory.slice(-5).map((e) => e.k.c)) === "descending"
    // ) {
    //   results.push("5")


    // }





    // if (
    //   (c - o) / o < -.1 &&
    //   // (c - o) > -secondHistory.inds.atr &&
    //   candleHistory.slice(-50, -1).filter((e) => Math.abs(e.k.c) > Math.abs(c)).length > 50 - 2
    // )
    //   results.push("4s")



    // if (
    //   (c - o) / o < -.1 &&
    //   candleHistory.slice(-25, -1).filter((e) => Math.abs(e.k.c) < Math.abs(c)).length > 25 - 5
    // )
    //   results.push("2")

    // if (
    //   (c - o) / o < -.1 &&
    //   candleHistory.slice(-20, -1).filter((e) => Math.abs(e.k.c - e.k.o) < Math.abs(c - o)).length > 20 - 2
    // )
    //   results.push("1")


    return results


  } catch (error) {

    console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return []
  }
}

