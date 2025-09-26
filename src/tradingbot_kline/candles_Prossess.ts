import { BOT_CONFIG } from "./config";
import { computeBollingerBand, computeADX, computeSuperTrendState, computeATR_Wilder_Last, calculateATR_Wilders, calculateATR } from "./indicators";
import { indicators, KlineAlert, KlineData } from "./types";
import { getKey } from "./utiles";

export const CandleKline = new Map<string, { kline: KlineData, indicators?: indicators }[]>()


export const klineAlerts = new Map<string, KlineAlert>();

export function updateHistory(key: string, kline: KlineData) {
  if (!CandleKline.has(key)) {
    CandleKline.set(key, []);
  }

  const history = CandleKline.get(key)

  if (history && history.length >= BOT_CONFIG.LIMIT_HISTORY - 1) {
    const klinesHistory = history.map(e => e.kline)

    const band = computeBollingerBand(klinesHistory);
    const { adx, trend } = computeADX(klinesHistory);
    const atr = calculateATR_Wilders(klinesHistory)
    const bbw = (band.upper - band.lower) / band.sma;
    history.push({
      kline,
      indicators: {
        trend,
        band,
        atr,
        adx,
        bbw,
      }
    })
  } else history.push({ kline })

  if (history.length > BOT_CONFIG.LIMIT_HISTORY * 2) {
    CandleKline.set(key, history.slice(-BOT_CONFIG.LIMIT_HISTORY - 10));
  }

}

