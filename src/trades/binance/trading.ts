import {
  trade,
  tradesState,
} from "./risk-manager";
import { getKey, getKeySects, IntervalToMinutes } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
// import { handleBinanceOrderBook } from "Handlers";
import { TRADE_CONF } from "config";
import { InstrumentsState, OHLC, Strategies, strategyReturn } from "types";
import { CalculateSL_TP } from "trades/sl_tp";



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
    traderBoy().send(`
      filled ${key} at ${lastPrice}
      size ${state.size}
      ${state.strategyInfo.s}_${state.strategyInfo.r}`)

    const TimeoutPeriod = (state.strategyInfo.p || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

    if (
      state.createTime + TimeoutPeriod < Date.now()
    ) {
      trade(key).Kill({
        exitTrade: true,
        exitReason: `timedOut ${key}`
      })
    }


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





    const orderLinkId_oco = `${key}.oco.${(Date.now() / 1_000).toFixed(0)}`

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
  strategyInfo: strategyReturn
) {
  await trade(key).create(strategyInfo)
}

