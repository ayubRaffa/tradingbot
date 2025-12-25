import { WebsocketClient } from "bybit-api";
import { executionTopic, orderTopic, Strategies, tickersTopic, walletTopic } from "./types";
import {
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
    // if (res.topic === "wallet")
    //   AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

    if (res.topic === "execution") {
      const { side, execPrice, execFee, execQty, orderLinkId } = (
        res as executionTopic
      ).data[0];
      if (side === "Buy") {
        const k = getKeySects(orderLinkId)
        traderBoy().send(`executed, ${orderLinkId}`)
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
      if (side === "Sell") {
        const k = getKeySects(orderLinkId)
        const key = getKey(k.symbol, k.interval)
        if (orderStatus === "Filled")
          trade(key)
            .Kill({
              sellValue: +cumExecValue,
              price: +avgPrice,
              ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
            });
        else if (orderStatus === "Rejected")
          traderBoy().send(`order rejected:
                            ${key}
                            data: ${JSON.stringify(res[0])}`)

      }
    }
  })
    .subscribe(["order", "wallet", "execution"], "v5Private");

}



export async function handleTickers(res: tickersTopic) {
  if (!tradesState.has(res.topic.slice(6))) return;


  const topicParts = res.topic.split('.');
  const symbol = topicParts[2];
  const interval = topicParts[1];
  const key = getKey(symbol, interval)


  const kline = res.data[0] || res.data;

  const lastPrice = Number(kline.close ?? kline.c ?? kline[4] ?? 0)


  const {
    entryPosition,
    strategy,
    triggerPrice,
    orderStatus,
    sellingQty,
    brokeEven,
    timedOut,
  } = tradesState.get(key);


  if (!orderStatus) return;



  if (orderStatus === "Unfilled") {
    // const unfilledTime = (Date.now() - tradingHelpers.startTime) / 1000
    // if (lastPrice >= entryPosition.entry) {
    //* liquidity checks
    traderBoy().send(`unfilled state ${key}`)
    const { accumulatedSizes } = await handleOrderBook(
      symbol,
      lastPrice,
      entryPosition.xPercent / strategy_conf.X_PERCENT_MULTIPLIER,
      "toBuy",
    )

    const qty = Math.min(accumulatedSizes * lastPrice, entryPosition.size);

    if (qty < strategy_conf.MIN_SIZE)
      return trade(key).Kill({
        exitReason: `
          ${key}
          low liquidity size:${entryPosition.size * lastPrice}
           accumulatedSizesValue:${accumulatedSizes * lastPrice}  xPercent ${entryPosition.xPercent}`
      })

    trade(key).update({
      orderStatus: "Waiting",
      entryPosition: {
        ...entryPosition,
        size: qty
      },
      // unfilledTime
    });
    orders.placeMarketOrder({
      key,
      qty,
    });


    // }
    // else {
    //   if (tradingHelpers.startTime === 0) tradingHelpers.startTime = Date.now()
    // }
  }

  if (orderStatus === "Filled") {
    traderBoy().send(`
      filled ${key} at ${triggerPrice}
      xPercent ${entryPosition.xPercent}
      size ${entryPosition.size}
      ${strategy}`)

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
      // if (highestPrice > lastPrice * (1 + (entryPosition.xPercent / 100))) { // xPercent if not broke even yet
      //   orders.exit({
      //     key,
      //     qty: sellingQty
      //   })
      //   trade(key).update({
      //     orderStatus: "idle",
      //     exitReason: `trailing stop exit: highestPrice ${highestPrice} lastPrice:${lastPrice} x:${entryPosition.xPercent}`
      //   })
      // } else if (k.c > (highestPrice || 0)) trade(key).update({ highestPrice: k.c })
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

