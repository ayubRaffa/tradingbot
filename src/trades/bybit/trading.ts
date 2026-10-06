import { TradeValues } from "./types";
import {
  decideSize,
} from "./risk-manager";
import { getKeySections, IntervalToMinutes, KeyToLinkId } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
import { assetStore } from "candles_Process";
import { TRADE_CONF } from "config";
import { strategyReturn } from "types";
import { CalculateSL_TP } from "trades/sl_tp";

export const TRADES_STATS = new Map<string, TradeValues>()

export function setSlTp(key: string, lastPrice: number, state: TradeValues) {
  traderBoy().send(`
      filled ${key} at ${lastPrice}
      size ${state.size}
      ${state.strategyInfo.s}_${state.strategyInfo.r}`)

  const { SL, TP } = CalculateSL_TP(
    key,
    lastPrice,
    state.strategyInfo.m,
    state.strategyInfo.r
  )

  if (!SL || !TP) {
    trade(key).update({ orderStatus: "Untriggered" })
    traderBoy().send(`must set tpsl manually : ${key} ${state.strategyInfo.r}`)
    return
  }




  const orderLinkId_sl = KeyToLinkId(key, "sl")
  const orderLinkId_tp = KeyToLinkId(key, "tp")


  trade(key).update({
    orderStatus: "Untriggered",
    orderLinkId_sl,
    orderLinkId_tp,
    TP,
    SL
  });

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


}

export const trade = (key: string) => {
  try {
    let tradeState = TRADES_STATS.get(key)
    const { interval, symbol } = getKeySections(key)
    let t: NodeJS.Timeout
    return {
      create: async (strategyInfo: strategyReturn) => {
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const symbolCount = Array.from(TRADES_STATS.keys()).filter((k) => getKeySections(k).symbol === symbol).length

        if (symbolCount >= 1) {
          console.log(`trading twice forbidden  : ${symbol}`)
          return
        }


        const coin = assetStore.get(key)
        if (!coin) {
          traderBoy().send(`coin not found ${key}: ${coin}`);
          return
        }

        const size = await decideSize(key);
        if (!size) return;

        const createTime = Date.now();



        const orderLinkId = KeyToLinkId(key, "buy")


        TRADES_STATS.set(key, {
          orderStatus: "Waiting",
          size,
          createTime,
          orderLinkId,
          strategyInfo
        })

        tradeState = TRADES_STATS.get(key)


        const order = await orders.LimitBuy({
          key,
          qty: size,
          Price: strategyInfo.m.k.c,//closing price of the matching candle
          orderLinkId,
        });
        if (!order) {
          return trade(key).Kill({ exitReason: "buy order error" })
        }
        traderBoy().send(`limit was set ${key}, price: ${strategyInfo.m.k.c}, qty: ${size}`)



        // if (interval !== BOT_CONFIG.BYBIT_INTERVALS[0])
        //   subscribeToKlines([symbol], interval)

        setTimeout(() => {
          const status = TRADES_STATS.get(key)?.orderStatus
          //if order did not execute after a period of time => cancel
          if (status === "Waiting")
            trade(key).Kill({ exitReason: `trade canceled ${key}` });

        }, 5 * 60 * 1000 + 2500);

        const TimeoutPeriod = (strategyInfo.p || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

        t = setTimeout(() => {
          // if (!tradeState.timedOut && tradeState.orderStatus === "Untriggered") {
          trade(key).Kill({ exitTrade: true, exitReason: `timedOut ${key}` })
          // }
        }, TimeoutPeriod);

      },
      update: (values: TradeValues) => {
        if (!tradeState) {
          traderBoy().send(`no trade for this key: ${key} `)
          return
        }



        Object.keys(values).forEach((v) => {
          if (values[v]) {
            tradeState[v] = values[v];
          }
        });
      },
      Kill: async (options: { exitTrade?: boolean, sellValue?: number, price?: number, exitReason?: string, }) => {
        if (!tradeState) {
          console.log(`no trade to kill for this key: ${key} `)
          return
        }

        // if (interval !== BOT_CONFIG.BYBIT_INTERVALS[0])
        //   unsubscribeFromKlines([symbol], interval)

        clearTimeout(t);

        await Promise.all([
          orders.cancelOrder({
            key,
            OrderLinkId: tradeState.orderLinkId
          }),
          orders.cancelOrder({
            key,
            OrderLinkId: tradeState.orderLinkId_sl
          }),
          orders.cancelOrder({
            key,
            OrderLinkId: tradeState.orderLinkId_tp
          })
        ])

        const reason = options?.exitReason || tradeState?.exitReason || `conditional stop hit ${key}`

        if (options.exitTrade) {

          const order = orders.exit({
            key,
            qty: tradeState.sellingQty
          })
          if (order)
            traderBoy().send(`coin sold : ${reason}`)
        } else {
          traderBoy().send(`trade canceled : ${reason} `);
        }

        TRADES_STATS.delete(key);
      }
    }
  } catch (error) {
    traderBoy().send(`trade error: ${JSON.stringify(error)}`);

  }
}


export async function TradeAtBybit(
  key: string,
  strategyInfo: strategyReturn
) {
  await trade(key).create(strategyInfo)
}

