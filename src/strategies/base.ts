import { GetBinanceKlineHistory } from "trades/binance/api"
import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BINANCE_INTERVALS, intervals } from "config"
import { InstrumentsState, strategyReturn } from "types"
import { getKey, getKeySects } from "utils"



let FilterOnePassed = 0
let FilterTwoPassed = 0
let FilterThreePassed = 0

// setInterval(() => {
//   console.table([FilterOnePassed, FilterTwoPassed, FilterThreePassed])
// }, 1000 * 60 * 10);

export async function HTFConfirm(name: string, key: string, lastHistory: InstrumentsState): Promise<strategyReturn> {
  FilterOnePassed++
  const { interval, symbol } = getKeySects(key)

  const isBinance = BINANCE_INTERVALS.includes(interval)

  const { medium } = intervals[interval]
  let options = {
    symbols: [symbol],
    interval: medium,
    UnConfirmed: true,
    limit: 10,
    omitIndicators: true,
    tag: "temp",
    // debug: true
  }
  if (isBinance) await GetBinanceKlineHistory(options)
  else await GetBybitKlineHistory(options)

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

    FilterTwoPassed++

    const { high } = intervals[interval]
    options = {
      symbols: [symbol],
      interval: high,
      UnConfirmed: true,
      limit: 10,
      omitIndicators: true,
      tag: "temp"
    }

    if (isBinance) await GetBinanceKlineHistory(options)
    else await GetBybitKlineHistory(options)

    const [lastHighFrameCandle] = assetStore
      .get(getKey(symbol, high, "temp"))
      .slice(-1)
    assetStore.delete(getKey(symbol, high, "temp"))

    if (
      lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
      lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 4) {
      FilterThreePassed++
      return { s: `${name}_H4` }
    }
    // if (
    //   lastHighFrameCandle.ha.c > lastHighFrameCandle.ha.o &&
    //   lastHighFrameCandle.ha.c > lastHistory.k.c + lastHistory.inds.atr * 5)
    //   return `${name}_H5`



  }
  return null

}
export async function LTFConfirm(name: string, key: string): Promise<strategyReturn> {
  FilterOnePassed++
  const { interval, symbol } = getKeySects(key)

  const isBinance = BINANCE_INTERVALS.includes(interval)

  const { medium } = intervals[interval]
  const options = {
    symbols: [symbol],
    interval: medium,
    UnConfirmed: true,
    limit: 50,
    // omitIndicators: true,
    tag: "temp",
    // debug: true
  }
  if (isBinance) await GetBinanceKlineHistory(options)
  else await GetBybitKlineHistory(options)

  const [lastMediumFrameCandle] = assetStore
    .get(getKey(symbol, medium, "temp"))
    .slice(-1)
  assetStore.delete(getKey(symbol, medium, "temp"))




  return null

}