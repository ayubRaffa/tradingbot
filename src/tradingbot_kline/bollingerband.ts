// import { bollingerbands, } from "technicalindicators";
import { traderBoy } from "./alerts/telegram";
import { BOT_CONFIG } from "./config";
import { checkVolumeSpike, computeRSI } from "./indicators";
import { CombinedSignal, indicators, KlineData } from "./types";
import { GetKlineHistory } from "./api-client";
import { monitoredSymbols } from "./main";
import { CandleKline } from "./candles_Prossess";


export async function bollingerEdge(interval: '60' | '15' | '240' | 'D', limit: number) {
  await GetKlineHistory(interval, limit)


  monitoredSymbols.forEach(s => {
    const k = s + '.' + interval

    const candles = CandleKline.get(k)
    const SymbolKlinesHistory = candles.map(e => e.kline)
    const SymbolIndicatorsHistory = candles.map(e => e.indicators)
    k
    if (!SymbolIndicatorsHistory || !SymbolKlinesHistory) return;

    const bollingerSignal = getCombinedSignal(SymbolKlinesHistory, SymbolIndicatorsHistory);

    const [lastHistory, beforeLastHistory, thirdHistory] = [...SymbolIndicatorsHistory].reverse()

    const atrPercent = (lastHistory.atr / SymbolKlinesHistory[SymbolKlinesHistory.length - 1].close) * 100

    const isAtrSuffisant = atrPercent > Math.pow(Number(BOT_CONFIG.KLINE_INTERVAL), 0.6) * 0.1

    const adxChange = lastHistory.adx - thirdHistory.adx

    if (bollingerSignal) {
      traderBoy().bollingerAlert({
        symbol: k,
        adxChange,
        atr: atrPercent,
        isAtrSuffisant,
        trend: lastHistory.trend,
        bollingerSignal,
        lowerB: bollingerSignal.bollinger.lower
      })
    }
  })
}

export function getCombinedSignal(candles: KlineData[], indicators: indicators[]): CombinedSignal {

  try {


    const closedCandle = candles[candles.length - 1];
    if (closedCandle.close <= closedCandle.open) return

    const [lastCandleIndicator, beforeLastCandleIndicator, thirdCandleIndicator] = [...indicators].reverse()

    // const lastBand = computeNLatestBollingerBand(candles.slice(0, candles.length - 1));
    const beforeLastClosePrice = candles[candles.length - 2].close;
    const ThirdLastLowPrice = candles[candles.length - 3].low;

    if (beforeLastClosePrice < beforeLastCandleIndicator.band.lower) return

    if (ThirdLastLowPrice > thirdCandleIndicator.band.lower) return





    // Bollinger Band Width
    const bbw = (lastCandleIndicator.band.upper - lastCandleIndicator.band.lower) / lastCandleIndicator.band.sma;
    const wideEnough = bbw > 0.02


    // let bollinger: CombinedSignal["bollinger"] = last.close < band.lower ? "below" : "inside";

    // if (closedCandle.close <= lastCandleIndicator.band.lower || closedCandle.close < closedCandle.open) return;


    // const rsi = computeRSI(candles, 0, BOT_CONFIG.RSI_PERIOD);
    const LastRsi = computeRSI(candles, 1, BOT_CONFIG.RSI_PERIOD);
    const volSpike = checkVolumeSpike(candles);
    // if (!band || rsi === null) return null;


    // --- Final Signal Logic ---
    let final: CombinedSignal["finalSignal"] = "none";



    // Example conditions:
    if ((LastRsi < BOT_CONFIG.RSI_OVERSOLD) && volSpike) {
      final = "buy"; // oversold reversal
    }



    return {
      bollinger: lastCandleIndicator.band,
      rsi: LastRsi,
      volumeSpike: volSpike,
      finalSignal: final,
      wideEnough,
    };
  } catch (error) {
    console.log("🚀 ~ getCombinedSignal ~ error:", error)
    return null
  }
}
