import {
  CalculateSL_TP,
  trade,
  tradesState,
} from "./risk-manager";
import { getKey, getKeySects, getMinutes, IntervalMinutes, MaxTp } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
import { handleBinanceOrderBook } from "Handlers";
import { assetStore } from "candles_Process";
import Binance from 'node-binance-api';
import { BinanceWsOptions, TRADE_CONF } from "config";
import { Strategies } from "types";



export const initializePrivateWebSocket = () => {
  try {
    new Binance(BinanceWsOptions)
      .websockets
      .userData(
        () => { },
        () => { },
        (e) => {
          if (e.S === "SELL") {
            // console.log("execution Callback", e)

            const k = getKeySects(e.c.replace(/_/g, "."))
            const key = getKey(k.symbol, k.interval)
            if (e.X === "FILLED")
              trade(key)
                .Kill({
                  // sellValue: +cumExecValue,
                  // price: +avgPrice,
                  ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
                });
            // else
            //   traderBoy().send(`e.x !== filled:
            //                         ${key}
            //                         data: ${JSON.stringify(e)}`)
          }
        },
        (e) => {
          console.log("🚀 ~ subscribed callback ~ e:", e)

        },
        (e) => {
          // console.log("list status Callback", e)
        }
      )

  } catch (error) {
    console.log("🚀 ~ initializePrivateWebSocket ~ error:", error)

  }
}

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
      (inds.atr / k.c) * 100 * 2,
      "toBuy",
    )
    console.log("🚀 ~ handleBinanceTickers ~ accumulatedSizes:", accumulatedSizes)

    const qty = Math.min(accumulatedSizes * lastPrice, state.size);

    if (qty < TRADE_CONF.MIN_SIZE)
      return trade(key).Kill({
        exitReason: `
          ${key}
          low liquidity size:${state.size * lastPrice}
           accumulatedSizesValue:${accumulatedSizes * lastPrice} `
      })
    console.count("unfilled")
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
    console.count("filled")
    const HTF_atr = state.HTF_atr
    const history = assetStore.get(key);
    const { SL, TP, X } = CalculateSL_TP(state.triggerPrice, history[history.length - 1].inds.atr, HTF_atr)


    traderBoy().send(`
      filled ${key} at ${state.triggerPrice}
      xPercent ${X * 100}
      size ${state.size}
      sl:${SL}
      tp:${TP}
      ${state.strategy}`)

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

    trade(key).update({
      orderStatus: "Untriggered",
      xPercent: X * 100,
      orderLinkId_sl,
      orderLinkId_tp,
      orderLinkId_oco,
      TP,
      SL
    });

  }

  else if (state.orderStatus === "Untriggered") {

    if ((lastPrice - state.triggerPrice) / state.triggerPrice >= MaxTp(IntervalMinutes(interval))) {
      trade(key).Kill({
        exitTrade: true,
        exitReason: `profit > MaxTp , ${MaxTp(IntervalMinutes(interval))}: ${key}`
      })
    }


    if (
      !state.timedOut &&
      state.createTime + TRADE_CONF.MAX_POSITION_HOLD * +interval < Date.now()
    ) {
      trade(key).Kill({
        exitTrade: true,
        exitReason: `${key} timedOut ${getMinutes()}`
      })
    }

    // if (state.highestPrice > lastPrice * (1 + (state.xPercent / 100))) {
    //   trade(key).Kill({
    //     exitReason: `trailing stop exit: highestPrice ${state.highestPrice} lastPrice:${lastPrice} x:${state.xPercent}`,
    //     exitTrade: true
    //   })
    // } else if (lastPrice > (state.highestPrice || 0)) trade(key).update({ highestPrice: lastPrice })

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
  HTF_atr: number
) {
  await trade(key).create(strategy, HTF_atr)
}

