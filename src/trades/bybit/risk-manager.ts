import { RestClientV5 } from "bybit-api";
import { traderBoy } from "alerts/telegram";
import { TradeValues } from "./types";
import orders from "./orders";
import { addObjectToFile, getInterval, getSymbol, IntervalToMinutes, sizeDivider } from "utils";
import { subscribeToKlines, unsubscribeFromKlines } from "trades/bybit/api";
import { assetStore } from "candles_Process";
import { BOT_CONFIG, BybitWsOptions, TRADE_CONF } from "config";
import { Strategies } from "types";





export const tradesState = new Map<string, TradeValues>()

// setInterval(() => {
//   traderBoy().send(`bybit trades size ${tradesState.size}`)
// }, 1000 * 60 * 60);

export const trade = (key: string) => {
  try {
    const tradeState = tradesState.get(key)
    const interval = getInterval(key)
    const symbol = getSymbol(key)
    return {
      create: async (strategy: Strategies["name"], ratio: string) => {
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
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


        tradesState.set(key, {
          orderStatus: "Unfilled",
          size,
          createTime,
          strategy,
          ratio
        })


        if (interval !== BOT_CONFIG.BYBIT_INTERVALS[0])
          subscribeToKlines([symbol], interval)

        setTimeout(() => {
          const status = tradesState.get(key)?.orderStatus
          //if order did not execute after a period of time => cancel
          if (status === "Unfilled" || status === "Waiting") {
            trade(key).update({ exitReason: `trade canceled ${key}` })
            trade(key).Kill({});
          }
        }, IntervalToMinutes(interval) * 60 * 1000);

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

        if (interval !== BOT_CONFIG.BYBIT_INTERVALS[0])
          unsubscribeFromKlines([symbol], interval)

        orders.cancelOrder({
          key,
          OrderLinkId: tradeState.orderLinkId
        });
        orders.cancelOrder({
          key,
          OrderLinkId: tradeState.orderLinkId_sl
        });
        orders.cancelOrder({
          key,
          OrderLinkId: tradeState.orderLinkId_tp
        });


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



export const getBalance = async (b?: number) => {
  if (b) return { AvailableBalance: b };
  try {
    const res = await new RestClientV5(BybitWsOptions).getWalletBalance({
      accountType: "UNIFIED",
    });
    if (res.retCode !== 0) throw res.retMsg
    return {
      AvailableBalance: +res.result.list[0].totalAvailableBalance,
      totalEquity: +res.result.list[0].totalEquity
    };
  } catch (error) {
    console.error("🚀 ~ AvailableBalance ~ error:", error);
    await traderBoy().send(`error available balance .retMsg: ${error}`);
    return { AvailableBalance: 0 }
  }
};



export async function decideSize(
  key: string
) {


  const interval = getInterval(key)
  const IntervalInMinutes = IntervalToMinutes(interval)

  const minSize = 2.5
  const exchangeFee = 0.002

  const multiplier = 1 // sizeDivider(IntervalInMinutes) / 100

  const { AvailableBalance, totalEquity } = await getBalance()


  const size = Math.min(totalEquity * multiplier, AvailableBalance, TRADE_CONF.MAX_SIZE) * (1 - exchangeFee) * (1 - .002)

  if (size < minSize) {
    await traderBoy().send(`size<minSize ,
      ${key}
      size:${size},
      totalEquity: ${totalEquity},
      multiplier: ${multiplier}
      AvailableBalance: ${AvailableBalance}`);
    return null;
  }

  return size
}



