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
import { CoinMapData, KlineAlert, KlineData } from "./types";
import { getKey } from "./utils";

export const coinsMap = new Map<string, CoinMapData[]>();

export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(
  key: string,
  kline: KlineData,
  omitHeiken?: boolean,
) {
  if (!coinsMap.has(key)) {
    coinsMap.set(key, []);
  }

  const history = coinsMap.get(key);

  if (history && history.length >= BOT_CONFIG.LIMIT_HISTORY - 3) {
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
          heikenMa: heiken && calculateSMMA(history.map(e => e.heiken).concat(heiken).filter(e => e), 7),
          short: calculateEMA(klinesHistory, 7),
          medium: calculateSMA(klinesHistory, 35),
          long: calculateSMA(klinesHistory, BOT_CONFIG.LIMIT_HISTORY - 2),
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

  if (history.length > BOT_CONFIG.LIMIT_HISTORY * 1.2) {
    coinsMap.set(key, history.slice(-BOT_CONFIG.LIMIT_HISTORY - 10));
  }
}


export async function BtcTrend() {
  await GetKlineHistory("1", {
    symbols: ["BTCUSDT"],
  })
  const k = getKey("BTCUSDT", "1")
  const btc = coinsMap.get(k).slice()
  coinsMap.delete(k)
  if (btc) {
    const { indicators: { trend, ma, adx } } = btc[btc.length - 1]
    traderBoy().send(`btc: ${trend}, ${ma.short > ma.medium}, ${adx.toFixed(1)}`);
    return { trend, adx, ma }
  }
  traderBoy().send(`error btc: ${btc}`);
  return { isErr: true }
}