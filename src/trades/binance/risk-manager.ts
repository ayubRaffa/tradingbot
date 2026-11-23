
import { traderBoy } from "alerts/telegram";
import { LinkIdToKey } from "utils";
import Binance from 'node-binance-api';
import { BinanceWsOptions, TRADE_CONF, configurationWebsocketAPI } from 'config';

import { Spot, SpotWebsocketAPI } from '@binance/spot';
import { trade, TRADES_STATS } from "./trading";


let PrivateConnection: SpotWebsocketAPI.WebsocketAPIConnection = null
const privateWsClient = new Spot({ configurationWebsocketAPI });
export async function initializeBinancePrivateWebSocket() {
  if (PrivateConnection) return
  try {
    PrivateConnection = await privateWsClient.websocketAPI.connect();
    // await PrivateConnection.sessionLogon();

    const { stream } = await PrivateConnection.userDataStreamSubscribeSignature();
    console.log("🚀 ~ initializeBinancePrivateWebSocket ~ stream:", stream)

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
          console.log("🚀 ~ initializeBinancePrivateWebSocket ~ msg:", msg)
          if (msg.S === "BUY") {
            console.log(msg)
            if (msg.X === "FILLED") {
              const key = LinkIdToKey(msg.c).key
              const fee = key.replace("USDT", "").includes(msg.N)
                ? Number(msg.z) * TRADE_CONF.EXCHANGE_FEE
                : 0
              trade(key)
                .update({
                  orderStatus: "Filled",
                  triggerPrice: Number(msg.Z) / Number(msg.z),
                  sellingQty: Number(msg.z) - fee //todo
                });
            }
          }
          if (msg.S === "SELL") {
            const { key, tag } = LinkIdToKey(msg.c)
            if (msg.X === "FILLED")
              trade(key)
                .Kill({
                  ...(tag && !TRADES_STATS.get(key)?.exitReason && { exitReason: `conditional stop hit: ${tag} ${key}` })
                });

            else if (msg.x === "Expired") {
              console.log("🚀 ~ order Expired", msg)
              traderBoy(`order Expired:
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
    traderBoy("🚀 ~ initializeBinancePrivateWebSocket ~ error:")
    //todo
    await PrivateConnection?.disconnect()
    PrivateConnection = null
    setTimeout(initializeBinancePrivateWebSocket, 5 * 1000);

  }
}


export const getCoinEquity = async (symbol: string) => {
  try {
    const B = new Binance(BinanceWsOptions)
    const [balance, avgPrice] = await Promise.all([
      B.balance({ omitZeroBalances: true }) as Promise<Record<string, { available: string }>>,
      B.avgPrice(symbol, {}) as Promise<{ mins: number, price: string }>
    ])
    const equity = +balance[symbol.replace("USDT", "")]?.available || 0
    console.log("🚀 ~ getCoinEquity ~ equity:", equity)
    const usdValue = equity * +avgPrice.price
    console.log("🚀 ~ getCoinEquity ~ usdtValue:", usdValue)
    return { equity, usdValue }

  } catch (error) {
    console.error("🚀 ~ AvailableBalance ~ error:", error);
    return { equity: 0, usdValue: 0 }
  }
};




export const getBalance = async () => {
  try {

    const res = await new Binance(BinanceWsOptions).balance({ omitZeroBalances: true }) as Record<string, { available: string }>
    const totalEquity = Object.values(res).reduce((s, a) => s + +a.available, 0)
    console.log("🚀 ~ getBalance ~ totalEquity:", totalEquity)
    console.log("🚀 ~ getBalance ~ A  vailableBalance:", +res.USDT.available)
    return {
      totalEquity,
      AvailableBalance: +res.USDT.available
    }

  } catch (error) {
    console.error("🚀 ~ AvailableBalance ~ error:", error);
    await traderBoy(`error available balance .retMsg: ${error}`);
    return { AvailableBalance: 0 }
  }
};


export async function decideSize(
  key: string
) {

  const { MIN_SIZE, MAX_SIZE, EXCHANGE_FEE } = TRADE_CONF

  // const interval = getInterval(key)
  // const IntervalInMinutes = IntervalToMinutes(interval)

  const multiplier = 1 // sizeDivider(IntervalInMinutes) / 100

  const { AvailableBalance, totalEquity } = await getBalance()

  const size = Math.min(totalEquity * multiplier, AvailableBalance, MAX_SIZE.BN) * (1 - EXCHANGE_FEE) * (1 - .05)

  if (size <= MIN_SIZE.BN) {
    console.log(`size<minSize, ${key}`);
    console.log("🚀 ~ decideSize ~ AvailableBalance:", AvailableBalance)
    console.log("🚀 ~ decideSize ~ totalEquity:", totalEquity)
    return null;
  }

  return size
}



