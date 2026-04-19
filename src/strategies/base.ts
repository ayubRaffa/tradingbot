import { GetBinanceKlineHistory } from "trades/binance/api"
import { GetBybitKlineHistory } from "trades/bybit/api"
import { assetStore } from "candles_Process"
import { BINANCE_INTERVALS, intervals } from "config"
import { InstrumentsState, strategyReturn } from "types"
import { getKey, getKeySects } from "utils"
import { traderBoy } from "alerts/telegram"



// let FilterOnePassed = 0
// const FilterTwoPassed = 0
// const FilterThreePassed = 0



export async function HTF(key: string): Promise<InstrumentsState> {
  // FilterOnePassed++
  const { interval, symbol } = getKeySects(key)

  const { high } = intervals[interval]

  const highKey = getKey(symbol, high)

  if (assetStore.has(highKey))
    return assetStore.get(highKey).slice(-1)[0]


  const isBinance = BINANCE_INTERVALS.includes(interval)


  const options = {
    symbols: [symbol],
    interval: high,
    UnConfirmed: true,
    limit: 100,
    // omitIndicators: true,
    tag: "temp",
    // debug: true
  }


  try {
    if (isBinance) await GetBinanceKlineHistory(options)
    else await GetBybitKlineHistory(options)

    const [lastHighFrameCandle] = assetStore
      .get(getKey(symbol, high, "temp"))
      .slice(-1)
    assetStore.delete(getKey(symbol, high, "temp"))

    if (!lastHighFrameCandle) {
      await traderBoy().send(`
        lastHighFrameCandle undefined
        ${key}
        high ${high}
        `)
    }

    return lastHighFrameCandle

  } catch (error) {

    await traderBoy().send(`
        ${key}
        error:${error?.message}
        ${options}
        `)
  }

}

export async function LTFConfirm(name: string, key: string): Promise<strategyReturn> {
  // FilterOnePassed++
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