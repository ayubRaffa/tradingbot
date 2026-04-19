import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BOT_CONFIG } from "config"
import { InstrumentsState, OHLC, OHLCT, Strategies } from "types"
import { getKey, IntervalToMinutes } from "utils"
import { GetBinanceKlineHistory } from "trades/binance/api"



async function LowFrames(name: string, symbol: string, History: InstrumentsState[], results: string[]) {

  results.push(`${name}`)


  const lastHistory = History[History.length - 1]

  await GetBybitKlineHistory({
    interval: "15",//intervals[BACK_TEST_INTERVAL].medium,
    symbols: [symbol],
    UnConfirmed: true,
    limit: 120,
    // omitIndicators: true,
    backTest: {
      History,
      end: lastHistory.k.t,
    }
  })
  const MediumFrameState = assetStore.get(getKey(symbol, "15"))
  const [prevMediumFrameCandle, lastMediumFrameCandle] = MediumFrameState.slice(-2)


  // if (!MediumFrameState.slice(-4, -1).find((e) => e.k.v > lastMediumFrameCandle.k.v))
  //   results.push(`${name}_j>h`)
  // else results.push(`${name}_j`)

  if ((lastMediumFrameCandle.k.c - lastMediumFrameCandle.k.o) / lastMediumFrameCandle.k.o < 0)
    results.push(`${name}_jd`)
  else results.push(`${name}_s`)

}

async function HFrames(name: string, symbol: string, History: InstrumentsState[], results: string[]) {

  results.push(`${name}`)

  const lastHistory = History[History.length - 1]

  await GetBinanceKlineHistory({
    interval: "2h",//intervals[BACK_TEST_INTERVAL].medium,
    symbols: [symbol],
    UnConfirmed: true,
    limit: 120,
    // omitIndicators: true,
    backTest: {
      mutateKline: true,
      History,
      end: lastHistory.k.t,
    }
  })
  const MediumFrameState = assetStore.get(getKey(symbol, "2h"))
  const [lastMediumFrameCandle] = MediumFrameState.slice(-1)



  if ((lastMediumFrameCandle.inds.ma.e.s < lastMediumFrameCandle.inds.ma.e.m))
    results.push(`${name}_sm`)
  else results.push(`${name}_else_sm`)




}

const stableCoins = ["ZECUSDT", "RLUSDUSDT", "USDDUSDT", "USDTBUSDT", "DAIUSDT", "USDCUSDT", "USDEUSDT", "BUSDT", "PYUSDT", "GUSDT", "FDUSDT", "TUSDT", "USTCUSDT"]

export async function StrategiesV2(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"][]> {
  if (stableCoins.includes(symbol)) return []

  const results = []

  const minutes = IntervalToMinutes(BOT_CONFIG.BACK_TEST_INTERVAL)

  const threshold =
    minutes <= 60
      ? .12
      : minutes < 720
        ? .18
        : .25


  const threshold2 = .35



  const [lastHistory, secondHistory, third] = candlesHistory.slice(-4).reverse()

  try {

    if (!third.inds || !lastHistory.k.c || !lastHistory.inds.atr)
      return []


    const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o



    const priceChangeProxy = (lastHistory.k.l - lastHistory.k.o) / lastHistory.k.o

    // if (
    //   // lastHistory.inds.atr / lastHistory.k.c > .01 ||
    //   lastHistory.inds.atr / lastHistory.k.o < .004
    // )
    //   return []





    // if (lastHistory.inds.ma.ka.l > lastHistory.inds.ma.ka.m
    //   && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l
    // )
    //   results.push("km1")

    // if (lastHistory.inds.ma.ka.l > lastHistory.inds.ma.ka.m
    //   && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.ma.ka.l - lastHistory.inds.ma.ka.m > lastHistory.inds.atr / 50

    // )
    //   results.push("km50")

    // if (lastHistory.inds.ma.ka.l > lastHistory.inds.ma.ka.m
    //   && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.ma.ka.l - lastHistory.inds.ma.ka.m > lastHistory.inds.atr / 40
    // )
    //   results.push("km40")

    // if (lastHistory.inds.ma.ka.l > lastHistory.inds.ma.ka.m
    //   && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l
    //   && lastHistory.inds.ma.ka.l - lastHistory.inds.ma.ka.m > lastHistory.inds.atr / 10
    // )
    //   results.push("km20")



    // if (lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.l < secondHistory.inds.ma.ka.m
    // )
    //   results.push("km1-")

    // if (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.l > secondHistory.inds.ma.ka.s
    // )
    //   results.push("km2")
    // if (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
    //   && secondHistory.inds.ma.ka.l < secondHistory.inds.ma.ka.s
    // )
    //   results.push("km2-")

    // if (lastHistory.inds.ma.ka.m > lastHistory.inds.ma.ka.s
    //   && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m
    // )
    //   results.push("km3")
    // if (lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.s
    //   && secondHistory.inds.ma.ka.s < secondHistory.inds.ma.ka.m
    // )
    //   results.push("km3-")






    // const lh = candlesHistory.slice(-5, -1).map((e) => e.k.h).sort()[0]
    // const ll = candlesHistory.slice(-5, -1).map((e) => e.k.l).sort()[0]
    // const hh = candlesHistory.slice(-5, -1).map((e) => e.k.h).sort().reverse()[0]
    // const hl = candlesHistory.slice(-5, -1).map((e) => e.k.l).sort().reverse()[0]

    // if (
    //   // Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o < .1
    //   Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o > .05
    //   && (secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o < -threshold
    //   && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
    //   && secondHistory.ha.c < secondHistory.ha.o &&
    //   third.ha.c < third.ha.o
    // )
    //   results.push("hibrid")


    if (
      priceChange < -threshold / 5 &&
      !candlesHistory.slice(-150, -1).find((e) => priceChange > -(Math.abs(e.k.c - e.k.o) / e.k.o) * 5)
    )
      results.push("mmm")

    return results
    // if (
    //   candlesHistory.slice(-3, -1).find((e) => (e.k.c - e.k.o) / e.k.o < -threshold)
    //   && priceChange > threshold / 4

    // )
    //   results.push("maxminMAX")

    if (
      priceChangeProxy < -threshold2
      && priceChange <= priceChangeProxy * .4
      // && priceChange >= priceChangeProxy * .7
    )
      results.push("Pmin")
    const priceChangeMax = (lastHistory.k.c - Math.max(secondHistory.k.o, lastHistory.k.o)) / Math.max(secondHistory.k.o, lastHistory.k.o)


    if (
      priceChangeMax <= -threshold
    ) {

      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        results.push("mina1")

    }

    if (
      (Math.abs(priceChangeMax) > secondHistory.inds.atr / secondHistory.k.c * 4.5 &&
        priceChangeMax <= -threshold / 2)
    ) {

      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        results.push("Amina1")

    }

    if (
      (Math.abs(priceChangeMax) > secondHistory.inds.atr / secondHistory.k.c * 7 &&
        priceChangeMax <= -threshold / 4)
    ) {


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

