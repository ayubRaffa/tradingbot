import { BOT_CONFIG } from "./config";
import {
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  computeBollingerBandVWMA,
  calculateEfficiencyRatio,
  computeKama,
  computeFDI,
  getSMMA,
  kamaWithHighPassB,
} from "./indicators";
import { CoinMapData, KlineAlert, OHLCVT } from "./types";
import { getKey } from "./utils";

const { MA, LIMIT_HISTORY } = BOT_CONFIG

export const coinsMap = new Map<string, CoinMapData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(
  key: string,
  kline: OHLCVT,
  options?: {
    omitHeiken?: boolean,
    limit?: number,
    backTest?: boolean
  }

) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);


  if ((options?.backTest && history.length > 50) || (history.length > (options?.limit || LIMIT_HISTORY) - 50)) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline
    const heiken = !options?.omitHeiken ? toHeikenAshy(klinesHistory) : undefined
    // const heikenHistory = history.map(e => e.heiken).concat(heiken).filter(e => e)
    const atr = calculateATR_Wilders(klinesHistory)

    const shortKama = kamaWithHighPassB(
      klinesHistory.map(e => e.c),
      MA.KA.short.fast,
      MA.KA.short.slow,
      48,
      14
    )
    console.log("🚀 ~ updateHistory ~ shortKama:", key, shortKama)
    const longKama = kamaWithHighPassB(
      klinesHistory.map(e => e.c),
      MA.KA.long.fast,
      MA.KA.long.slow,
      48,
      30
    )
    console.log("🚀 ~ updateHistory ~ longKama:", key, longKama)
    // const rsi = computeRSI(klinesHistory)
    history.push({
      kline,
      heiken,
      indicators: {
        er: calculateEfficiencyRatio(klinesHistory.map(e => e.c), 50),
        band: computeBollingerBandVWMA(klinesHistory, 200, 2.5),
        atr,
        // fdi: computeFDI(klinesHistory, 60),
        // ...calculateSupertrend(klinesHistory, atr, history[history.length - 2]?.indicators?.atr),
        // rsi,
        ma: {
          e: {
            short: getEMA(klinesHistory, MA.E.short, history[history.length - 1]?.indicators?.ma.e.short),
            medium: getEMA(klinesHistory, MA.E.medium, history[history.length - 1]?.indicators?.ma.e.medium),
            long: getEMA(klinesHistory, MA.E.long, history[history.length - 1]?.indicators?.ma.e.long),
          },
          ka: {
            long: longKama,
            short: shortKama
          },
          sm: {
            long: getSMMA(klinesHistory, MA.SM.long, history[history.length - 1]?.indicators?.ma.sm.long),
          }
        },
        // ma: {
        //   short: calculateSMA(klinesHistory, ma.short),
        //   medium: calculateSMA(klinesHistory, ma.medium),
        //   long: calculateSMA(klinesHistory, Math.min(LIMIT_HISTORY - 2, ma.long)),
        // }
      },
    });
  } else if (!options?.omitHeiken) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline

    history.push({
      kline,
      heiken: toHeikenAshy(klinesHistory),
    });
  } else history.push({ kline });

  if (history.length > (options?.limit || BOT_CONFIG.LIMIT_HISTORY) * 1.5) {
    coinsMap.set(key, history.slice(10));
  }
}


export async function BtcTrend() {
  // await GetKlineHistory(,{
  //   symbols: ["BTCUSDT"],
  // })
  const k = getKey("BTCUSDT")
  const btc = coinsMap.get(k).slice()
  // coinsMap.delete(k)
  // if (btc) {
  //   const { indicators: { trend, adx } } = btc[btc.length - 1]
  //   return { trend, adx, }
  // }
  return { isErr: true }
}