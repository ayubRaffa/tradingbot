import { BOT_CONFIG } from "./config";
import {
  computeBollingerBand,
  computeADX,
  calculateATR_Wilders,
  toHeikenAshy,
  getEMA,
  getSMMA,
  getSMMA2,
} from "./indicators";
import { CoinMapData, KlineAlert, OHLCV } from "./types";
import { getKey } from "./utils";

const { MA, LIMIT_HISTORY } = BOT_CONFIG

export const coinsMap = new Map<string, CoinMapData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(
  key: string,
  kline: OHLCV,
  options?: {
    omitHeiken?: boolean,
    limit?: number
  }

) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);


  if (history && history.length > (options?.limit || LIMIT_HISTORY) - 55) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline
    const heiken = !options?.omitHeiken ? toHeikenAshy(klinesHistory) : undefined
    const heikenHistory = history.map(e => e.heiken).concat(heiken).filter(e => e)
    history.push({
      kline,
      heiken,
      indicators: {
        band: computeBollingerBand(heikenHistory),
        atr: calculateATR_Wilders(heikenHistory),
        // ...computeADX(klinesHistory),
        // heikenAtr: calculateATR_Wilders(heikenHistory),
        // sl: calculateEMA(klinesHistory, 8, "close"),
        ma: {
          // Short: calculateEMA(klinesHistory, EMA.short, "close"),
          // s: {
          //   Short: getEMA(klinesHistory, MA.S.short, history[history.length - 1]?.indicators?.ma.s.Short),
          //   medium: getEMA(klinesHistory, MA.S.medium, history[history.length - 1]?.indicators?.ma.s.medium),
          //   long: getEMA(klinesHistory, MA.S.long, history[history.length - 1]?.indicators?.ma.s.long),

          // },
          e: {
            Short: getEMA(klinesHistory, MA.E.short, history[history.length - 1]?.indicators?.ma.e.Short),
            medium: getEMA(klinesHistory, MA.E.medium, history[history.length - 1]?.indicators?.ma.e.medium),
            long: getEMA(klinesHistory, MA.E.long, history[history.length - 1]?.indicators?.ma.e.long),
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

  if (history.length > BOT_CONFIG.LIMIT_HISTORY * 1.5) {
    coinsMap.set(key, history.slice(-BOT_CONFIG.LIMIT_HISTORY - 10));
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