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
import { CalculateSL_TP } from "trades/exitStrategies";

export const TRADES_STATS = new Map<string, TradeValues>()

export function setSlTp(key: string, lastPrice: number, state: TradeValues) {
  traderBoy(`
      filled ${key} at ${lastPrice}
      size ${state.size}
      ${state.strategyInfo.Strategies}_${state.strategyInfo.ration}`)

  const { SL, TP } = CalculateSL_TP(
    key,
    lastPrice,
    state.strategyInfo.candle,
    state.strategyInfo.ration
  )

  if (!SL || !TP) {
    trade(key).update({ orderStatus: "Untriggered" })
    traderBoy(`must set tpsl manually : ${key} ${state.strategyInfo.ration}`)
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
          traderBoy(`coin not found ${key}: ${coin}`);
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
          Price: strategyInfo.candle.k.c,//closing price of the matching candle
          orderLinkId,
        });
        if (!order) {
          return trade(key).Kill({ exitReason: "buy order error" })
        }
        traderBoy(`limit was set ${key}, price: ${strategyInfo.candle.k.c}, qty: ${size}`)



        // if (interval !== BOT_CONFIG.BYBIT_INTERVALS[0])
        //   subscribeToKlines([symbol], interval)

        setTimeout(() => {
          const status = TRADES_STATS.get(key)?.orderStatus
          //if order did not execute after a period of time => cancel
          if (status === "Waiting")
            trade(key).Kill({ exitReason: `trade canceled ${key}` });

        }, 5 * 60 * 1000 + 2500);

        const TimeoutPeriod = (strategyInfo.periods || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

        t = setTimeout(() => {
          // if (!tradeState.timedOut && tradeState.orderStatus === "Untriggered") {
          trade(key).Kill({ exitTrade: true, exitReason: `timedOut ${key}` })
          // }
        }, TimeoutPeriod);

      },
      update: (values: TradeValues) => {
        if (!tradeState) {
          traderBoy(`no trade for this key: ${key} `)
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

          const order = await orders.exit({
            key,
            qty: tradeState.sellingQty
          })
          if (order)
            traderBoy(`coin sold : ${reason}`)
        } else {
          traderBoy(`trade canceled : ${reason} `);
        }

        TRADES_STATS.delete(key);
      }
    }
  } catch (error) {
    traderBoy(`trade error: ${JSON.stringify(error)}`);

  }
}

export async function ExitTrade(key: string, reason: string) {
  await trade(key).Kill({ exitTrade: true, exitReason: reason })

}
export async function TradeAtBybit(
  key: string,
  strategyInfo: strategyReturn
) {
  await trade(key).create(strategyInfo)
}

