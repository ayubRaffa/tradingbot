import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { wickNoiseByColor, ZeroTradesAvg } from "regime"
import { InstrumentsState, OHLC, Strategies } from "types"
import { getKey } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG

async function LowFrames(name: string, symbol: string, History: InstrumentsState[], results: string[]) {

  results.push(`${name}`)


  const lastHistory = History[History.length - 1]

  await GetBybitKlineHistory({
    interval: "15",//intervals[BACK_TEST_INTERVAL].medium,
    symbols: [symbol],
    UnConfirmed: true,
    maxC: 10,
    limit: 120,
    // omitIndicators: true,
    backTest: {
      History,
      end: lastHistory.k.t,
    }
  })
  const MediumFrameState = assetStore.get(getKey(symbol, "15"))
  const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)

  if (lastMediumFrameCandle.inds.ma.e.s < lastMediumFrameCandle.k.c)
    results.push(`${name}_j`)

  if (lastMediumFrameCandle.inds.ma.e.s > lastMediumFrameCandle.k.c)
    results.push(`${name}_j>`)
  // if (lastMediumFrameCandle.inds.ma.e.s > lastMediumFrameCandle.k.l)
  //   results.push(`${name}_j>l`)
  // if (lastMediumFrameCandle.inds.ma.e.s > lastMediumFrameCandle.k.h)
  //   results.push(`${name}_j>h`)


}

const stableCoins = ["ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]

export async function StrategiesV2(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  const results = []

  if (stableCoins.includes(symbol)) return []
  const threshold = .15
  const threshold2 = .15
  const [lastHistory, secondHistory, third] = candlesHistory.slice(-4).reverse()

  try {
    // if (lastHistory.inds.atr / lastHistory.k.c < 0.005
    // ) return []
    // if (ZeroTradesAvg(candlesHistory.slice(-10).map((e) => e.k)) >= 0.2) {
    //   return []
    // }
    const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o



    const priceChangeProxy = (lastHistory.k.l - lastHistory.k.o) / lastHistory.k.o
    if (!secondHistory.inds) {
      return []
    }

    if ((secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o < -threshold
      && priceChange > threshold / 4
    )
      results.push("maxmin")


    // if (priceChange > threshold) results.push("max")
    // return results

    if (
      Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o > .05
      && (secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o <= -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
      && secondHistory.ha.c < secondHistory.ha.o &&
      third.ha.c < third.ha.o
    )
      results.push("hibrid")


    return results


    // if (lastHistory.inds.atr / lastHistory.k.c < 0.01) return []

    // if (lastHistory.inds.ma.e.mm > lastHistory.inds.ma.e.ll
    //   && secondHistory.inds.ma.e.mm < secondHistory.inds.ma.e.ll
    //   && lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m
    //   && lastHistory.inds.ma.e.m > lastHistory.inds.ma.e.l

    // )
    //   results.push("e")
    // if (lastHistory.inds.ma.e.mm > lastHistory.inds.ma.e.ll
    //   && secondHistory.inds.ma.e.mm < secondHistory.inds.ma.e.ll
    //   && lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m
    //   && lastHistory.inds.ma.e.m > lastHistory.inds.ma.e.l
    //   && lastHistory.ha.c > lastHistory.ha.o
    //   && lastHistory.k.c > lastHistory.k.o


    // )
    //   results.push("ce")




    // return results

    if (
      priceChangeProxy < -threshold2
      && priceChange <= priceChangeProxy * .4
      // && priceChange >= priceChangeProxy * .7
    )
      results.push("Pmin")

    // return results



    // if (Math.abs(priceChange) < secondHistory.inds.atr / secondHistory.k.c * 5) return []


    if (
      priceChange <= -threshold

    ) {



      // if (priceChange <= -threshold &&
      //   secondHistory.ha.c < secondHistory.ha.o &&
      //   third.ha.c < third.ha.o

      // )


      // if (
      //   !candlesHistory.slice(-50, -1).find((e) => e.k.v * 2 >= lastHistory.k.v)
      // )
      //   results.push("min6")

      // if (
      //   !candlesHistory.slice(-50, -1).find((e) => e.k.v * 2 >= lastHistory.k.v)
      //   && secondHistory.ha.c < secondHistory.ha.o &&
      //   third.ha.c < third.ha.o

      // )
      //   results.push("mina6")




      // if (
      //   (lastHistory.k.o - lastHistory.k.c) * 2 < lastHistory.k.c - lastHistory.k.l
      // )
      //   results.push("min1")
      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        results.push("mina1")

    }

    if (
      (Math.abs(priceChange) > secondHistory.inds.atr / secondHistory.k.c * 4.5 &&
        priceChange <= -threshold / 2)
    ) {



      // if (

      //   (lastHistory.k.o - lastHistory.k.c) * 2 < lastHistory.k.c - lastHistory.k.l
      // )
      //   results.push("Amin1")
      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        results.push("Amina1")

    }

    if (
      // priceChange <= -threshold
      // ||
      (Math.abs(priceChange) > secondHistory.inds.atr / secondHistory.k.c * 7 &&
        priceChange <= -threshold / 4)
    ) {



      // if (
      //   (lastHistory.k.o - lastHistory.k.c) * 2 < lastHistory.k.c - lastHistory.k.l
      // )
      //   results.push("Amin1")
      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        results.push("Amina1/4")

    }



    return results

  } catch (error) {

    console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return results
  }
}

