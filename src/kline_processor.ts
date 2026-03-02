import { getInterval, IntervalToMinutes } from './utils';
import { TradeAtBybit } from './trades/bybit/trading';
import { traderBoy } from './alerts/telegram';
import { assetStore } from 'candles_Process';
import { BINANCE_INTERVALS } from 'config';
import { HighATR_Strategy } from 'strategies/highAtr';
import { TradeAtBinance } from 'trades/binance/trading';
import { supRes_Strategy } from 'strategies/supRes';


// const Candidates: { str: Strategies["name"], key: string }[] = []

export async function AnalyzeKline(intervals: string[]) {
  console.log("🚀 ~ AnalyzeKline ~ intervals:", intervals)
  try {

    // const entries = Array.from(assetStore.entries())
    //   .filter(([key, c]) => {
    //     const i = getInterval(key)
    //     console.log("key", key)
    //     console.log("caqndle.length", c.length)
    //     console.log("c.reverse()[0]", c.reverse()[0])
    //     console.log("c.reverse()[1]", c.reverse()[1])

    //     return intervals.includes(i)
    //   })
    // .sort((a, b) => IntervalToMinutes(getInterval(b[0])) - IntervalToMinutes(getInterval(a[0])))

    const keysIterator = assetStore.keys();


    const keysArray = Array.from(keysIterator).filter((key) => {
      const i = getInterval(key)
      return intervals.includes(i)
    })

    console.log("🚀 ~ keysArray.length:", keysArray.length)


    keysArray.forEach(key => {
      const c = assetStore.get(key)
      console.log(c[c.length - 1])
      console.log(c[c.length - 2])
      const match = HighATR_Strategy(key, c)

      if (match) {
        const isBinance = BINANCE_INTERVALS.includes(getInterval(key))
        traderBoy().send(`match ${match.s} , ${key} `)
        // console.log(match.s, key)

        if (isBinance) TradeAtBinance(key, match.s, match.r)
        else TradeAtBybit(key, match.s, match.r)
      }

    });




  } catch (error) {
    await traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}

