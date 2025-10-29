import { traderBoy } from "./alerts/telegram";
import { GetKlineHistory } from "./api-client";
import { BOT_CONFIG } from "./config";
import {
  computeBollingerBand,
  computeADX,
  calculateATR_Wilders,
  toHeikenAshy,
  calculateSMA,
  calculateEMA,
  calculateSMMA,
} from "./indicators";
import { CoinMapData, KlineAlert, KlineData, OHLC, OHLCV } from "./types";
import { getKey } from "./utils";

export const coinsMap = new Map<string, CoinMapData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(
  key: string,
  kline: OHLCV,
  omitHeiken?: boolean,
) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);

  if (history && history.length >= BOT_CONFIG.LIMIT_HISTORY - 50) {
    const klinesHistory = history.map((e) => e.kline).concat(kline); //history including the now kline
    const heiken = !omitHeiken ? toHeikenAshy(klinesHistory) : undefined
    history.push({
      kline,
      heiken,
      indicators: {
        band: computeBollingerBand(klinesHistory),//: undefined,//todo
        atr: calculateATR_Wilders(klinesHistory),
        ...computeADX(klinesHistory),
        ma: {
          sl: calculateEMA(klinesHistory, 8, "close"),
          ema: {
           Short: calculateEMA(klinesHistory, 7, "close"),
           medium: calculateEMA(klinesHistory, 20, "close"),
          },
          short: calculateSMA(klinesHistory, 20),
          medium: calculateSMA(klinesHistory, 45),
          long: calculateSMA(klinesHistory, Math.min(BOT_CONFIG.LIMIT_HISTORY - 2, 100)),
        }
      },
    });
  } else if (!omitHeiken) {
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
  if (btc) {
    const { indicators: { trend, ma, adx } } = btc[btc.length - 1]
    return { trend, adx, ma }
  }
  return { isErr: true }
}