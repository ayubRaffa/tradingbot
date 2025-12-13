import { WebsocketClient } from "bybit-api";
import { executionTopic, orderTopic, Strategies, tickersTopic, walletTopic } from "./types";
import {
  AvailableBalance,
  computeSteppedSL,
  MaxTp,
  strategy_conf,
  trade,
  tradesState,
  tradingHelpers,
} from "./risk-manager";
import { findKeyInMap, getKey, getMinutes, sleep } from "../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
import { coinsMap } from "candles_Process";
import { WsOptions } from "./config";
import { handleOrderBook } from "Handlers";




export let PrivateWsClient: WebsocketClient = null

export const initializePrivateWebSocket = () => {
  if (PrivateWsClient) return
  PrivateWsClient = new WebsocketClient(WsOptions)
  PrivateWsClient.on("update", async (res) => {
    if (res.topic === "wallet")
      AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

    if (res.topic === "execution") {
      const { symbol, side, orderId, execPrice, execFee, execQty } = (
        res as executionTopic
      ).data[0];
      if (side === "Buy") {
        const key = findKeyInMap(tradesState, (e) => {
          return e.orderId === orderId;
        })
        if (!key) return traderBoy().send(`${key}, ${symbol},${orderId}`)
        traderBoy().send(`${key}, ${symbol}`)
        trade(key).update({
          triggerPrice: +execPrice,
          orderStatus: "Filled",
          // usdtValue: +execValue,
          sellingQty: +execQty - +execFee, //todo
        });
      }
    }
    if (res.topic === "order") {
      const { symbol, orderStatus, side, cumExecValue, avgPrice, orderId } = (res as orderTopic).data[0];
      if (side === "Sell" && orderStatus === "Filled") {
        await sleep(250)
        const key = findKeyInMap(tradesState, (e) => e.sellOrderId === orderId)
        traderBoy().send(`sell ${key}, ${symbol}, ${orderId}`)
        trade(key).Kill({ sellValue: +cumExecValue, price: +avgPrice });
      }
    }
  })
    .subscribe(["order", "wallet", "execution"], "v5Private");

}



export async function handleTickers(res: tickersTopic) {
  // if (!res || !res.topic || !res.data) return null;
  if (!tradesState.has(res.topic.slice(6))) return;


  const topicParts = res.topic.split('.');
  const symbol = topicParts[2];
  const interval = topicParts[1];
  const key = getKey(symbol, interval)


  const kline = res.data[0] || res.data;

  const lastPrice = Number(kline.close ?? kline.c ?? kline[4] ?? 0)


  // const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  // if (!tickerData || !tickerData.symbol) return;

  // const symbol = tickerData.symbol as string
  // const lastPrice = +tickerData.lastPrice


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
  } = tradesState.get(key);

  if (investedS !== symbol) {
    traderBoy().send(`investedS!==symbol ${investedS}!==${symbol}`)
    return
  }

  if (!orderStatus) return;



  if (orderStatus === "Unfilled") {
    const unfilledTime = (Date.now() - tradingHelpers.startTime) / 1000
    if (/* cvdState?.vdEma?.length > 3 &&  unfilledTime > strategy_conf.Window_S*/ lastPrice >= entryPosition.entry) {

      // const [last] = cvdState.vdEma.slice(-1)
      // const BUavg = cvdState.vdEma.filter(e => e > 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
      // const BEavg = cvdState.vdEma.filter(e => e < 0).slice(-10).reduce((sum, p) => sum + p, 0) / 10
      // const b = last - BUavg > 0 ? "bullish" : last + BEavg < 0 ? "bearish" : "range"

      // if (b === "bearish")
      //   return trade(key).Kill({ exitReason: `bearish signal ${symbol}` })
      //* liquidity checks
      const { accumulatedSizes } = await handleOrderBook(
        symbol,
        lastPrice,
        entryPosition.xPercent / strategy_conf.X_PERCENT_Multiple,
        "toBuy",
      )

      const qty = Math.min(accumulatedSizes * lastPrice, entryPosition.size);

      if (qty < strategy_conf.MIN_SIZE)
        return trade(key).Kill({ exitReason: `low liquidity size:${entryPosition.size * lastPrice} accumulatedSizesValue:${accumulatedSizes * lastPrice} ${symbol} x ${entryPosition.xPercent}` })





      // const lastSTradeMa = cvdState.shortEMA[cvdState.shortEMA.length - 1]
      // const lastLTradeMa = cvdState.longEMA[cvdState.shortEMA.length - 1]
      // const prevTradeMa = cvdState.shortEMA[cvdState.shortEMA.length - 3] || cvdState.shortEMA[cvdState.shortEMA.length - 2]

      /* lastSTradeMa: ${(lastSTradeMa * lastPrice)?.toFixed(3)},
      lastLTradeMa: ${(lastLTradeMa * lastPrice)?.toFixed(3)}
      list: ${JSON.stringify(cvdState.shortEMA.map(e => e.toFixed(0)))}
      isbuyIncreasing: ${lastSTradeMa - lastLTradeMa > 0} */
      traderBoy().send(`

        accumulatedSizes xp/10: ${(accumulatedSizes * lastPrice)?.toFixed(3)}

        symbol: ${symbol}`);



      //todo lastTradeMa if undefined
      // if (lastSTradeMa < lastLTradeMa) {
      //   return trade(key).Kill({ exitReason: `buy aggressors are weak :${lastSTradeMa - lastLTradeMa} , ${symbol}` })
      // }



      trade(key).update({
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
        return trade(key).Kill({ exitReason: "placeMarketOrder error" })
      } else {
        trade(key).update({ orderId })
      }
    }
    else {
      if (tradingHelpers.startTime === 0) tradingHelpers.startTime = Date.now()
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
    trade(key).update({
      slId: stopLostId,
      // tpId: TakeProfitId,
      orderStatus: "Untriggered",
    });
  }

  if (orderStatus === "Untriggered") {
    const history = coinsMap.get(key);
    const { inds, k } = history[history.length - 1];


    let sellOrderId: string = null

    if (brokeEven) {
      //* exit on ma cross
      // if (inds.ma.e.s <= inds.ma.ka.s) {
      //   trade(key).update({
      //     orderStatus: "idle",
      //     exitReason: `lower_than_ma exit: ma ${inds.ma.ka.s} kline.c:${k.c}`
      //   })
      //   return orders.exit({
      //     symbol,
      //     qty: sellingQty
      //   })
      // }
      //* exit on atr * n value
      const tp = entryPosition.entry + inds.atr * 10
      if (lastPrice >= tp) {
        sellOrderId = await orders.exit({
          symbol,
          qty: sellingQty
        })
        trade(key).update({
          orderStatus: "idle",
          sellOrderId,
          exitReason: `take profit hit ${((tp - triggerPrice) / triggerPrice * 100).toFixed(2)} %, lastPrice: ${lastPrice}: ${symbol}`
        })
      }
      if ((lastPrice - entryPosition.entry) / entryPosition.entry >= MaxTp(+interval)) {
        sellOrderId = await orders.exit({
          symbol,
          qty: sellingQty
        })
        trade(key).update({
          orderStatus: "idle",
          sellOrderId,
          exitReason: `profit > 2.5% , lastPrice: ${lastPrice}: ${symbol}`
        })
      }
      //* exit on breakout candle
      if (lastPrice >= k.c * (1 + inds.atr / k.c * 10)) {
        sellOrderId = await orders.exit({
          symbol,
          qty: sellingQty,
        });
        trade(key).update({
          orderStatus: "idle",
          sellOrderId,
          exitReason: `exit do to spike surge higher than ${inds.atr / k.c * 7.5 * 100} %: ${symbol}, past price ${lastPrice}`
        })
      }



    } else {
      //* check for breakeven conditions
      const { sl: nextSL, be } = computeSteppedSL(triggerPrice, lastPrice, entryPosition.xPercent)
      if (nextSL > entryPosition.LastSL) {
        //todo await amendOrder
        trade(key).update({
          entryPosition: {
            ...entryPosition,
            LastSL: nextSL,
          },
          brokeEven: be,
        })
        orders.amendOrder({
          symbol,
          sellOrderId: slId,
          nextSL
        })
        // update(symbol, {
        // brokeEven: true,
        //   orderStatus,
        // })
        if (be)
          traderBoy().send(`brokeEven: ${symbol}`);
      }
      //*exit if price fall before break even
      if (highestPrice > lastPrice * (1 + (entryPosition.xPercent / 100))) { // xPercent if not broke even yet
        sellOrderId = await orders.exit({
          symbol,
          qty: sellingQty
        })
        trade(key).update({
          orderStatus: "idle",
          sellOrderId,
          exitReason: `trailing stop exit: highestPrice ${highestPrice} lastPrice:${lastPrice} x:${entryPosition.xPercent}`
        })
      } else if (k.c > (highestPrice || 0)) trade(key).update({ highestPrice: k.c })
    }


    //seize profit
    if (
      !timedOut &&
      entryPosition.ts + strategy_conf.MAX_POSITION_HOLD * +interval + tradingHelpers.extraTime <
      Date.now()
    ) {
      // passed nH after entry

      const candlesHistory = coinsMap.get(key).slice(-25, -1);
      const isLowerHigh = candlesHistory.filter((candle) => candle.k.c > lastPrice);
      if (isLowerHigh.length > 5) {
        sellOrderId = await orders.exit({
          symbol,
          qty: sellingQty,
        })
        trade(key).update({
          orderStatus: "idle",
          timedOut: true,
          sellOrderId,
          exitReason: `symbol: ${symbol} timedOut ${getMinutes()}`
        })
      } else {
        tradingHelpers.extraTime += 1000 * 60 * +interval * 2;
      }
    }
    return;
  }
}


export async function killAllTrades() {
  //todo sell all assets
}
export async function ExecuteTrade(
  key: string,
  strategy: Strategies["name"],
) {
  await trade(key).create(strategy)
}

