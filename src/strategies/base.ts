import { GetKlineHistory } from "bybit/api"
import { assetStore } from "candles_Process"
import { intervals } from "config"
import { InstrumentsState } from "types"
import { getKey, getKeySects } from "utils"



export async function HTFConfirm(name: string, key: string, lastHistory: InstrumentsState) {


  const { interval, symbol } = getKeySects(key)


  const { medium } = intervals[interval]
  await GetKlineHistory({
    symbols: [symbol],
    interval: medium,
    UnConfirmed: true,
    limit: 10,
    omitIndicators: true,
    tag: "temp",
    // debug: true
  })
  const [lastMediumFrameCandle] = assetStore
    .get(getKey(symbol, medium, "temp"))
    .slice(-1)
  assetStore.delete(getKey(symbol, medium, "temp"))

  // if (lastHistory.k.t - lastMediumFrameCandle.k.t < 1000 * 60 * 10 * +interval) {
  //   lastMediumFrameCandle.k.c = Math.max(prevMediumFrameCandle.k.c, lastMediumFrameCandle.k.c)
  //   lastMediumFrameCandle.k.o = Math.min(lastMediumFrameCandle.k.o, prevMediumFrameCandle.k.o)
  // }

  if (
    lastMediumFrameCandle.k.c > lastMediumFrameCandle.k.o &&
    lastMediumFrameCandle.ha.c > lastMediumFrameCandle.ha.o
  ) {


    const { high } = intervals[interval]
    await GetKlineHistory({
      symbols: [symbol],
      interval: high,
      UnConfirmed: true,
      limit: 10,
      omitIndicators: true,
      tag: "temp"
    })
    const [lastHighFrameCandle] = assetStore
      .get(getKey(symbol, high, "temp"))
      .slice(-1)
    assetStore.delete(getKey(symbol, high, "temp"))

    if (
      lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
      lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4)
      return `${name}_H4`
    // if (
    //   lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
    //   lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5)
    //   return `${name}_H5`



  }
  return null

}