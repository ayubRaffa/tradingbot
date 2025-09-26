// import { triggerKlineAlert } from "./alert-system";
import { OrderbookResponseV5 } from "bybit-api";
import { traderBoy } from "./alerts/telegram";
import { processKlineRawData } from "./kline-processor";
import logger from "./logger";
import { TradeBuffer } from "./types";
import { GetKlineHistory, restClient } from "./api-client";
import { BOT_CONFIG } from "./config";
import { detectBarrier } from "./orderbook_barrierd";
import { ExecuteTrade } from "./trades/trading";
import { CandleKline } from "./candles_Prossess";
import { IsATRSpike, isVolumeSurge, publicTradeConf } from "./indicators";
import { getKey } from "./utiles";


export let detectedSignals = 0
export let breakoutAnalyzed = 0

export let triggeredAlerts = 0


export const minAtr = Math.pow(Number(BOT_CONFIG.KLINE_INTERVAL), 0.6) * 0.1



export async function handleKlineUpdate(data: any) {
  if (!data) return;

  try {

    // Process Kline data
    const symbol = processKlineRawData(data);
    if (!symbol) return;


    const candlesHistory = CandleKline.get(getKey(symbol))

    const lastHistory = candlesHistory[candlesHistory.length - 1]
    const prevHistory = candlesHistory[candlesHistory.length - 2]


    breakoutAnalyzed++

    if (!lastHistory.indicators) {
      console.log('lastHistory', lastHistory.kline)
      console.log('lastHistory', lastHistory.indicators)
      throw "lastHistory.indicators"
    }

    //!step 1 break out detection

    //*green Candle
    const priceChange = lastHistory.kline.close - lastHistory.kline.open
    if (priceChange < 0) return


    //*price change
    const priceChangePct = (lastHistory.kline.close - lastHistory.kline.open) / lastHistory.kline.open * 100
    if (priceChangePct < BOT_CONFIG.MIN_PRICE_CHANGE_PCT) {
      console.count("priceChange")
      console.log('priceChangePct.toString()', priceChangePct.toString())
      return
    }


    //*atr spike
    if (priceChange < prevHistory.indicators.atr * BOT_CONFIG.ATR_SPIKE_THRESHOLD) {
      console.log("🚀 ~ handleKlineUpdate ~ priceChange:", priceChange)
      console.log("🚀 ~ handleKlineUpdate ~ prevHistory.indicators.atr:", prevHistory.indicators.atr)
      console.count("atr spike")
      return
    }
    // if (!IsATRSpike(lastHistory.indicators.atr)) {
    //   console.count("atr spike")
    //   return
    // }


    // const Atr = (lastHistory.kline.close - lastHistory.kline.open) / prevHistory.indicators.atr
    // const atrPercent = (lastHistory.indicators.atr / lastHistory.kline.close) * 100
    // if (Atr < BOT_CONFIG.PRICE_BREAKOUT_THRESHOLD) return


    // *volume breakout detection
    if (!isVolumeSurge(candlesHistory.map(e => e.kline.volume))) {
      console.count("volume")
      return
    }

    //*bb break
    if (lastHistory.indicators.band.upper > lastHistory.kline.high) {
      console.count("bb break")
      return
    }

    detectedSignals++

    //! step 2 confirm breakout


    //* bb extreme
    const widestBBWInHistory = [...candlesHistory].slice(-26, candlesHistory.length - 2).map(e => e?.indicators?.bbw || 0).sort((a, b) => b - a)[0]
    const currentBBW = lastHistory.indicators.bbw
    const isBBWExtreme = currentBBW > widestBBWInHistory


    //* short adx check
    const adx = lastHistory.indicators.adx


    const largeWick = lastHistory.kline.high / lastHistory.kline.close >= 3



    triggeredAlerts++



    const [OrderBook, PublicTrade, _] = await Promise.all([
      restClient.getOrderbook({ symbol, category: "spot", limit: 150 }),
      restClient.getPublicTradingHistory({ symbol, category: "spot", limit: 150 }),
      GetKlineHistory("60", BOT_CONFIG.LIMIT_HISTORY, [symbol]),
    ])


    //* regime check
    const key = getKey(symbol, '60')
    const HigherCandleHistory = [...CandleKline.get(key)].reverse()

    const isRegimeBearish = (HigherCandleHistory[0].indicators.adx > 25 && HigherCandleHistory[0].indicators.trend === "bearish")
    const isRegimeBullish = (HigherCandleHistory[0].indicators.adx > 25 && HigherCandleHistory[0].indicators.trend === "bullish")

    const regime = (isRegimeBearish ? "Bearer" : (isRegimeBullish ? "Bullish" : "sideWays"))

    CandleKline.delete(key)



    //* order book checks
    const {
      hasBarrier,
      direction,
      imbalance,
      reason
    } = handleOrderBook(OrderBook.result, lastHistory.kline.close) || {}


    //* PublicTrade
    const lastTrades = handlePublicTrade(PublicTrade.result.list)
    const { buyRatio, buyersNum, sellersNum } = publicTradeConf(lastTrades) || {}


    //! final Decision
    const finalDecision = (function () {
      let whyNotGenuine = ""
      if (largeWick)
        whyNotGenuine = whyNotGenuine + 'wick too large -'
      if (buyersNum < 10)
        whyNotGenuine = whyNotGenuine + 'very few buyers -'
      if (adx < 20)
        whyNotGenuine = whyNotGenuine + 'no trend -'
      if (isRegimeBearish)
        whyNotGenuine = whyNotGenuine + 'Regime is bearish -'
      if (!isBBWExtreme)
        whyNotGenuine = whyNotGenuine + 'band not wide -'
      if (hasBarrier && direction === "resistance")
        whyNotGenuine = whyNotGenuine + 'resistance barrier detected -'
      return whyNotGenuine || "genuine"
    })()


    traderBoy().send(`
      symbol: ${lastHistory.kline.symbol},
      prevAtr: ${prevHistory.indicators.atr},
      priceChange: ${priceChange}
      priceChangePct: ${priceChangePct}

      adx: ${lastHistory.indicators.adx},

      regime : ${regime}
          ${HigherCandleHistory[0].indicators.adx.toFixed(2)}
          ${HigherCandleHistory[0].indicators.trend}

      buyRatio: ${buyRatio},
      buyersNum: ${buyersNum},
      sellersNum: ${sellersNum},

      imb:
        $hasBarrier:${hasBarrier},
        direction: ${direction},

       ${imbalance ? `imbalance:
          sizeImbalance: ${imbalance.sizeImbalance}
          weightedImbalance: ${imbalance.weightedImbalance},` : ''}

       ${reason ? `reason: ${reason}` : ''}

      finalDecision : ${finalDecision}

      `)


    //!trade execution

    if (finalDecision === "genuine") {
      ExecuteTrade(lastHistory.kline)
    }


  } catch (error) {
    logger.error('Error handling Kline update:', error);
    // await traderBoy().send(`error: ${JSON.stringify(error)}`)
    // process.exit(1)
  }
}

function handlePublicTrade(trades) {
  // const trades = msg.data as TradeMsg[] | TradeMsg;
  const arr = Array.isArray(trades) ? trades : [trades];


  let lastNMinuteTradeBuffer: TradeBuffer[] = []

  for (const t of arr) {


    const size = Number((t as any).size);
    const price = Number((t as any).price);
    const side = (t as any).side === "Buy" ? "Buy" : "Sell";
    const ts = Number((t as any).time || Date.now());

    // store into rolling buffer for momentum/trade ratio calculations
    if ( /* && sizeBase >= MIN_TRADE_SIZE_BASE */ isFinite(price)) {
      const NMinutesAgo = Date.now() - (Math.min(1, +BOT_CONFIG.KLINE_INTERVAL) * 60 * 1000);
      if (ts >= NMinutesAgo) {
        lastNMinuteTradeBuffer.push({ price, side, ts, size })
      }

    }
  }
  return lastNMinuteTradeBuffer
}

function handleOrderBook(d: OrderbookResponseV5, lastPrice: number) {
  // const d: OrderbookResponseV5 = Array.isArray(msg.data) ? msg.data[0] : msg.data;
  if (d && d.a && d.b) {
    // convert strings to numbers and store
    // const asks = (d.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
    // const bids = (d.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);


    // if confirming, update last snapshot for later assessment

    // return computeOrderbookImbalance({ bids, asks }, lastPrice, IMB_PCT, IMB_TOP_LEVELS);

    const asks = (d.a as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
    const bids = (d.b as [string, string][]).map(([p, s]) => ({ price: Number(p), size: Number(s) }));
    //
    const orderbook = { bids, asks };
    const midPrice = lastPrice;
    const candles = CandleKline.get(getKey(d.s)).map(e => e.kline)
    const avgVol = candles.slice(-20).reduce((s, c) => s + c.volume, 0) / 20;

    return detectBarrier(orderbook, candles, midPrice, avgVol, {
      baseWindowPct: 1,
      atrFactor: 1.5,
      bbwFactor: 0.5,
      requireStableOrders: true,
      minOrderAgeMs: 1200,
      imbalanceThreshold: 0.25, // 25% imbalance required to flag barrier
      useWeightedImbalance: true,
      minTotalSizeFactorOfAvgVol: 0.3,
    })
  }

}
