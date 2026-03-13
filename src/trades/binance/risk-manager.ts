
import { traderBoy } from "alerts/telegram";
import { TradeValues } from "./types";
import orders from "./orders";
import { getInterval, getKey, getKeySects, getSymbol, IntervalToMinutes, sizeDivider } from "utils";
import { assetStore } from "candles_Process";
import { subscribeToKlinesBinance, unsubscribeFromKlinesBinance } from "trades/binance/api";
import Binance from 'node-binance-api';
import { BinanceWsOptions, BOT_CONFIG, TRADE_CONF, configurationWebsocketAPI } from 'config';
import { Strategies } from "types";

import { Spot } from '@binance/spot';



let PrivateConnection = null
const privateWsClient = new Spot({ configurationWebsocketAPI });
async function initializePrivateWebSocket() {
  if (PrivateConnection) return
  try {
    PrivateConnection = await privateWsClient.websocketAPI.connect();
    // await PrivateConnection.sessionLogon();

    const { stream } = await PrivateConnection.userDataStreamSubscribeSignature();

    stream.on("message", async (msg) => {
      if (msg.e === "eventStreamTerminated") {
        await PrivateConnection.disconnect()
        PrivateConnection = null
        initializePrivateWebSocket()
      }

      switch (msg?.e) {
        case "balanceUpdate":
          // console.log(msg);
          break;
        case "outboundAccountPosition":
          // console.log(msg);
          break;
        case "executionReport":
          console.log("🚀 ~ initializePrivateWebSocket ~ e:", msg)
          if (msg.S === "SELL") {
            const k = getKeySects(msg.c.replace(/_/g, "."))
            const key = getKey(k.symbol, k.interval)
            if (msg.X === "FILLED")
              trade(key)
                .Kill({
                  ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
                });

            else if (msg.x === "Expired") {
              console.log("🚀 ~ order Expired", msg)
              traderBoy().send(`order Expired:
              ${key}
              msg: ${JSON.stringify(msg)}`)
            }
          }
          break;
        default:
          console.log("unhandled response", msg);
      }
    });

  } catch (error) {
    console.log("🚀 ~ initializePrivateWebSocket ~ error:", error)
    traderBoy().send("🚀 ~ initializePrivateWebSocket ~ error:")
    await PrivateConnection?.disconnect()
    PrivateConnection = null
    setTimeout(initializePrivateWebSocket, 3000);

  }
}

export const tradesState = new Map<string, TradeValues>()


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
        if (!coin)
          return traderBoy().send(`coin not found ${key}: ${coin}`);



        const symbolCount = Array.from(tradesState.keys()).filter((k) => getSymbol(k) === symbol).length

        if (symbolCount > 2)
          return traderBoy().send(`trading twice for : ${symbol}`);


        tradesState.set(key, {
          orderStatus: "idle"
        })

        initializePrivateWebSocket()


        const size = await decideSize(key);
        if (!size)
          return tradesState.delete(key)


        const createTime = Date.now();


        tradesState.set(key, {
          // HTF_atr,
          orderStatus: "Unfilled",
          size,
          createTime,
          strategy,
          ratio
        })


        if (interval !== BOT_CONFIG.BASE_INTERVAL.binance)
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

        if (interval !== BOT_CONFIG.BASE_INTERVAL.binance)
          unsubscribeFromKlinesBinance([symbol], interval)


        await Promise.all([
          // orders.cancelOrder({
          //   key,
          //   sellOrderLinkId: tradeState.orderLinkId_sl
          // }),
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

        const reason = options?.exitReason || tradeState?.exitReason || `stop hit ${key}`
        traderBoy().send(`exit: ${reason}
          minutes: ${(Date.now() - tradeState.createTime) / (1000 * 60)}
          `);

        tradesState.delete(key);

        if (!tradesState.size) {
          await PrivateConnection.disconnect()
          PrivateConnection = null
        }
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
    return { totalEquity, AvailableBalance: +res.USDT.available }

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

  const minSize = 7.5
  const exchangeFee = 0.002

  const multiplier = sizeDivider(IntervalInMinutes) / 100

  const { AvailableBalance, totalEquity } = await getBalance()


  const size = Math.min(totalEquity * multiplier, AvailableBalance, TRADE_CONF.MAX_SIZE) * (1 - exchangeFee)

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



