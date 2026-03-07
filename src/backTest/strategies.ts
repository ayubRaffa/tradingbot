import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BOT_CONFIG, intervals } from "config"
import { wickNoiseByColor, ZeroTradesAvg } from "regime"
import { InstrumentsState, OHLC, Strategies } from "types"
import { getKey, IntervalToMinutes } from "utils"

const { BACK_TEST_INTERVAL } = BOT_CONFIG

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

  // if (lastMediumFrameCandle.inds.ma.e.s < lastMediumFrameCandle.k.c)
  //   results.push(`${name}_j`)

  // if (lastMediumFrameCandle.inds.ma.e.s > lastMediumFrameCandle.k.c)
  //   results.push(`${name}_j>`)
  // if (lastMediumFrameCandle.inds.ma.e.s > lastMediumFrameCandle.k.l)
  //   results.push(`${name}_j>l`)
  // if (lastMediumFrameCandle.inds.ma.e.s > lastMediumFrameCandle.k.h)
  //   results.push(`${name}_j>h`)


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


  const threshold2 = .15



  const [lastHistory, secondHistory, third] = candlesHistory.slice(-4).reverse()

  try {
    if (!secondHistory.inds) {
      return []
    }

    const priceChange = (lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o



    const priceChangeProxy = (lastHistory.k.l - lastHistory.k.o) / lastHistory.k.o


    // const lh = candlesHistory.slice(-5, -1).map((e) => e.k.h).sort()[0]
    // const ll = candlesHistory.slice(-5, -1).map((e) => e.k.l).sort()[0]
    // const hh = candlesHistory.slice(-5, -1).map((e) => e.k.h).sort().reverse()[0]
    // const hl = candlesHistory.slice(-5, -1).map((e) => e.k.l).sort().reverse()[0]



    if (
      candlesHistory.slice(-3, -1).find((e) => (e.k.c - e.k.o) / e.k.o < -threshold)
      && priceChange > threshold / 4

    )
      results.push("maxminMAX")



    if ((secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o < -threshold
      && priceChange > threshold / 4
    )
      results.push("maxmin")




    if (
      // Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o < .1
      Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o > .05
      && (secondHistory.k.c - secondHistory.k.o) / secondHistory.k.o < -threshold
      && (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
      && secondHistory.ha.c < secondHistory.ha.o &&
      third.ha.c < third.ha.o
    )
      results.push("hibrid")








    if (
      priceChangeProxy < -threshold2
      && priceChange <= priceChangeProxy * .4
      // && priceChange >= priceChangeProxy * .7
    )
      results.push("Pmin")




    // if (Math.abs(priceChange) < secondHistory.inds.atr / secondHistory.k.c * 5) return []


    if (
      priceChange <= -threshold

    ) {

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

      if (
        (lastHistory.k.o - lastHistory.k.c) * 1 < lastHistory.k.c - lastHistory.k.l
        && secondHistory.ha.c < secondHistory.ha.o &&
        third.ha.c < third.ha.o
      )
        results.push("Amina1")

    }

    if (
      (Math.abs(priceChange) > secondHistory.inds.atr / secondHistory.k.c * 7 &&
        priceChange <= -threshold / 4)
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

