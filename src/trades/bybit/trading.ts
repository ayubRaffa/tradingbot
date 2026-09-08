import { TradeValues } from "./types";
import {
  decideSize,
  tradesState,
} from "./risk-manager";
import { getInterval, getSymbol, IntervalToMinutes } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
import { assetStore } from "candles_Process";
import { TRADE_CONF } from "config";
import { InstrumentsState, OHLC, Strategies } from "types";
import { CalculateSL_TP } from "trades/sl_tp";


export function setSlTp(key: string, lastPrice: number, state: TradeValues) {

  const { SL, TP } = CalculateSL_TP(
    key,
    lastPrice,
    state.matchingCandle,
    state.ratio
  )

  if (!SL || !TP) return trade(key).update({ orderStatus: "Untriggered" })

  traderBoy().send(`
      filled ${key} at ${lastPrice}
      size ${state.size}
      sl:${SL}
      tp:${TP}
      ${state.strategy}_${state.ratio}`)

  const orderLinkId_sl = `${key}.sl.${(Date.now() / 1_000).toFixed(0)}`
  const orderLinkId_tp = `${key}.tp.${(Date.now() / 1_000).toFixed(0)}`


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
    const tradeState = tradesState.get(key)
    const interval = getInterval(key)
    const symbol = getSymbol(key)
    let t: NodeJS.Timeout
    return {
      create: async (strategy: Strategies["name"], ratio: string, matchingCandle:InstrumentsState) => {
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const symbolCount = Array.from(tradesState.keys()).filter((k) => getSymbol(k) === symbol).length

        if (symbolCount >= 1)
          return traderBoy().send(`trading twice forbidden  : ${symbol}`);


        const coin = assetStore.get(key)
        if (!coin) {
          traderBoy().send(`coin not found ${key}: ${coin}`);
          return
        }

        const size = await decideSize(key);
        if (!size) return;

        const createTime = Date.now();



        const orderLinkId = `${key}.buy.${(Date.now() / 1_000).toFixed(0)}`

        orders.LimitBuy({
          key,
          qty: size,
          Price: matchingCandle.k.c,//closing price of the matching candle
          orderLinkId,
        });


        tradesState.set(key, {
          orderStatus: "Waiting",
          size,
          createTime,
          strategy,
          ratio,
          orderLinkId,
          matchingCandle
        })

        traderBoy().send(`limit was set ${key}, price: ${matchingCandle.k.c}, qty: ${size}`)



        // if (interval !== BOT_CONFIG.BYBIT_INTERVALS[0])
        //   subscribeToKlines([symbol], interval)

        setTimeout(() => {
          const status = tradesState.get(key)?.orderStatus
          //if order did not execute after a period of time => cancel
          if (status === "Waiting")
            trade(key).Kill({ exitReason: `trade canceled ${key}` });

        }, 5 * 60 * 1000);


        t = setTimeout(() => {
          if (!tradeState.timedOut && tradeState.orderStatus === "Untriggered") {
            orders.exit({
              key,
              qty: tradeState.sellingQty,
            })
            trade(key).Kill({ exitReason: `timedOut ${key}` })
          }
        }, TRADE_CONF.TIMEOUT_CANDLE_COUNT * 60 * 1000 * IntervalToMinutes(interval));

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
      Kill: async (options: { sellValue?: number, price?: number, exitReason?: string }) => {
        if (!tradeState) {
          traderBoy().send(`no trade to kill for this key: ${key} `)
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

        traderBoy().send(`exit: ${reason}
          time: ${(Date.now() - tradeState.createTime) / (1000 * 60)}
          `);

        tradesState.delete(key);
      }
    }
  } catch (error) {
    traderBoy().send(`trade error: ${JSON.stringify(error)}`);

  }
}


export async function TradeAtBybit(
  key: string,
  strategy: Strategies["name"],
  ratio: string,
  matchingCandle:InstrumentsState
) {
  await trade(key).create(strategy, ratio, matchingCandle)
}

