import { WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import { executionTopic, orderTopic, Strategies, tickersTopic, walletTopic } from "./types";
import {
  AvailableBalance,
  computeSteppedSL,

  loadStrategyConfigurations,
  strategy_conf,
  trade,
  tradedInstrument,
  tradingHelpers,
} from "./risk-manager";
import { getKey, getMinutes, percentAway, resetTimeout } from "../utils";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import orders from "./orders";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { WsOptions } from "./config";
import { handleOrderBook } from "tradingbot_kline/Handlers";
import { cvdStates } from "./publictrades";




export const PrivateWsClient = new WebsocketClient(WsOptions)

PrivateWsClient.on("update", async (res) => {
  if (res.topic === "wallet")
    AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

  if (res.topic === "execution") {
    const { symbol, side, orderId, execPrice, execFee, execQty } = (
      res as executionTopic
    ).data[0];
    const { create, update } = trade(symbol)
    if (side === "Buy") {
      if (!tradedInstrument) {
        create(+execPrice)
      }
      update({
        orderId,
        triggerPrice: +execPrice,
        orderStatus: "Filled",
        // usdtValue: +execValue,
        sellingQty: +execQty - +execFee, //todo
      });
    }
  }
  if (res.topic === "order") {
    const { symbol, orderStatus, side, cumExecValue, avgPrice } = (res as orderTopic).data[0];
    if (side === "Sell" && orderStatus === "Filled") {
      trade(symbol).Kill({ sellValue: +cumExecValue, price: +avgPrice });
    }
  }
})
  .subscribe(["order", "wallet", "execution"], "v5Private");


export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  if (!tradedInstrument) return;

  const symbol = tickerData.symbol as string
  const lastPrice = +tickerData.lastPrice

  const { entryPosition,
    strategy,
    triggerPrice,
    orderStatus,
    sellingQty,
    slId,
    symbol: investedS,
    brokeEven,
    timedOut,
    highestPrice,
    unfilledTime,
  } = tradedInstrument;

  if (investedS !== symbol) {
    traderBoy().send(`investedS!==symbol ${investedS}!==${symbol}`)
    return
  }

  if (!orderStatus) return;

  // const { Kill, update } = trade(symbol)

  if (orderStatus === "Unfilled") {
    const unfilledTime = (Date.now() - tradingHelpers.startTime) / 1000
    const cvdState = cvdStates.get(symbol)
    if (cvdState?.vdEma?.length > 3 && unfilledTime > strategy_conf.Window_S) {

      const [last] = cvdState.vdEma.slice(-1)
      const BUavg = cvdState.vdEma.filter(e => e > 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
      const BEavg = cvdState.vdEma.filter(e => e < 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
      const b = last - BUavg > 0 ? "bullish" : last + BEavg < 0 ? "bearish" : "range"

      if (b === "bearish")
        return trade(symbol).Kill({ exitReason: `bearish signal ${symbol}` })
      //* liquidity checks
      const { accumulatedSizes, weightedImbalance } = await handleOrderBook(
        symbol,
        lastPrice,
        entryPosition.xPercent / 10,
        "toBuy",
        entryPosition.xPercent / 2
      )

      const qty = Math.min(accumulatedSizes * lastPrice, entryPosition.size);

      if (qty < strategy_conf.MIN_SIZE)
        return trade(symbol).Kill({ exitReason: `low liquidity size:${entryPosition.size * lastPrice} accumulatedSizesValue:${accumulatedSizes * lastPrice} ${symbol} x ${entryPosition.xPercent}` })





      const lastSTradeMa = cvdState.shortEMA[cvdState.shortEMA.length - 1]
      const lastLTradeMa = cvdState.longEMA[cvdState.shortEMA.length - 1]
      // const prevTradeMa = cvdState.shortEMA[cvdState.shortEMA.length - 3] || cvdState.shortEMA[cvdState.shortEMA.length - 2]

      traderBoy().send(`
        lastSTradeMa: ${(lastSTradeMa * lastPrice)?.toFixed(3)},
        lastLTradeMa: ${(lastLTradeMa * lastPrice)?.toFixed(3)}
        list: ${JSON.stringify(cvdState.shortEMA.map(e => e.toFixed(0)))}
        isbuyIncreasing: ${lastSTradeMa - lastLTradeMa > 0}

        accumulatedSizes xp/10: ${(accumulatedSizes * lastPrice)?.toFixed(3)}

        ImAtCreation: ${tradingHelpers.orderBookAtCreation}
        imbalance : ${weightedImbalance}
        isPositive : ${tradingHelpers.orderBookAtCreation - weightedImbalance < 0}
        symbol: ${symbol}`);



      //todo lastTradeMa if undefined
      // if (lastSTradeMa < lastLTradeMa) {
      //   return trade(symbol).Kill({ exitReason: `buy aggressors are weak :${lastSTradeMa - lastLTradeMa} , ${symbol}` })
      // }



      trade(symbol).update({
        orderStatus: "Waiting",
        entryPosition: {
          ...entryPosition,
          size: qty
        },
        unfilledTime
      });
      const orderId = await orders.placeMarketOrder({
        symbol,
        qty,
      });

      if (!orderId) {
        return trade(symbol).Kill({ exitReason: "placeMarketOrder error" })
      }
    }
    else {
      if (tradingHelpers.startTime === 0) tradingHelpers.startTime = Date.now()
      if (!tradingHelpers.orderBookAtCreation) {

        const { weightedImbalance } = await handleOrderBook(
          symbol,
          lastPrice,
          entryPosition.xPercent / 10,
          "toBuy",
          entryPosition.xPercent / 2
        )
        tradingHelpers.orderBookAtCreation = weightedImbalance

      }
    }
  }

  if (orderStatus === "Filled") {
    traderBoy().send(`executeTrade ${symbol} at ${triggerPrice} after ${unfilledTime} s , ${strategy}`)

    const [stopLostId] = await Promise.all([
      orders.placeStopLoss({
        symbol,
        quantity: sellingQty,
        triggerPrice: entryPosition.LastSL,
      }),
      // orders.placeTakeProfit({
      //   symbol,
      //   quantity: sellingQty,
      //   triggerPrice: entryPosition.Tp
      // })
    ]);
    trade(symbol).update({
      slId: stopLostId,
      // tpId: TakeProfitId,
      orderStatus: "Untriggered",
    });
  }

  if (orderStatus === "Untriggered") {
    const history = coinsMap.get(getKey(symbol));
    const { indicators, kline } = history[history.length - 1];


    // if (isDivergence(history.map(e => e.kline.close))) {
    //   resetTimeout(50_000, () => traderBoy().send(`divergence symbol: ${symbol} `), true)
    // }




    if (brokeEven) {
      //* exit on ma cross
      //todo
      const exit = strategy_conf.strategy === "movingAverageX" || strategy_conf.strategy === "movingAverageX2"
        ? indicators.ma.e.Short <= indicators.ma.sm.long
        : strategy_conf.strategy === "oversold"
          ? kline.close < indicators.ma.e.medium && kline.open > indicators.ma.e.medium
          : false
      if (exit) {
        trade(symbol).update({
          orderStatus: "idle",
          exitReason: `lower_than_ma exit: ma ${indicators.ma.e.medium} lastPrice:${lastPrice}`
        })
        return orders.exit({
          symbol,
          qty: sellingQty
        })
      }
      //* exit on atr * n value
      const tp = entryPosition.entry + Math.max(indicators.atr * 10, entryPosition.entry * 0.05)
      if (lastPrice >= tp) {
        trade(symbol).update({
          orderStatus: "idle",
          exitReason: `take profit hit ${((tp - triggerPrice) / triggerPrice * 100).toFixed(2)} %: ${symbol}`
        })
        orders.exit({
          symbol,
          qty: sellingQty
        })
      }
      //* exit on breakout candle
      if (lastPrice >= kline.close * (1 + indicators.atr / kline.close * 7.5)) {
        trade(symbol).update({
          orderStatus: "idle",
          exitReason: `exit do to spike surge higher than ${indicators.atr / kline.close * 7.5 * 100} %: ${symbol}, past price ${lastPrice}`
        })
        return orders.exit({
          symbol,
          qty: sellingQty,
        });
      }



    } else {
      //* check for breakeven conditions
      const nextSL = computeSteppedSL(triggerPrice, lastPrice, entryPosition.xPercent)
      if (nextSL > entryPosition.LastSL) {
        //todo await amendOrder
        trade(symbol).update({
          entryPosition: {
            ...entryPosition,
            LastSL: nextSL,
          },
          brokeEven: nextSL >= triggerPrice,
        })
        return orders.amendOrder({
          symbol,
          sellOrderId: slId,
          nextSL
        })
        // update(symbol, {
        // brokeEven: true,
        //   orderStatus,
        // })
        if (nextSL >= triggerPrice)
          traderBoy().send(`brokeEven: ${symbol}`);
      }
      //*exit if price fall before break even
      if (highestPrice > lastPrice * (1 + (entryPosition.xPercent / 100))) { // xPercent if not broke even yet
        trade(symbol).update({
          orderStatus: "idle",
          exitReason: `trailing stop exit: highestPrice ${highestPrice} lastPrice:${lastPrice} x:${entryPosition.xPercent}`
        })
        return orders.exit({
          symbol,
          qty: sellingQty
        })
      } else if (kline.close > (highestPrice || 0)) trade(symbol).update({ highestPrice: kline.close })
    }

    //* exit on cvd bearish signal
    //! test
    // const cvdState = cvdStates.get(symbol)
    // if (cvdState && cvdState.signal != tradingHelpers.sendAlert) {
    //   tradingHelpers.sendAlert = cvdState.signal
    //   if (cvdState.signal !== "neutral")
    //     traderBoy().send(`publicTrades Signal: ${cvdState.signal}  ${symbol} time: ${getMinutes()}`)
    // }

    // off(cvdState && cvdState.bvdEma != tradingHelpers.sendAlert2)
    // if (cvdState?.vdEma) {
    //   const [last] = cvdState.vdEma.slice(-1)
    //   const BUavg = cvdState.vdEma.filter(e => e > 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
    //   const BEavg = cvdState.vdEma.filter(e => e < 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
    //   const b = last - BUavg > 0 ? "bullish" : last + BEavg < 0 ? "bearish" : "range"
    //   const v = percentAway(last, BUavg, BEavg)

    //   if (b != tradingHelpers.sendAlert2) {
    //     tradingHelpers.sendAlert2 = b
    //     console.log(v)
    //     console.log("bvd", `${b}`)
    //   }
    // }



    //seize profit
    if (
      !timedOut &&
      entryPosition.ts + strategy_conf.MAX_POSITION_HOLD - 2_500 + tradingHelpers.extraTime <
      Date.now()
    ) {
      // passed nH after entry
      const key = getKey(symbol);

      const candlesHistory = coinsMap.get(key).slice(-25, -1);
      const isLowerHigh = candlesHistory.filter((c) => c.kline.close > lastPrice);
      if (isLowerHigh.length > 5) {
        traderBoy().send(`symbol: ${symbol} timedOut `);
        trade(symbol).update({
          timedOut: true,
        })
      } else {
        tradingHelpers.extraTime += 1000 * 60 * +BOT_CONFIG.KLINE_INTERVAL * 2;
      }
    }
    return;
  }
}

export async function ExecuteTrade(
  symbol: string,
  strategy: Strategies["name"],
) {


  if (
    tradedInstrument /* investedSymbols.has(symbol) || investedSymbols.values().next()?.value?.orderStatus === "Unfilled" */
  ) {
    const { timedOut, sellingQty, symbol: investedSymbol } = tradedInstrument

    if (!timedOut) return

    await Promise.all([
      orders.exit({
        symbol: investedSymbol,
        qty: sellingQty,
      }),
      trade(investedSymbol).Kill({ exitReason: `symbol timedOut ${investedSymbol},` })
    ])
  }


  loadStrategyConfigurations(strategy);

  trade(symbol).create()



}

export async function ExitTrade(symbol: string) {
  traderBoy().send(`trailing stop exit (candle), ${symbol}`);
  await Promise.all([
    orders.exit({
      symbol,
      qty: tradedInstrument.sellingQty,
    }),
  ])
}


