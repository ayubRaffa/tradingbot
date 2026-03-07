import {
  trade,
  tradesState,
} from "./risk-manager";
import { getKey, getKeySects, IntervalToMinutes } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
// import { handleBinanceOrderBook } from "Handlers";
import { assetStore } from "candles_Process";
import { configurationWebsocketAPI, TRADE_CONF } from "config";
import { Strategies } from "types";
import { CalculateSL_TP } from "trades/sl_tp";


import { Spot } from '@binance/spot';
import { handleBinanceOrderBook } from "Handlers";


const privateWsClient = new Spot({ configurationWebsocketAPI });
export async function initializePrivateWebSocket() {

  const connection = await privateWsClient.websocketAPI.connect();
  // await connection.sessionLogon();

  const { stream } = await connection.userDataStreamSubscribeSignature();

  stream.on("message", (msg) => {
    if (msg.e === "eventStreamTerminated") {
      setTimeout(initializePrivateWebSocket, 1000);
    }

    switch (msg?.e) {
      case "balanceUpdate":
        // console.log(msg);
        break;
      case "outboundAccountPosition":
        // console.log(msg);
        break;
      case "executionReport":
        console.log("🚀 ~ initializePrivateWebSocket ~ e:", msg)
        if (msg.S === "SELL") {
          const k = getKeySects(msg.c.replace(/_/g, "."))
          const key = getKey(k.symbol, k.interval)
          if (msg.X === "FILLED")
            trade(key)
              .Kill({
                ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
              });

          else if (msg.x === "Expired") {
            console.log("🚀 ~ order Expired", msg)
            traderBoy().send(`order Expired:
              ${key}
              msg: ${JSON.stringify(msg)}`)
          }
        }
        break;
      default:
        console.log("unhandled response", msg);
    }
  });


}

// export const initializePrivateWebSocket = () => {
//   try {
//     console.log("🚀 ~ initializePrivateWebSocket ~ BinanceWsOptions:", BinanceWsOptions)
//     new Binance(BinanceWsOptions)
//       .websockets
//       .subscribe(
//         "userDataStream",
//         (e) => {
//           console.log("🚀 ~ initializePrivateWebSocket ~ e:", e)
//           if (e.S === "SELL") {
//             // console.log("execution Callback", e)

//             const k = getKeySects(e.c.replace(/_/g, "."))
//             const key = getKey(k.symbol, k.interval)
//             if (e.X === "FILLED")
//               trade(key)
//                 .Kill({
//                   // sellValue: +cumExecValue,
//                   // price: +avgPrice,
//                   ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
//                 });
//             // else
//             //   traderBoy().send(`e.x !== filled:
//             //                         ${key}
//             //                         data: ${JSON.stringify(e)}`)
//           }
//         },
//         (e) => {
//           console.log("🚀 ~ subscribed callback ~ e:", e)

//         },
//         (e) => {
//           // console.log("list status Callback", e)
//         }
//       )
//     createBinanceUserStream({
//       apiKey: process.env.BINANCE_DEMO_KEY!,
//       apiSecret: process.env.BINANCE_DEMO_SECRET!,
//       environment: "demo",

//       onEvent: (event) => {
//         console.log("USER EVENT:", event);

//         if (event.e === "executionReport" && event.X === "FILLED") {
//           console.log("Order filled:", event.s);
//         }
//       },
//     });
//   } catch (error) {
//     console.log("🚀 ~ initializePrivateWebSocket ~ error:", error)

//   }

//   // const c = new WebsocketClient({
//   //   api_key: "1h69oT0JpYYJ3RsWHDMvTMNUWEEiZNfsxgWI7bnI2CA0gOeZmWk1ghFYHf28mIht",
//   //   api_secret: "J49X7VwdNTumrJVHeyVx2hmku4C0ibBPR7qtzi5jMe2PllMlIMQ8mpVOGhX5zJn6",
//   //   demoTrading: true,
//   // })
//   // c.on('message', (data) => {
//   //   console.log('raw message received ', JSON.stringify(data, null, 2));
//   // });
//   // c.on('open', (data) => {
//   //   console.log('connection opened open:', data.wsKey, data.wsUrl);
//   // });
//   // // receive notification when a ws connection is reconnecting automatically
//   // c.on('reconnecting', (data) => {
//   //   console.log('ws automatically reconnecting.... ', data?.wsKey);
//   // });

//   // // receive notification that a reconnection completed successfully (e.g use REST to check for missing data)
//   // c.on('reconnected', (data) => {
//   //   console.log('ws has reconnected ', data?.wsKey);
//   // });

//   // // Recommended: receive error events (e.g. first reconnection failed)
//   // c.on('exception', (data) => {
//   //   console.log('ws saw error ', data?.wsKey);
//   // });
//   // c.subscribeSpotUserDataStream();
// }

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
    // const [{ k, inds }] = assetStore.get(key).slice(-1);
    //* liquidity checks
    // traderBoy().send(`unfilled state ${key}`)
    const spread = await handleBinanceOrderBook(
      symbol,
      // lastPrice,
      // (Math.abs(k.c - k.o) || inds.atr / k.o) * 100,
      // "toBuy",
    )


    if (spread / lastPrice > 0.0025)
      return trade(key).Kill({
        exitReason: `${key} : wide spread ${(spread / lastPrice * 100).toFixed(5)}%`
      })

    const qty = state.size //Math.min(accumulatedSizes * lastPrice, state.size);

    // if (qty < TRADE_CONF.MIN_SIZE)
    //   return trade(key).Kill({
    //     exitReason: `
    //       ${key}
    //       low liquidity size:${state.size * lastPrice}
    //        accumulatedSizesValue:${accumulatedSizes * lastPrice} `
    //   })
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

    const fee = order.fills.reduce(
      (sum, f) => sum + Number(f.commission),
      0
    )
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
    //todo toggle stop loss on and off
    const history = assetStore.get(key);
    const { k } = history[history.length - 1]
    const { SL, TP } = CalculateSL_TP(
      symbol,
      "binance",
      state.triggerPrice,
      k.c,
      k.o,
      state.ratio
    )


    traderBoy().send(`
      filled ${key} at ${state.triggerPrice}
      size ${state.size}
      sl:${SL}
      tp:${TP}
      priceChangePrct:${(k.c - k.o) / k.o}
      ${state.strategy}_${state.ratio}`)

    const orderLinkId_sl = `${key}.sl.${(Date.now() / 1_000).toFixed(0)}`
    const orderLinkId_tp = `${key}.tp.${(Date.now() / 1_000).toFixed(0)}`
    const orderLinkId_oco = `${key}.oco.${(Date.now() / 1_000).toFixed(0)}`

    orders.placeOCO({
      key,
      quantity: state.sellingQty,
      orderLinkId_Tp: orderLinkId_tp,
      orderLinkId_Sl: orderLinkId_sl,
      slPrice: SL,
      tpPrice: TP,
      listClientOrderId: orderLinkId_oco
    })
    // orders.placeStopLoss({
    //   key,
    //   quantity: state.sellingQty,
    //   orderLinkId: state.orderLinkId_sl,
    //   triggerPrice: state.SL
    // })

    // orders.placeTakeProfit({
    //   key,
    //   quantity: state.sellingQty,
    //   orderLinkId: state.orderLinkId_tp,
    //   triggerPrice: state.TP
    // })


    trade(key).update({
      orderStatus: "Untriggered",
      orderLinkId_sl,
      orderLinkId_tp,
      orderLinkId_oco,
      TP,
      SL
    });

  }

  else if (state.orderStatus === "Untriggered") {

    // if ((lastPrice - state.triggerPrice) / state.triggerPrice >= MaxTp(IntervalToMinutes(interval))) {
    //   trade(key).Kill({
    //     exitTrade: true,
    //     exitReason: `profit > MaxTp , ${MaxTp(IntervalToMinutes(interval))}: ${key}`
    //   })
    // }

    // if (lastPrice < state.SL) {
    //   orders.placeStopLoss({
    //     key,
    //     quantity: state.sellingQty,
    //     orderLinkId: state.orderLinkId_sl,
    //     triggerPrice: state.SL
    //   })

    //   trade(key).Kill({
    //     // exitTrade: true,
    //     exitReason: `stop loss ,lastPrice: ${lastPrice} sl: ${state.SL} : ${key}`
    //   })
    // }
    // if (lastPrice > state.TP) {
    //   orders.placeTakeProfit({
    //     key,
    //     quantity: state.sellingQty,
    //     orderLinkId: state.orderLinkId_tp,
    //     triggerPrice: state.TP
    //   })
    //   trade(key).Kill({
    //     // exitTrade: true,
    //     exitReason: `take profit hit ,lastPrice: ${lastPrice} tp: ${state.TP} : ${key}`
    //   })
    // }

    if (
      state.createTime + TRADE_CONF.TIMEOUT_CANDLE_COUNT * 60 * 1000 * IntervalToMinutes(interval) < Date.now()
    ) {
      trade(key).Kill({
        exitTrade: true,
        exitReason: `timedOut ${key}`
      })
    }
  }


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
  ratio: string
) {
  await trade(key).create(strategy, ratio)
}

