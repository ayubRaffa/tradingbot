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

    const entries = Array.from(assetStore.entries())
      .filter(([key, c]) => {
        const i = getInterval(key)
        if (!intervals.includes(i))
          return false
        // if (ZeroTradesAvg(c.slice(-20).map(e => e.k)) >= 0.1)
        //   return false
        // if (!c[c.length - 1].inds.atr)
        //   return false
        return true
        // const priceChangePct = (c[c.length - 1].inds.atr / c[c.length - 1].k.c) * 100
        // return priceChangePct > 10
      })
      .sort((a, b) => IntervalToMinutes(getInterval(b[0])) - IntervalToMinutes(getInterval(a[0])))


    console.info(`entries.length: ${entries.length}`);



    for (const [key, c] of entries) {
      const r = HighATR_Strategy(key, c)
      // await movingAverageX_Strategy(key, c)
      //   || await Er_Strategy(key, c)
      //   || await maSlopStrategy(key, c)
      //   || await Bb_Strategy(key, c)

      if (r) {
        const isBinance = BINANCE_INTERVALS.includes(getInterval(key))
        // traderBoy().send(`match ${r.s} , ${key} `)
        // console.log(r.s, key)

        if (isBinance) TradeAtBinance(key, r.s)
        else TradeAtBybit(key, r.s)
      }

    }



  } catch (error) {
    await traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}

