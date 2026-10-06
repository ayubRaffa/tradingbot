import { createKey, getKeySections, IntervalToMinutes, KeyToLinkId } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
// import { handleBinanceOrderBook } from "Handlers";
import { BOT_CONFIG, TRADE_CONF } from "config";
import { strategyReturn } from "types";
import { CalculateSL_TP } from "trades/sl_tp";
import { TradeValues } from "./types";
import { assetStore } from "candles_Process";
import { decideSize } from "./risk-manager";
import { subscribeToKlinesBinance, unsubscribeFromKlinesBinance } from "./api";



export async function handleBinanceTickers(res) {
  if (!TRADES_STATS.has(createKey(res.s, "bn", res.k.i))) return;


  const interval = res.k.i;
  const key = createKey(res.s, "bn", interval)


  const k = res.k;

  const lastPrice = Number(k.close ?? k.c ?? k[4] ?? 0)


  const state = TRADES_STATS.get(key);

  if (!state.orderStatus) return;





  else if (state.orderStatus === "Filled") {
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





    const orderLinkId_oco = KeyToLinkId(key, "oco")

    const result = await orders.placeOCO({
      key,
      quantity: state.sellingQty,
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

      if (lastPrice >= state.TP) {

        trade(key).Kill({
          exitTrade: true,
          exitReason: `profit > tp , ${state.TP}: ${key}`
        })
      } else
        if (lastPrice <= state.SL) {

          trade(key).Kill({
            exitTrade: true,
            exitReason: `price < sl , ${state.SL}: ${key}`
          })
        }
    }


    const TimeoutPeriod = (state.strategyInfo.p || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

    if (
      state.createTime + TimeoutPeriod < Date.now()
    ) {
      trade(key).Kill({
        exitTrade: true,
        exitReason: `timedOut ${key}`
      })
    }

  }



}

export const TRADES_STATS = new Map<string, TradeValues>()
export const trade = (key: string) => {
  try {
    const tradeState = TRADES_STATS.get(key)
    const { interval, symbol } = getKeySections(key)
    return {
      create: async (strategyInfo: strategyReturn) => {
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const coin = assetStore.get(key)
        if (!coin)
          return traderBoy().send(`coin not found ${key}: ${coin}`);



        const symbolCount = Array.from(TRADES_STATS.keys()).filter((k) => getKeySections(k).symbol === symbol).length

        if (symbolCount >= 1) {
          console.log(`trading twice forbidden  : ${symbol}`)
          return
        }



        TRADES_STATS.set(key, {
          orderStatus: "idle"
        })




        const size = await decideSize(key);
        if (!size)
          return TRADES_STATS.delete(key)



        const clientOrderId = `${key}.buy.${(Date.now() / 10_000).toFixed(0)}`

        const createTime = Date.now();


        trade(key).update({
          orderStatus: "Waiting",
          createTime,
          size,
          orderLinkId: clientOrderId,
          strategyInfo
        });

        const order = await orders.placeLimitOrder({
          key,
          qty: size,
          clientOrderId,
          price: strategyInfo.m.k.c,//closing price of the matching candle
        });

        if (!order) {
          return trade(key).Kill({ exitReason: "buy order error" })
        }
        traderBoy().send(`limit was set ${key}, price: ${strategyInfo.m.k.c}, qty: ${size}`)

        if (interval !== BOT_CONFIG.BINANCE_INTERVALS[0])
          subscribeToKlinesBinance([symbol], interval)

        setTimeout(() => {
          const status = TRADES_STATS.get(key)?.orderStatus
          //if order did not execute after a period of time => cancel
          if (status === "Unfilled" || status === "Waiting") {
            trade(key).update({ exitReason: `trade canceled ${key}` })
            trade(key).Kill({});
          }
        }, 5 * 60 * 1000 + 2500);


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
      Kill: async (options: { exitTrade?: boolean, exitReason?: string }) => {
        if (!tradeState) {
          console.log(`no trade to kill for this key: ${key} `)
          return
        }

        if (interval !== BOT_CONFIG.BINANCE_INTERVALS[0])
          unsubscribeFromKlinesBinance([symbol], interval)


        await Promise.all([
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

        // if (!TRADES_STATS.size) {
        //   await PrivateConnection.disconnect()
        //   PrivateConnection = null
        // }
      }
    }
  } catch (error) {
    traderBoy().send(`trade error: ${JSON.stringify(error)}`);

  }
}

export async function killAllTrades() {
  //todo sell all assets
  traderBoy().send('killing all trades ...')
  // Array.from(TRADES_STATS.entries()).forEach(([k, c]) => {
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
  strategyInfo: strategyReturn
) {
  await trade(key).create(strategyInfo)
}

