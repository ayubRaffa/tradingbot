import { WebsocketClient } from "bybit-api";
import { executionTopic, orderTopic, tickersTopic } from "./types";
import {
  trade,
  tradesState,
} from "./risk-manager";
import { getKey, getKeySects, IntervalToMinutes, MaxTp } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
import { handleBybitOrderBook, handleBybitPublicTrade } from "Handlers";
import { assetStore } from "candles_Process";
import { BybitWsOptions, TRADE_CONF } from "config";
import { Strategies } from "types";
import { CalculateSL_TP } from "trades/sl_tp";
import { exit } from "process";




export let PrivateWsClient: WebsocketClient = null

export const initializePrivateWebSocket = () => {
  if (PrivateWsClient) return
  PrivateWsClient = new WebsocketClient(BybitWsOptions)
  PrivateWsClient.on("update", async (res) => {
    // if (res.topic === "wallet")
    //   AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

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



export async function handleBybitTickers(res: tickersTopic) {
  if (!tradesState.has(res.topic.slice(6))) return;


  const topicParts = res.topic.split('.');
  const symbol = topicParts[2];
  const interval = topicParts[1];
  const key = getKey(symbol, interval)


  const kline = res.data[0] || res.data;

  const lastPrice = Number(kline.close ?? kline.c ?? kline[4] ?? 0)


  const state = tradesState.get(key);


  if (!state.orderStatus) return;



  if (state.orderStatus === "Unfilled") {
    // const [{ inds, k }] = assetStore.get(key).slice(-1);
    //* liquidity checks
    // traderBoy().send(`unfilled state ${key}`)

    // const [spread] = await Promise.all([
    //   handleBybitOrderBook(
    //     symbol,
    //     // lastPrice,
    //     // (Math.abs(k.c - k.o) || inds.atr / k.o) * 100,
    //     // "toBuy",
    //   ),
    //   // handleBybitPublicTrade(symbol, .5)
    // ])

    // if (spread / lastPrice > 0.005)
    //   return trade(key).Kill({
    //     exitReason: `${key} : wide spread ${(spread / lastPrice * 100).toFixed(5)}%`
    //   })

    // if (trades.buyersNum > 30)
    //   trade(key).update({
    //     highTrades: true
    //   })

    // traderBoy().send(`
    //   ${key}
    //   orderBook: ${accumulatedSizes * lastPrice}
    //   trades :${JSON.stringify(trades)}`)

    // if (trades.buyersNum + trades.sellersNum >= 60)
    //   trade(key).update({ highTrades: true })

    const qty = state.size//Math.min(accumulatedSizes * lastPrice, state.size);

    // if (qty < TRADE_CONF.MIN_SIZE)
    //   return trade(key).Kill({
    //     exitReason: `
    //       ${key}
    //       low liquidity size:${state.size * lastPrice}
    //        accumulatedSizesValue:${accumulatedSizes * lastPrice} `
    //   })

    const orderLinkId = `${key}.buy.${(Date.now() / 1_000).toFixed(0)}`

    trade(key).update({
      orderStatus: "Waiting",
      orderLinkId,
      size: qty
    });

    orders.LimitBuy({
      key,
      qty,
      Price: assetStore.get(key).slice(-1)[0].k.c,//closing price of the last candle
      orderLinkId,
    });


  }

  else if (state.orderStatus === "Filled") {
    const history = assetStore.get(key);
    const { k, inds } = history[history.length - 1]
    const { SL, TP } = CalculateSL_TP(symbol,
      "bybit",
      state.triggerPrice,
      k.c,
      k.o,
      inds.atr,
      state.ratio

    )


    traderBoy().send(`
      filled ${key} at ${state.triggerPrice}
      size ${state.size}
      sl:${SL}
      tp:${TP}
      priceChange:${(k.c - k.o) / k.o}
      ${state.strategy}_${state.ratio}`)

    const orderLinkId_sl = `${key}.sl.${(Date.now() / 1_000).toFixed(0)}`
    const orderLinkId_tp = `${key}.tp.${(Date.now() / 1_000).toFixed(0)}`


    //! sl off
    orders.placeStopLoss({
      key,
      quantity: state.sellingQty,
      triggerPrice: SL,
      orderLinkId: orderLinkId_sl
    })
    orders.placeTakeProfit({
      key,
      quantity: state.sellingQty,
      triggerPrice: TP,
      orderLinkId: orderLinkId_tp
    })

    trade(key).update({
      orderStatus: "Untriggered",
      orderLinkId_sl,
      orderLinkId_tp,
      TP,
      SL
    });
  }

  else if (state.orderStatus === "Untriggered") {

    // if ((lastPrice - state.triggerPrice) / state.triggerPrice >= MaxTp(+interval)) {
    //   orders.exit({
    //     key,
    //     qty: state.sellingQty
    //   })
    //   trade(key).update({
    //     orderStatus: "idle",
    //     exitReason: `profit > MaxTp , ${MaxTp(+interval)}: ${key}`
    //   })
    // }

    if ((/kama/g).test(state.strategy)) {
      const candleHistory = assetStore.get(key)
      const { k, inds } = candleHistory[candleHistory.length - 1]
      if (
        inds.ma.ka.s < inds.ma.ka.m
        && k.c > state.triggerPrice * (1.004)
      ) {
        orders.exit({
          key,
          qty: state.sellingQty,
          price: lastPrice,
        })
        trade(key).update({
          orderStatus: "idle",
          exitReason: `kama reCross ,: ${key}`
        })
      }

    }



    if (
      !state.timedOut &&
      state.createTime + TRADE_CONF.TIMEOUT_CANDLE_COUNT * 60 * 1000 * IntervalToMinutes(interval) < Date.now()
    ) {
      orders.exit({
        key,
        qty: state.sellingQty,
        price: lastPrice
      })
      trade(key).update({
        orderStatus: "idle",
        exitReason: `timedOut ${key}`
      })
    }
  }
  return;

}


// export async function killAllTrades() {
//   //todo sell all assets
//   traderBoy().send('killing all trades ...')

// }
export async function TradeAtBybit(
  key: string,
  strategy: Strategies["name"],
  ratio: string
) {
  await trade(key).create(strategy, ratio)
}

