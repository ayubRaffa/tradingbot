import { WebsocketClient } from "binance";
import { Strategies } from "./types";
import {
  CalculateSL_TP,
  MaxTp,
  strategy_conf,
  trade,
  tradesState,
} from "./risk-manager";
import { BInterval, getKey, getKeySects, getMinutes, IntervalMinutes } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
import { WsOptions } from "./config";
import { handleBinanceOrderBook } from "Handlers";
import { assetStore } from "candles_Process";
import Binance from 'node-binance-api';


// export let PrivateWsClient: WebsocketClient = null

export const initializePrivateWebSocket = () => {
  // if (PrivateWsClient) return
  // PrivateWsClient = new WebsocketClient(WsOptions)
  // PrivateWsClient.on("formattedMessage", async (res) => {
  //   console.log("🚀 ~ initializePrivateWebSocket ~ res:", res)
  // if (res.topic === "wallet")
  //   AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

  // if (res.topic === "execution") {
  //   const { side, execPrice, execFee, execQty, orderLinkId } = (
  //     res as executionTopic
  //   ).data[0];
  //   if (side === "Buy") {
  //     const k = getKeySects(orderLinkId)
  //     traderBoy().send(`executed, ${orderLinkId}`)
  //     trade(getKey(k.symbol, k.interval))
  //       .update({
  //         triggerPrice: +execPrice,
  //         orderStatus: "Filled",
  //         // usdtValue: +execValue,
  //         sellingQty: +execQty - +execFee, //todo
  //       });
  //   }
  // }
  // if (res.topic === "order") {
  //   const { orderStatus, side, cumExecValue, avgPrice, orderLinkId } = (res as orderTopic).data[0];
  //   if (side === "Sell") {
  //     const k = getKeySects(orderLinkId)
  //     const key = getKey(k.symbol, k.interval)
  //     if (orderStatus === "Filled")
  //       trade(key)
  //         .Kill({
  //           sellValue: +cumExecValue,
  //           price: +avgPrice,
  //           ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
  //         });
  //     else if (orderStatus === "Rejected")
  //       traderBoy().send(`order rejected:
  //                         ${key}
  //                         data: ${JSON.stringify(res[0])}`)

  //   }
  // }
  // })
  //   .subscribe(["!userData"], "main");
  try {
    new Binance(WsOptions)
      .websockets
      .userData(
        () => { },
        () => { },
        (e) => {
          console.log("execution Callback", e)

        },
        (e) => {
          // if (e.S==="BUY") {
          //   const ke = getKeySects(e.c.replace(/_/g, "."))
          //   traderBoy().send(`executed, ${order.clientOrderId}`)

          //   const fee = order.fills.reduce(
          //     (sum, f) => sum + Number(f.commission),
          //     0
          //   )
          //   console.log("🚀 ~ handleBinanceTickers ~ fee:", fee)
          //   console.log("🚀 ~ handleBinanceTickers ~ order.executedQty:", order.executedQty)
          //   // todo const sellingQty = order.fills[0].commissionAsset ==="BNB"
          //   trade(getKey(ke.symbol, ke.interval))
          //     .update({
          //       triggerPrice: Number(order.cummulativeQuoteQty) / Number(order.executedQty),
          //       orderStatus: "Filled",
          //       // usdtValue: +execValue,
          //       sellingQty: Number(order.executedQty) - fee, //todo
          //     });
          // }
          if (e.S === "SELL") {
            console.log("subscribed Callback", e)

            const k = getKeySects(e.c)
            const key = getKey(k.symbol, k.interval)
            if (e.X === "Filled")
              trade(key)
                .Kill({
                  // sellValue: +cumExecValue,
                  // price: +avgPrice,
                  ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
                });
            else
              traderBoy().send(`order rejected:
                                    ${key}
                                    data: ${JSON.stringify(e)}`)
          }
        },
        (e) => console.log("list status Callback", e)
      )

  } catch (error) {
    console.log("🚀 ~ initializePrivateWebSocket ~ error:", error)

  }
}
// initializePrivateWebSocket()

export async function handleBinanceTickers(res) {
  if (!tradesState.has(getKey(res.s, res.k.i))) return;


  const interval = res.k.i;
  const symbol = res.s;
  const key = getKey(symbol, interval)


  const k = res.k;

  const lastPrice = Number(k.close ?? k.c ?? k[4] ?? 0)


  const state = tradesState.get(key);

  if (!state.orderStatus) return;



  if (state.orderStatus === "Unfilled") {
    const [{ inds, k }] = assetStore.get(key).slice(-1);
    //* liquidity checks
    traderBoy().send(`unfilled state ${key}`)
    const { accumulatedSizes } = await handleBinanceOrderBook(
      symbol,
      lastPrice,
      (inds.atr / k.c) * 200,
      "toBuy",
    )
    console.log("🚀 ~ handleBinanceTickers ~ accumulatedSizes:", accumulatedSizes)

    const qty = Math.min(accumulatedSizes * lastPrice, state.size);

    if (qty < strategy_conf.MIN_SIZE)
      return trade(key).Kill({
        exitReason: `
          ${key}
          low liquidity size:${state.size * lastPrice}
           accumulatedSizesValue:${accumulatedSizes * lastPrice} `
      })

    trade(key).update({
      orderStatus: "Waiting",
      size: qty
    });
    const order = await orders.placeMarketOrder({
      key,
      qty,
    });

    if (!order) return
    const ke = getKeySects(order.clientOrderId.replace(/_/g, "."))
    traderBoy().send(`executed, ${order.clientOrderId}`)

    const fee = order.fills.reduce(
      (sum, f) => sum + Number(f.commission),
      0
    )
    console.log("🚀 ~ handleBinanceTickers ~ fee:", fee)
    console.log("🚀 ~ handleBinanceTickers ~ order.executedQty:", order.executedQty)
    // todo const sellingQty = order.fills[0].commissionAsset ==="BNB"
    trade(getKey(ke.symbol, ke.interval))
      .update({
        triggerPrice: Number(order.cummulativeQuoteQty) / Number(order.executedQty),
        orderStatus: "Filled",
        // usdtValue: +execValue,
        sellingQty: Number(order.executedQty) - fee, //todo
      });



  }

  else if (state.orderStatus === "Filled") {
    const history = assetStore.get(key);
    const { SL, TP, X } = CalculateSL_TP(state.triggerPrice, history[history.length - 1].inds.atr)


    traderBoy().send(`
      filled ${key} at ${state.triggerPrice}
      xPercent ${X * 100}
      size ${state.size}
      sl:${SL}
      tp:${TP}
      ${state.strategy}`)

    const orderLinkId_sl = `${key}.sl.${(Date.now() / 1_000).toFixed(0)}`
    const orderLinkId_tp = `${key}.tp.${(Date.now() / 1_000).toFixed(0)}`

    orders.placeTakeProfit({
      key,
      quantity: state.sellingQty,
      triggerPrice: TP,
      orderLinkId: orderLinkId_tp
    })
    orders.placeStopLoss({
      key,
      quantity: state.sellingQty,
      triggerPrice: SL,
      orderLinkId: orderLinkId_sl
    })


    trade(key).update({
      orderStatus: "Untriggered",
      xPercent: X * 100,
      orderLinkId_sl,
      orderLinkId_tp,
      TP,
      SL
    });
  }

  else if (state.orderStatus === "Untriggered") {
    // const history = assetStore.get(key);
    // const { inds, k } = history[history.length - 1];


    if ((lastPrice - state.triggerPrice) / state.triggerPrice >= MaxTp(IntervalMinutes(interval))) {
      orders.exit({
        key,
        qty: state.sellingQty
      })
      trade(key).update({
        orderStatus: "idle",
        exitReason: `profit > MaxTp , ${MaxTp(IntervalMinutes(interval))}: ${key}`
      })
    }
    // //* exit on breakout candle
    // if (lastPrice >= k.c * (1 + inds.atr / k.c * 10)) {
    //   orders.exit({
    //     key,
    //     qty: state.sellingQty,
    //   });
    //   trade(key).update({
    //     orderStatus: "idle",
    //     exitReason: `exit do to spike surge higher than ${inds.atr / k.c * 7.5 * 100} %: ${key}, past price ${lastPrice}`
    //   })
    // }



    // } else {
    // //* check for breakeven conditions
    // const { sl: nextSL, be } = computeSteppedSL(triggerPrice, lastPrice, entryPosition.xPercent)
    // if (nextSL > entryPosition.LastSL) {
    //   //todo await amendOrder
    //   trade(key).update({
    //     entryPosition: {
    //       ...entryPosition,
    //       LastSL: nextSL,
    //     },
    //     brokeEven: be,
    //   })
    //   orders.amendOrder({
    //     key,
    //     nextSL
    //   })
    //   // update(symbol, {
    //   // brokeEven: true,
    //   //   orderStatus,
    //   // })
    //   if (be)
    //     traderBoy().send(`brokeEven: ${key}`);
    // }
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
    // }


    //seize profit
    if (
      !state.timedOut &&
      state.createTime + strategy_conf.MAX_POSITION_HOLD * +interval < Date.now()
    ) {

      // const candlesHistory = assetStore.get(key).slice(-25, -1);
      // const isLowerHigh = candlesHistory.filter((candle) => candle.k.c > lastPrice);
      // if (isLowerHigh.length > 5) {
      orders.exit({
        key,
        qty: state.sellingQty,

      })
      trade(key).update({
        orderStatus: "idle",
        timedOut: true,
        exitReason: `${key} timedOut ${getMinutes()}`
      })
      // }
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
export async function TradeAtBinance(
  key: string,
  strategy: Strategies["name"],
) {
  await trade(key).create(strategy)
}

