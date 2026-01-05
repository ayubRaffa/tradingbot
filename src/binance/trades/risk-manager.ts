
import { traderBoy } from "alerts/telegram";
import { TradeValues } from "./types";
import orders from "./orders";
import { getInterval, getSymbol, IntervalMinutes, sizeDivider } from "utils";
import { assetStore } from "candles_Process";
import { subscribeToKlinesBinance, unsubscribeFromKlinesBinance } from "binance/api";
import Binance from 'node-binance-api';
import { BinanceWsOptions, TRADE_CONF } from 'config';
import { Strategies } from "types";




export const tradesState = new Map<string, TradeValues>()

setInterval(() => {
  traderBoy().send(`binance trades size ${tradesState.size}`)
}, 1000 * 60 * 60);


export const trade = (key: string) => {
  try {
    const tradeState = tradesState.get(key)
    const interval = getInterval(key)
    const symbol = getSymbol(key)
    return {
      create: async (strategy: Strategies["name"], HTF_atr: number) => {
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const coin = assetStore.get(key)
        if (!coin) {
          traderBoy().send(`coin not found ${key}: ${coin}`);
          return
        }

        tradesState.set(key, {
          orderStatus: "idle"
        })

        const size = await decideSize(IntervalMinutes(interval) * 1000 * 60);
        if (!size)
          return tradesState.delete(key)


        const createTime = Date.now();


        tradesState.set(key, {
          HTF_atr,
          orderStatus: "Unfilled",
          size,
          createTime,
          strategy,
        })


        if (interval !== "1m")
          subscribeToKlinesBinance([symbol], interval)

        setTimeout(() => {
          //if order did not execute after a period of time => cancel
          if (tradesState.get(key)?.orderStatus === "Unfilled") {
            trade(key).update({ exitReason: `trade canceled ${key}` })
            trade(key).Kill({});
          }
        }, TRADE_CONF.TIMEOUT_CANDLE_COUNT * 60 * 1000 - 1_500);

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
          traderBoy().send(`no trade to kill for this key: ${key} `)
          return
        }

        if (interval !== "1m")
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
        if (options.exitTrade)
          orders.exit({
            key,
            qty: tradeState.sellingQty
          })

        const reason = options?.exitReason || tradeState?.exitReason || `conditional stop hit ${key}`

        tradesState.delete(key);
        traderBoy().send(`exit: ${reason}`);
      }
    }
  } catch (error) {
    traderBoy().send(`trade error: ${JSON.stringify(error)}`);

  }
}


export const getBalance = async (b?: number) => {
  if (b) return { AvailableBalance: b };
  try {
    const res = await new Binance(BinanceWsOptions).balance({ omitZeroBalances: true }) as Record<string, { available: string }>
    const totalEquity = Object.values(res).reduce((s, a) => s + +a.available, 0)
    console.log("🚀 ~ getBalance ~ totalEquity:", totalEquity)
    return { totalEquity, AvailableBalance: +res.USDT.available }
    console.log("🚀 ~ getBalance ~ res:", res)

  } catch (error) {
    console.error("🚀 ~ AvailableBalance ~ error:", error);
    await traderBoy().send(`error available balance .retMsg: ${error}`);
    return { AvailableBalance: 0 }
  }
};



export async function decideSize(
  interval: number
) {

  const { EXCHANGE_FEE, MIN_SIZE } = TRADE_CONF;


  const { AvailableBalance, totalEquity } = await getBalance()

  const multiplier = sizeDivider(interval) / 100

  const maxSize = Math.min(totalEquity * multiplier, AvailableBalance, TRADE_CONF.MAX_SIZE)


  const size = maxSize * (1 - EXCHANGE_FEE)

  if (size < MIN_SIZE) {
    await traderBoy().send(`size<minSize maxSize:${maxSize}, size:${size}`);
    return null;
  }

  return size
}

export function CalculateSL_TP(
  triggerPrice: number,
  atr: number,
  HTF_atr: number
) {

  const { MIN_LOST_PER_TRADE_PCT, MAX_LOST_PER_TRADE_PCT, X_DIVIDER, ATR_MULTIPLIER } = TRADE_CONF;

  const atrPrt = atr / triggerPrice
  const HTF_atrPrt = HTF_atr / triggerPrice
  let X = Math.max(atrPrt * ATR_MULTIPLIER, MIN_LOST_PER_TRADE_PCT, HTF_atrPrt)
  X = Math.min(Math.abs(X), MAX_LOST_PER_TRADE_PCT)
  const TP = triggerPrice * (1 + (X / X_DIVIDER))
  const SL = triggerPrice * (1 - X)

  return {
    TP,
    SL,
    X,
  };
}

