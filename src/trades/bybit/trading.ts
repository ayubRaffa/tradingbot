import { TradeValues } from "./types";
import {
  decideSize,
  getCoinEquity,
} from "./risk-manager";
import { createKey, getKeySections, IntervalToMinutes, KeyToLinkId, LinkIdToKey } from "../../utils";
import { traderBoy } from "alerts/telegram";
import orders from "./orders";
import { assetStore } from "candles_Process";
import { BOT_CONFIG, TRADE_CONF } from "config";
import { strategyReturn } from "types";
import { CalculateSL_TP, MeanReversionExitStrategy } from "strategies/exitStrategies";
import { restClient, subscribeToKlines, unsubscribeFromKlines } from "./api";
import { bybitAnnouncement } from "./announcements";

export const TRADES_STATS = new Map<string, TradeValues>()
let btcLastPrice: number
export async function handleBybitTickers(res) {
  if (res.topic.includes("BTCUSDT")) {
    btcLastPrice = Number(res.data[0].close ?? res.data[0].c)
    return
  }
  const topicParts = res.topic.split('.');
  const symbol = topicParts[2];
  const interval = topicParts[1];
  if (!TRADES_STATS.has(createKey(symbol, "by", interval))) return;

  const kline = res.data[0];

  // if (!res || !res.topic || !res.data) return null;



  const lastPrice = Number(kline.close ?? kline.c ?? kline[4] ?? 0)
  const key = createKey(symbol, "by", interval)
  const state = TRADES_STATS.get(key);

  if (!state.orderStatus) return;



  if (state.orderStatus === "Untriggered") {
    const TimeoutPeriod = (state.strategyInfo.periods || TRADE_CONF.TIMEOUT_CANDLE_COUNT) * 60 * 1000 * IntervalToMinutes(interval)

    if (
      state.createTime + TimeoutPeriod < Date.now()
    ) {
      trade(key).Kill({
        exitTrade: true,
        price: lastPrice,
        exitReason: `timedOut  pnl: ${(lastPrice - state.triggerPrice) / state.triggerPrice * 100} % ${key}`
      })
    }


    if (
      state.strategyInfo.exitStrategy === "reversion"
      && !state.meanReverted
      && kline.confirm
    ) {
      const doesRevert = MeanReversionExitStrategy({
        key,
        meanOptions: state.strategyInfo.meanOptions,
        assetLastPrice: lastPrice,
        btcLastPrice,
      })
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

export function setSlTp(key: string, lastPrice: number, state: TradeValues, status = "filled") {
  if (state.orderStatus !== "Filled") {
    console.error("state.orderStatus !== Filled  ", key)
    return
  }
  traderBoy(`
      ${status} ${key} at ${lastPrice}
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
    console.log(`must set tpsl manually : ${key} ${state.strategyInfo.ratio}`)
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

        const symbolCount = Array.from(TRADES_STATS.keys()).filter((k) => getKeySections(k).symbol === symbol).length

        if (symbolCount >= 1) {
          console.log(`trading twice forbidden  : ${key}`)
          return
        }


        const coin = assetStore.get(key)
        if (!coin) {
          traderBoy(`coin not found ${key}: ${coin}`);
          return
        }

        TRADES_STATS.set(key, {
          orderStatus: "idle"
        })

        // const [size, { classification }] = await Promise.all([
        // ])

        const size = await decideSize(key)
        if (!size)
          return TRADES_STATS.delete(key)

        const { classification } = await bybitAnnouncement(key)
        if (classification === "DELISTING_ANNOUNCED")
          return TRADES_STATS.delete(key)



        const createTime = Date.now();

        const orderLinkId = KeyToLinkId(key, "buy")


        TRADES_STATS.set(key, {
          orderStatus: "Waiting",
          size,
          createTime,
          orderLinkId,
          strategyInfo
        })



        const order = await orders.PlaceLimitBuyOrder({
          key,
          qty: size,
          Price: strategyInfo.candle.k.c,//closing price of the matching candle
          orderLinkId,
        });
        if (!order) {
          return trade(key).Kill({ exitReason: "buy order error" })
        }
        traderBoy(`limit was set ${key}, price: ${strategyInfo.candle.k.c}, qty: ${size}`)



        if (interval !== BOT_CONFIG.INTERVALS.BY[0])
          subscribeToKlines([symbol], interval)

        setTimeout(async () => {
          const tradeState = TRADES_STATS.get(key)
          //if order did not execute after a period of time => cancel
          if (tradeState.orderStatus === "Waiting") {
            await orders.cancelOrder({
              key,
              OrderLinkId: tradeState.orderLinkId
            })
            const { equity, usdValue } = await getCoinEquity(symbol)
            if (+usdValue > TRADE_CONF.MIN_SIZE.BY) {
              trade(key)
                .update({
                  triggerPrice: usdValue / equity,
                  orderStatus: "Filled",
                  // usdtValue: +execValue,
                  sellingQty: equity,
                });
              setSlTp(
                key,
                usdValue / equity,
                tradeState,
                "PartiallyFilled"
              )
            } else {
              trade(key).Kill({ exitReason: `usdValue < MIN => trade canceled ${key} : usdtValue: ${usdValue}, equity:${equity} ` });
            }
          }

        }, TRADE_CONF.CANCEL_LIMIT_TIMEOUT);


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

        if (interval !== BOT_CONFIG.INTERVALS.BY[0])
          unsubscribeFromKlines([symbol], interval)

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

          const order = await orders.PlaceLimitSellOrder({
            key,
            qty: tradeState.sellingQty,
            orderLinkId: KeyToLinkId(key, "sell"),
            Price: options.price
          })
          if (order)
            traderBoy(`${reason}  => sell limit placed : ${key}`)
        } else {
          traderBoy(`${reason} => trade canceled :  ${key}`);
        }
        TRADES_STATS.delete(key);
        //         setTimeout(() => {
        // orders.amendOrder({
        //   key,
        //   newPrice:options.price/2,
        //   orderLinkId:
        // })
        //           TRADES_STATS.delete(key);
        //         }, TRADE_CONF.CANCEL_LIMIT_TIMEOUT);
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

