import { traderBoy } from "alerts/telegram"
import { assetStore } from "candles_Process"
import { BOT_CONFIG, TRADE_CONF } from "config"
import { TradeValues } from "trades/binance/types"
import { CalculateSL_TP } from "trades/exitStrategies"
import { OHLC, strategyReturn } from "types"
import { createKey, getKeySections, IntervalToMinutes, KeyToLinkId } from "utils"
import { decideSize } from "./risk-manager"
import orders from "./orders"
import { marketWs } from "./start"
import { MeanReversionExitStrategies } from "strategies/meanRevertion"
export const TRADES_STATS = new Map<string, TradeValues>()

let btcLastPrice: number

export async function handleMexcTickers(res: OHLC & { s: string, i: string }) {
  // if (res.s === "BTCUSDT") {
  //   btcLastPrice = +res.c
  //   return
  // }
  if (!TRADES_STATS.has(createKey(res.s, "mx", res.i))) return;

  const interval = res.i;
  const key = createKey(res.s, "mx", interval)



  const lastPrice = +res.c


  const state = TRADES_STATS.get(key);

  if (!state.orderStatus) return;





  else if (state.orderStatus === "Filled") {
    traderBoy(`
      filled ${key} at ${lastPrice}
      size ${state.size}
      ${state.strategyInfo.Strategies}_${state.strategyInfo.ratio}`)




    const { SL, TP } = CalculateSL_TP(
      key,
      lastPrice,
      state.strategyInfo.candle,
      state.strategyInfo.ratio
    )

    if (!SL || !TP) {
      trade(key).update({ orderStatus: "Untriggered" })
      traderBoy(`must set tpsl manually : ${key} ${state.strategyInfo.ratio}`)
      return
    }




    const orderLinkId_sl = KeyToLinkId(key, "sl")
    const orderLinkId_tp = KeyToLinkId(key, "tp")




    //! sl off
    const slOrderId = null //todo:orders.placeStopLoss({
    //   key,
    //   quantity: state.sellingQty,
    //   triggerPrice: SL,
    //   orderLinkId: orderLinkId_sl
    // })
    const tpOrderId = null //todo orders.placeTakeProfit({
    //   key,
    //   quantity: state.sellingQty,
    //   triggerPrice: TP,
    //   orderLinkId: orderLinkId_tp
    // })


    trade(key).update({
      orderStatus: "Untriggered",
      orderLinkId_sl: slOrderId && orderLinkId_sl,
      orderLinkId_tp: tpOrderId && orderLinkId_tp,
      TP,
      SL
    });

  }
  else if (state.orderStatus === "Untriggered") {
    const TimeoutPeriod = (state.strategyInfo.periods || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

    if (
      state.createTime + TimeoutPeriod < Date.now()
    ) {
      trade(key).Kill({
        exitTrade: true,
        price: lastPrice,
        exitReason: `timedOut ${key}`
      })
    }


    if (state.strategyInfo.exitStrategy === "reversion" && !state.meanReverted) {
      const doesRevert = MeanReversionExitStrategies(
        key,
        lastPrice,
        btcLastPrice,
        state.strategyInfo.meanOptions,
      )
      if (doesRevert) {
        trade(key).update({
          meanReverted: true
        })
        trade(key).Kill({
          exitReason: `mean reverted to normal: => exit  pnl: ${(lastPrice - state.triggerPrice) / state.triggerPrice * 100} % ${key}`,
          price: lastPrice,
          exitTrade: true
        })
      }
      return
    }
    if (!state.SL || !state.TP) return
    if (!state.orderLinkId_sl)
      if (lastPrice <= state.SL) {
        console.log("🚀 ~ handleMexcTickers ~ lastPrice:", lastPrice)
        console.log("🚀 ~ handleMexcTickers ~ state.SL:", state.SL)

        trade(key).Kill({
          exitTrade: true,
          price: lastPrice,
          exitReason: `price < sl , ${state.SL}: ${key}`
        })
      }


    if (!state.orderLinkId_tp)
      if (lastPrice >= state.TP) {
        console.log("🚀 ~ handleMexcTickers ~ state.TP:", state.TP)
        console.log("🚀 ~ handleMexcTickers ~ lastPrice:", lastPrice)

        trade(key).Kill({
          exitTrade: true,
          price: lastPrice,
          exitReason: `profit > tp , ${state.TP}: ${key}`
        })
      }


  }








}

export const trade = (key: string) => {
  try {
    const tradeState = TRADES_STATS.get(key)
    const { interval, symbol } = getKeySections(key)
    let t: NodeJS.Timeout
    return {
      create: async (strategyInfo: strategyReturn) => {
        console.log("🚀 ~ trade ~ strategyInfo:", strategyInfo)
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const tradedSymbol = Array.from(TRADES_STATS.keys())
          .find((k) => k.includes(symbol))

        if (tradedSymbol) {
          console.log(`trading twice forbidden  : ${key}`)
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

        // tradeState = TRADES_STATS.get(key)


        const order = await orders.placeLimitBuyOrder({
          key,
          qty: size,
          price: strategyInfo.candle.k.c,//closing price of the matching candle
          clientOrderId: orderLinkId,
        });

        if (!order) {
          return trade(key).Kill({ exitReason: "buy order error" })
        }

        traderBoy(`limit was set ${key}, price: ${strategyInfo.candle.k.c}, qty: ${size}`)


        if (interval !== BOT_CONFIG.INTERVALS.MX[0])
          marketWs.subscribeKlines([symbol], interval)

        setTimeout(() => {
          const status = TRADES_STATS.get(key)?.orderStatus
          //if order did not execute after a period of time => cancel
          if (status === "Waiting")
            trade(key).Kill({ exitReason: `trade canceled ${key}` });

        }, TRADE_CONF.CANCEL_LIMIT_TIMEOUT);

        // const TimeoutPeriod = (strategyInfo.periods || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

        // t = setTimeout(() => {
        //   // if (!tradeState.timedOut && tradeState.orderStatus === "Untriggered") {
        //   trade(key).Kill({ exitTrade: true, exitReason: `timedOut ${key}` })
        //   // }
        // }, TimeoutPeriod);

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

        if (interval !== BOT_CONFIG.INTERVALS.MX[0])
          marketWs.unsubscribeKlines([symbol], interval)

        clearTimeout(t);

        await Promise.all([
          orders.cancelOrder({
            key,
            sellOrderLinkId: tradeState.orderLinkId
          }),
          orders.cancelOrder({
            key,
            sellOrderLinkId: tradeState.orderLinkId_sl
          }),
          orders.cancelOrder({
            key,
            sellOrderLinkId: tradeState.orderLinkId_tp
          })
        ])
        const reason = options?.exitReason || tradeState?.exitReason || `conditional stop hit ${key}`

        if (options.exitTrade) {

          const order = await orders.placeLimitSellOrder({
            key,
            qty: tradeState.sellingQty,
            clientOrderId: KeyToLinkId(key, "sell"),
            price: options.price
          })
          if (order)
            traderBoy(`sell limit placed : ${reason}  ${key}`)
        } else {
          traderBoy(`trade canceled : ${reason}  ${key}`);
        }

        TRADES_STATS.delete(key);
      }
    }
  } catch (error) {
    traderBoy(`trade error: ${JSON.stringify(error)}`);

  }
}

// export async function ExitTrade(key: string, reason: string) {
//   await trade(key).Kill({ exitTrade: true, exitReason: reason })

// }

export async function TradeAtMexc(
  key: string,
  strategyInfo: strategyReturn
) {
  await trade(key).create(strategyInfo)
}
