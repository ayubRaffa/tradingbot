
import { traderBoy } from "alerts/telegram";
import { TradeValues } from "./types";
import orders from "./orders";
import { getInterval, getKey, getKeySects, getSymbol, IntervalToMinutes } from "utils";
import { assetStore } from "candles_Process";
import Binance from 'node-binance-api';
import { BinanceWsOptions, TRADE_CONF, configurationWebsocketAPI } from 'config';
import { InstrumentsState, OHLC, Strategies } from "types";

import { Spot } from '@binance/spot';


let PrivateConnection = null
const privateWsClient = new Spot({ configurationWebsocketAPI });
export async function initializeBinancePrivateWebSocket() {
  if (PrivateConnection) return
  try {
    PrivateConnection = await privateWsClient.websocketAPI.connect();
    // await PrivateConnection.sessionLogon();

    const { stream } = await PrivateConnection.userDataStreamSubscribeSignature();

    stream.on("message", async (msg) => {
      if (msg.e === "eventStreamTerminated") {
        await PrivateConnection.disconnect()
        PrivateConnection = null
        initializeBinancePrivateWebSocket()
      }

      switch (msg?.e) {
        case "balanceUpdate":
          // console.log(msg);
          break;
        case "outboundAccountPosition":
          // console.log(msg);
          break;
        case "executionReport":
          if (msg.S === "BUY") {
            console.log(msg)
            const k = getKeySects(msg.c.replace(/_/g, "."))
            const key = getKey(k.symbol, k.interval)
            if (msg.X === "FILLED") {
              trade(key)
                .update({
                  triggerPrice: Number(msg.Z) / Number(msg.z),
                  orderStatus: "Filled",
                  // usdtValue: +execValue,
                  sellingQty: Number(msg.z) * (1 - TRADE_CONF.EXCHANGE_FEE), //todo
                });
            }
          }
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
    //todo
    // await PrivateConnection?.disconnect()
    // PrivateConnection = null
    // setTimeout(initializePrivateWebSocket, 5 * 1000);

  }
}

export const tradesState = new Map<string, TradeValues>()


export const trade = (key: string) => {
  try {
    const tradeState = tradesState.get(key)
    const interval = getInterval(key)
    const symbol = getSymbol(key)
    return {
      create: async (strategy: Strategies["name"], ratio: string, matchCandle: InstrumentsState) => {
        if (tradeState) {
          console.log(`trade already exist: ${key} status :${tradeState.orderStatus}`)
          return
        }

        const coin = assetStore.get(key)
        if (!coin)
          return traderBoy().send(`coin not found ${key}: ${coin}`);



        const symbolCount = Array.from(tradesState.keys()).filter((k) => getSymbol(k) === symbol).length

        if (symbolCount >= 1)
          return traderBoy().send(`trading twice forbidden  : ${symbol}`);


        tradesState.set(key, {
          orderStatus: "idle"
        })




        const size = await decideSize(key);
        if (!size)
          return tradesState.delete(key)



        const clientOrderId = `${key}.buy.${(Date.now() / 10_000).toFixed(0)}`.replace(
          /\./g, "_")

        const createTime = Date.now();


        trade(key).update({
          orderStatus: "Waiting",
          createTime,
          size,
          orderLinkId: clientOrderId,
          strategy,
          ratio,
          matchCandle
        });

        orders.placeLimitOrder({
          key,
          qty: size,
          clientOrderId,
          price: matchCandle.k.c,//closing price of the matching candle
        });
        traderBoy().send(`limit was set ${key}, price: ${matchCandle.k.c}, qty: ${size}`)



        // if (interval !== BOT_CONFIG.BINANCE_INTERVALS[0])
        //   subscribeToKlinesBinance([symbol], interval)

        setTimeout(() => {
          const status = tradesState.get(key)?.orderStatus
          //if order did not execute after a period of time => cancel
          if (status === "Unfilled" || status === "Waiting") {
            trade(key).update({ exitReason: `trade canceled ${key}` })
            trade(key).Kill({});
          }
        }, 5 * 60 * 1000);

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

        // if (interval !== BOT_CONFIG.BINANCE_INTERVALS[0])
        // unsubscribeFromKlinesBinance([symbol], interval)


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

        const reason = options?.exitReason || tradeState?.exitReason || `stop hit ${key}`
        traderBoy().send(`exit: ${reason}
          minutes: ${(Date.now() - tradeState.createTime) / (1000 * 60)}
          `);

        tradesState.delete(key);

        // if (!tradesState.size) {
        //   await PrivateConnection.disconnect()
        //   PrivateConnection = null
        // }
      }
    }
  } catch (error) {
    traderBoy().send(`trade error: ${JSON.stringify(error)}`);

  }
}


export const getBalance = async () => {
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
export const getSymbolStatus = async (symbol: string, orderId: string) => {
  // if (b) return { AvailableBalance: b };
  try {
    const o = await new Binance(BinanceWsOptions).allOrders(symbol, { orderId })
    console.log(o)
  } catch (error) {
    console.error("🚀 ~ AvailableBalance ~ error:", error);
    await traderBoy().send(`error available balance .retMsg: ${error}`);
    return { AvailableBalance: 0 }
  }
};


export async function decideSize(
  key: string
) {

  const { MIN_SIZE, MAX_SIZE, EXCHANGE_FEE } = TRADE_CONF

  const interval = getInterval(key)
  // const IntervalInMinutes = IntervalToMinutes(interval)

  const multiplier = 1 // sizeDivider(IntervalInMinutes) / 100

  const { AvailableBalance, totalEquity } = await getBalance()

  const size = Math.min(totalEquity * multiplier, AvailableBalance, MAX_SIZE) * (1 - EXCHANGE_FEE) * (1 - .1)

  if (size < MIN_SIZE.binance) {
    await traderBoy().send(`size<minSize,
      ${key}
      size:${size},
      totalEquity: ${totalEquity},
      multiplier: ${multiplier}
      AvailableBalance: ${AvailableBalance}`);
    return null;
  }

  return size
}



