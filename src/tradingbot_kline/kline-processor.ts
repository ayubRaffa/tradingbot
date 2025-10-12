import { KlineData } from './types';
import logger from './logger';
import { updateHistory, coinsMap } from './candles_Process';
import { getKey, getSymbol } from './utiles';
import { investedInstrument } from './trades/risk-manager';
import { RedHeikenExitStrategy } from './strategies/exit';
import { MultiFrameAdxStrategy, OverSoldStrategy } from './strategies/entry';
import { BOT_CONFIG } from './config';
import { Candidats } from 'tradingbot_kline/Handlers';
import { ExecuteTrade } from './trades/trading';
import { traderBoy } from './alerts/telegram';
import { isNoisyMarket } from './regime';
import { directionalAgreement } from './indicators';



export let processedKlines = 0


export function processKlineRawData(data): boolean | null {
  if (!data || !data.topic || !data.data) return null;

  try {
    const topicParts = data.topic.split('.');
    const symbol = topicParts[2];
    const interval = topicParts[1];

    const kline = data.data[0] || data.data;


    processedKlines++

    // // Check if we should process this Kline
    // if (!shouldProcessKline(symbol, parseInt(kline.timestamp) || Date.now())) {
    //   return null;
    // }
    const isClosed = kline.confirm === true || kline.confirm === "true";
    if (!isClosed) return null


    if (!kline.close && !kline[4] || (!kline.high && !kline.h && !kline[2])) {
      traderBoy().send(`kline missing,${symbol} ${kline?.toString()}`)
      return null
    }

    const klineData: KlineData = {
      symbol,
      interval,
      timestamp: Number(kline.start || kline.t || kline[0] || 0),
      open: Number(kline.open ?? kline.o ?? kline[1] ?? 0),
      high: Number(kline.high ?? kline.h ?? kline[2] ?? 0),
      low: Number(kline.low ?? kline.l ?? kline[3] ?? 0),
      close: Number(kline.close ?? kline.c ?? kline[4] ?? 0),
      volume: Number(kline.volume ?? kline.v ?? kline[5] ?? 0),
      turnover: kline?.turnover,
      confirm: Boolean(kline.confirm),
    };

    // Update history
    updateHistory(getKey(symbol), klineData)

    return true
  } catch (error) {
    logger.error('Error processing Kline data:', error);
    return null;
  }
}


export async function AnalyzeKline() {

  if (investedInstrument && investedInstrument.orderStatus !== "Unfilled") {
    const CandlesHistory = coinsMap.get(getKey(investedInstrument.symbol))
    await RedHeikenExitStrategy(investedInstrument.symbol, CandlesHistory)
  }



  const entries = Array.from(coinsMap.entries())


  for await (const [key, CandlesHistory] of entries) {
    const symbol = getSymbol(key)
    //run strategies
    // squeezeStrategy(symbol, CandlesHistory)
    const s = await MultiFrameAdxStrategy(symbol, CandlesHistory) || await OverSoldStrategy(symbol, CandlesHistory)

    if (s) Candidats.push({ str: s, symbol })

      ; (["1", "3", "5", "15", "60", "240", "D"]).filter(e => e !== BOT_CONFIG.KLINE_INTERVAL).forEach(i => {
        coinsMap.delete(getKey(symbol, i))
      })


  }

  if (Candidats.length)
    decidyInstrument(Candidats)

  Candidats.length = 0
  // const CandlesHistory = coinsMap.get(getKey(symbol))


}


function decidyInstrument(candidats: typeof Candidats) {

  traderBoy().send(`candidats: ${candidats.map(e => e.symbol).join(" , ")}`);

  const filtredCondidats = candidats.map(c => {
    const history = coinsMap.get(getKey(c.symbol))
    const { indicators, kline } = history.slice().pop()
    const isNoisy = isNoisyMarket(history.map(e => e.kline))
    return { atrPersent: indicators.atr / kline.close, candidat: c, isNoisy }
  }).filter(e => !e.isNoisy)

  const { candidat } = filtredCondidats.length ? filtredCondidats.sort((a, b) => b.atrPersent - a.atrPersent)[0] : {}
  if (!candidat) return

  const btc = coinsMap.get(getKey("BTCUSDT")).map(e => e.heiken).filter(e => !!e)
  const coin = coinsMap.get(getKey(candidat.symbol)).map(e => e.heiken).filter(e => !!e)

  if (btc.length >= 20 && coin.length >= 20) {
    const agreement = directionalAgreement(btc, coin, 5, 20)
    traderBoy().send(`${candidat.symbol} ,${agreement}`)
  }



  ExecuteTrade(candidat.symbol, candidat.str)
}