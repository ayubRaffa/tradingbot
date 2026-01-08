import { getInterval, getSymbol } from './utils';
import { TradeAtBybit } from './bybit/trades/trading';
import { traderBoy } from './alerts/telegram';
import { movingAverageX_Strategy } from 'strategies/ma';
import { Er_Strategy } from 'strategies/er';
import { maSlopStrategy } from 'strategies/maSlop';
import { Bb_Strategy } from 'strategies/bb';
import { assetStore } from 'candles_Process';
import { TradeAtBinance } from 'binance/trades/trading';
import { BINANCE_INTERVALS } from 'config';
import { erLl_Strategy } from 'strategies/erLong';


// const Candidates: { str: Strategies["name"], key: string }[] = []

export async function AnalyzeKline(intervals: string[]) {
  console.log("🚀 ~ AnalyzeKline ~ intervals:", intervals)
  try {

    const entries = Array.from(assetStore.entries())
      .filter(([key, c]) => {
        if (!intervals.includes(getInterval(key)))
          return false
        // if (ZeroTradesAvg(c.map(e => e.k), 14) >= 8 / 10)
        //   return false
        if (!c[c.length - 1].inds.atr)
          return false
        const priceChangePct = (c[c.length - 1].inds.atr / c[c.length - 1].k.c) * 100
        return priceChangePct > 0.05
      })


    console.info(`entries.length: ${entries.length} `);


    for (const [key, c] of entries) {
      const r = await erLl_Strategy(key, c)
      // await movingAverageX_Strategy(key, c)
      //   || await Er_Strategy(key, c)
      //   || await maSlopStrategy(key, c)
      //   || await Bb_Strategy(key, c)

      if (r) {
        // Candidates.push({ str: s, key });
        const isBinance = BINANCE_INTERVALS.includes(getInterval(key))
        traderBoy().send(`match ${r.s} , ${key} `)
        console.log(r.s, key)

        if (isBinance) TradeAtBinance(key, r.s, r.HTF_atr)
        else TradeAtBybit(key, r.s, r.HTF_atr)
      }

    }
    // if (Candidates.length)
    //   for (let i = 0; i < Candidates.length; i++) {
    //     const c = Candidates[i]
    //     if (BINANCE_INTERVALS.includes(getInterval(c.key)))
    //       await TradeAtBinance(c.key, c.str)
    //     else await TradeAtBybit(c.key, c.str)
    //   }

    // Candidates.length = 0


  } catch (error) {
    await traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}

