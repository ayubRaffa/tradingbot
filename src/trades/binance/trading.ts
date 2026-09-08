import {
  getSymbolStatus,
  trade,
  tradesState,
} from "./risk-manager";
import { getKey, getKeySects, IntervalToMinutes } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
// import { handleBinanceOrderBook } from "Handlers";
import { assetStore } from "candles_Process";
import { TRADE_CONF } from "config";
import { InstrumentsState, OHLC, Strategies } from "types";
import { CalculateSL_TP } from "trades/sl_tp";
import { handleBinanceOrderBook } from "Handlers";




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





  else if (state.orderStatus === "Filled") {
    const { SL, TP } = CalculateSL_TP(
      key,
      lastPrice,
      state.matchCandle,
      state.ratio
    )

    if (!SL || !TP) return trade(key).update({ orderStatus: "Untriggered" })


    traderBoy().send(`
      filled ${key} at ${lastPrice}
      size ${state.size}
      sl:${SL}
      tp:${TP}
      ${state.strategy}_${state.ratio}`)


    const orderLinkId_oco = `${key}.oco.${(Date.now() / 1_000).toFixed(0)}`

    const result = await orders.placeOCO({
      key,
      quantity: state.sellingQty,
      // orderLinkId_Tp: orderLinkId_tp,
      // orderLinkId_Sl: orderLinkId_sl,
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
      // orderLinkId_sl,
      // orderLinkId_tp,
      orderLinkId_oco: result ? orderLinkId_oco : null,
      TP,
      SL,

    });

  }

  else if (state.orderStatus === "Untriggered") {
    if (!state.orderLinkId_oco) {
      // const orderLinkId_sl = `${key}.sl.${(Date.now() / 1_000).toFixed(0)}`
      // const orderLinkId_tp = `${key}.tp.${(Date.now() / 1_000).toFixed(0)}`

      if ((lastPrice - state.triggerPrice) / state.triggerPrice >= state.TP) {

        trade(key).Kill({
          exitTrade: true,
          exitReason: `profit > tp , ${state.TP}: ${key}`
        })
      } else
        if ((lastPrice - state.triggerPrice) / state.triggerPrice <= state.SL) {

          trade(key).Kill({
            exitTrade: true,
            exitReason: `price < sl , ${state.SL}: ${key}`
          })
        }
    }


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
  ratio: string,
  matchingCandle: InstrumentsState
) {
  await trade(key).create(strategy, ratio, matchingCandle)
}

