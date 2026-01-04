import { getInterval } from './utils';
import { TradeAtBybit } from './bybit/trades/trading';
import { traderBoy } from './alerts/telegram';
import { Strategies } from 'bybit/trades/types';
import { exchanges } from './types';
import { movingAverageX_Strategy } from 'strategies/ma';
import { Er_Strategy } from 'strategies/er';
import { maSlopStrategy } from 'strategies/maSlop';
import { Bb_Strategy } from 'strategies/bb';
import { assetStore } from 'candles_Process';
import { TradeAtBinance } from 'binance/trades/trading';


const Candidates: { str: Strategies["name"], key: string }[] = []

export async function AnalyzeKline(intervals: string[], exchange: exchanges) {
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
        return priceChangePct > 0.00005
      })


    console.info(`entries.length: ${entries.length} `);


    for (const [key, c] of entries) {
      const s = await movingAverageX_Strategy(key, c)
        || await Er_Strategy(key, c)
        || await maSlopStrategy(key, c)
        || await Bb_Strategy(key, c)

      if (s) {
        Candidates.push({ str: s, key });
        traderBoy().send(`${s} , ${key}`)
        console.log(s, key)
      }

    }
    if (Candidates.length)
      for (let i = 0; i < Candidates.length; i++) {
        const c = Candidates[i]
        if (exchange === "bybit") await TradeAtBybit(c.key, c.str)
        else await TradeAtBinance(c.key, c.str)
      }

    Candidates.length = 0


  } catch (error) {
    await traderBoy().send(`error at analyze kline ${error?.message}`)
  }
}

