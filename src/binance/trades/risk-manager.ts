import { WebsocketClient, MainClient } from 'binance';

import { traderBoy } from "alerts/telegram";
import { Strategies, TradeValues } from "./types";
import orders from "./orders";
import { getInterval, getSymbol, IntervalMinutes } from "utils";
import { default_Conf, WsOptions } from "./config";
import { assetStore } from "candles_Process";
import { subscribeToKlinesBinance, unsubscribeFromKlinesBinance } from "binance/api";
import Binance from 'node-binance-api';




export let strategy_conf: typeof default_Conf & {
  strategy: Strategies["name"];
} = { ...default_Conf, strategy: "custom" };

//todo
export function loadStrategyConfigurations(
  s: (typeof strategy_conf)["strategy"]
) {
  switch (s) {
    case "movingAverageX_KAMA":
      strategy_conf = {
        ...default_Conf,
        strategy: "movingAverageX_KAMA",
      };
      break;
    default:
      strategy_conf = {
        ...default_Conf,
        strategy: s,
      };
      break;
  }
}

//todo



export const tradesState = new Map<string, TradeValues>()


export const trade = (key: string) => {
  try {
    const tradeState = tradesState.get(key)
    const interval = getInterval(key)
    const symbol = getSymbol(key)
    return {
      create: async (strategy: Strategies["name"]) => {
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const coin = assetStore.get(key)
        if (!coin) {
          traderBoy().send(`coin not found ${key}: ${coin}`);
          return
        }

        const size = await decideSize(IntervalMinutes(interval) * 1000 * 60);
        if (!size) return;

        const createTime = Date.now();
        loadStrategyConfigurations(strategy);


        tradesState.set(key, {
          orderStatus: "Unfilled",
          size,
          createTime,
          strategy: strategy_conf.strategy,
        })


        if (interval !== "1m")
          subscribeToKlinesBinance([symbol], interval)

        setTimeout(() => {
          //if order did not execute after a period of time => cancel
          if (tradesState.get(key)?.orderStatus === "Unfilled") {
            trade(key).update({ exitReason: `trade canceled ${key}` })
            trade(key).Kill({});
          }
        }, strategy_conf.TIMEOUT_CANDLE_COUNT * 60 * 1000 - 1_500);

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

        if (interval !== "1m")
          unsubscribeFromKlinesBinance([symbol], interval)


        orders.cancelOrder({
          key,
          sellOrderLinkId: tradeState.orderLinkId_sl
        });
        orders.cancelOrder({
          key,
          sellOrderLinkId: tradeState.orderLinkId_tp
        });


        // addObjectToFile("trades", {
        //   symbol,
        //   exitReason: options?.exitReason || tradeState?.exitReason,
        //   brokeEven: tradeState.brokeEven,
        //   strategy: tradeState.strategy,
        //   timedOut: tradeState.timedOut,
        //   unfilledTimeLapse: tradeState.unfilledTime + "s",
        //   timeLapse: ((Date.now() - tradeState.entryPosition.ts) / 1000).toFixed(0) + "s",
        //   performance: {
        //     profitPrt: ((options.price - tradeState.entryPosition.entry) / tradeState.entryPosition.entry * 100).toFixed(2) + " %",
        //     XPercent: (tradeState.entryPosition.xPercent).toFixed(2),
        //     EntryValue: (tradeState.entryPosition?.size)?.toFixed(2),
        //     ExitValue: (options.sellValue)?.toFixed(2),
        //   },
        //   // btcMarket: !isErr && ema.medium < ema.medium || trend === "bearish"
        // } as typeof tradeState);

        const reason = options?.exitReason || tradeState?.exitReason || `conditional stop hit ${key}`

        tradesState.delete(key);
        traderBoy().send(`exit: ${reason}`);
      }
    }
  } catch (error) {
    traderBoy().send(`trade error: ${JSON.stringify(error)}`);

  }
}



// const res = await new Binance(WsOptions).balance({ omitZeroBalances: true })
// console.log(res)
// const totalEquity = Object.values(res).reduce((s, a) => s + +a.available, 0)
// console.log("🚀 ~ totalEquity:", totalEquity)


export const getBalance = async (b?: number) => {
  if (b) return { AvailableBalance: b };
  try {
    console.log("🚀 ~ getBalance ~ WsOptions:", WsOptions)
    const res = await new Binance(WsOptions).balance({ omitZeroBalances: true }) as Record<string, { available: string }>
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

  const { EXCHANGE_FEE, MIN_SIZE } = strategy_conf;


  const { AvailableBalance, totalEquity } = await getBalance()

  const multiplier = sizeDivider(interval) / 100

  const maxSize = Math.min(totalEquity * multiplier, AvailableBalance, strategy_conf.MAX_SIZE)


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
) {

  const { MIN_LOST_PER_TRADE_PCT, MAX_LOST_PER_TRADE_PCT, X_DIVIDER, ATR_MULTIPLIER } = strategy_conf;

  const atrPrt = atr / triggerPrice
  let X = Math.max(atrPrt * ATR_MULTIPLIER, MIN_LOST_PER_TRADE_PCT)
  X = Math.min(Math.abs(X), MAX_LOST_PER_TRADE_PCT)
  const TP = triggerPrice * (1 + (X / X_DIVIDER))
  const SL = triggerPrice * (1 - X)

  return {
    TP,
    SL,
    X,
  };
}



export function sizeDivider(s: number): number {
  if (s >= 60) {
    return 100;
  } else if (s <= 1) {
    return 25;
  } else {
    // Calculate the percentage increase based on x
    const percentage = 25 + (s - 1) * 2.25;
    return Math.min(percentage, 100); // Ensure it doesn't exceed 100%
  }
}



export function MaxTp(minutes: number) {
  switch (minutes) {
    case 1:
      return 0.015
    case 3:
      return 0.025
    case 5:
      return 0.035
    case 15:
      return 0.06
    default:
      return 0.07
      break;
  }
}

// export function aez(i: number) {
//   switch (i) {
//     case 1:
//       return {
//         min: 0.01, max: 0.05, MaxTp: 0.015
//       }
//     case 3:
//       return {
//         min: 0.01, max: 0.05, MaxTp: 0.025
//       }
//     case 5:
//       return {
//         min: 0.01, max: 0.06, MaxTp: 0.03
//       }
//     case 15:
//       return {
//         min: 0.01, max: 0.08, MaxTp: 0.05
//       }
//     default:
//       return {
//         min: 0.01, max: 0.05, MaxTp: 0.05
//       }
//       break;
//   }
// }