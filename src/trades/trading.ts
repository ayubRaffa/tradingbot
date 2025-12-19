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
import { getKey, getKeySects, getMinutes } from "../utils";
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
      const { side, execPrice, execFee, execQty, orderLinkId } = (
        res as executionTopic
      ).data[0];
      if (side === "Buy") {
        const k = getKeySects(orderLinkId)
        trade(getKey(k.symbol, k.interval))
          .update({
            triggerPrice: +execPrice,
            orderStatus: "Filled",
            // usdtValue: +execValue,
            sellingQty: +execQty - +execFee, //todo
          });
      }
    }
    if (res.topic === "order") {
      const { orderStatus, side, cumExecValue, avgPrice, orderLinkId } = (res as orderTopic).data[0];
      const k = getKeySects(orderLinkId)
      if (side === "Sell" && orderStatus === "Filled") {
        trade(getKey(k.symbol, k.interval))
          .Kill({
            sellValue: +cumExecValue,
            price: +avgPrice,
            ...(k.tag && { exitReason: k.tag })
          });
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



      //* liquidity checks
      const { accumulatedSizes } = await handleOrderBook(
        symbol,
        lastPrice,
        entryPosition.xPercent / strategy_conf.X_PERCENT_Multiple,
        "toBuy",
      )

      const qty = Math.min(accumulatedSizes * lastPrice, entryPosition.size);

      if (qty < strategy_conf.MIN_SIZE)
        return trade(key).Kill({ exitReason: `low liquidity size:${entryPosition.size * lastPrice} accumulatedSizesValue:${accumulatedSizes * lastPrice} ${key} x ${entryPosition.xPercent}` })



      trade(key).update({
        orderStatus: "Waiting",
        // sellOrderLinkIds: [SellLinkId, slSellLinkId, tpSellLinkId],
        entryPosition: {
          ...entryPosition,
          size: qty
        },
        unfilledTime
      });
      orders.placeMarketOrder({
        key,
        qty,
      });

      //todo manage placeMarketOrder error
      // if (!orderId) {
      //   return trade(key).Kill({ exitReason: "placeMarketOrder error" })
      // } else {
      //   trade(key).update({ orderId })
      // }
    }
    else {
      if (tradingHelpers.startTime === 0) tradingHelpers.startTime = Date.now()
    }
  }

  if (orderStatus === "Filled") {
    traderBoy().send(`executeTrade ${key} at ${triggerPrice} after ${unfilledTime} s , ${strategy}`)

    orders.placeStopLoss({
      key,
      quantity: sellingQty,
      triggerPrice: entryPosition.LastSL,
    })
    orders.placeTakeProfit({
      key,
      quantity: sellingQty,
      triggerPrice: entryPosition.takeProfit
    })

    trade(key).update({
      orderStatus: "Untriggered",
    });
  }

  if (orderStatus === "Untriggered") {
    const history = coinsMap.get(key);
    const { inds, k } = history[history.length - 1];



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
      // const tp = triggerPrice * (1 + entryPosition.xPercent / 100)
      // if (lastPrice >= tp) {
      //    orders.exit({
      //     symbol,
      //     qty: sellingQty
      //   })
      //   trade(key).update({
      //     orderStatus: "idle",
      //     sellOrderId,
      //     exitReason: `take profit hit ${((tp - triggerPrice) / triggerPrice * 100).toFixed(2)} %, lastPrice: ${lastPrice}: ${symbol}`
      //   })
      // }
      if ((lastPrice - entryPosition.entry) / entryPosition.entry >= MaxTp(+interval)) {
        orders.exit({
          key,
          qty: sellingQty
        })
        trade(key).update({
          orderStatus: "idle",
          exitReason: `profit > MaxTp , ${MaxTp(+interval)}: ${key}`
        })
      }
      //* exit on breakout candle
      if (lastPrice >= k.c * (1 + inds.atr / k.c * 10)) {
        orders.exit({
          key,
          qty: sellingQty,
        });
        trade(key).update({
          orderStatus: "idle",
          exitReason: `exit do to spike surge higher than ${inds.atr / k.c * 7.5 * 100} %: ${key}, past price ${lastPrice}`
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
          key,
          nextSL
        })
        // update(symbol, {
        // brokeEven: true,
        //   orderStatus,
        // })
        if (be)
          traderBoy().send(`brokeEven: ${key}`);
      }
      //*exit if price fall before break even
      if (highestPrice > lastPrice * (1 + (entryPosition.xPercent / 100))) { // xPercent if not broke even yet
        orders.exit({
          key,
          qty: sellingQty
        })
        trade(key).update({
          orderStatus: "idle",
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
        orders.exit({
          key,
          qty: sellingQty,

        })
        trade(key).update({
          orderStatus: "idle",
          timedOut: true,
          exitReason: `${key} timedOut ${getMinutes()}`
        })
      } else {
        tradingHelpers.extraTime += 1000 * 60 * +interval * 2;
      }
    }
  }
  return;

}


export async function killAllTrades() {
  //todo sell all assets
  traderBoy().send('killing all trades ...')
  // Array.from(tradesState.entries()).forEach(([k, c]) => {
  //   if (c.orderStatus === "Untriggered") {
  //     orders.exit({
  //       symbol: getSymbol(k),
  //       qty: c.sellingQty
  //     })
  //   }
  // }
  // )
}
export async function ExecuteTrade(
  key: string,
  strategy: Strategies["name"],
) {
  await trade(key).create(strategy)
}

