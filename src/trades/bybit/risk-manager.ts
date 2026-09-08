import { RestClientV5 } from "bybit-api";
import { traderBoy } from "alerts/telegram";
import { TradeValues } from "./types";
import orders from "./orders";
import { getInterval, getSymbol, getKey, getKeySects, IntervalToMinutes } from "utils";
import { assetStore } from "candles_Process";
import { BybitWsOptions, TRADE_CONF } from "config";
import { OHLC, Strategies } from "types";

import { WebsocketClient } from "bybit-api";
import { executionTopic, orderTopic } from "./types";
import { setSlTp, trade } from "./trading";




export const tradesState = new Map<string, TradeValues>()

export let PrivateWsClient: WebsocketClient = null

export const initializeBybitPrivateWebSocket = () => {
  if (PrivateWsClient) return
  try {
    PrivateWsClient = new WebsocketClient(BybitWsOptions)
    PrivateWsClient.on("update", async (res) => {
      console.log("🚀 ~ initializeBybitPrivateWebSocket ~ res:", res)
      // if (res.topic === "wallet")
      //   AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

      if (res.topic === "execution") {
        console.log("🚀 ~ initializeBybitPrivateWebSocket ~ res:", res)
        const { side, execPrice, execFee, execQty, orderLinkId } = (
          res as executionTopic
        ).data[0];
        if (side === "Buy") {
          const k = getKeySects(orderLinkId)
          const key = getKey(k.symbol, k.interval)
          const state = tradesState.get(key);

          trade(key)
            .update({
              triggerPrice: +execPrice,
              orderStatus: "Filled",
              // usdtValue: +execValue,
              sellingQty: +execQty - +execFee, //todo
            });
          setSlTp(
            getKey(k.symbol, k.interval),
            +execPrice,
            state,
          )
        }
      }
      if (res.topic === "order") {
        const { orderStatus, side, cumExecValue, avgPrice, orderLinkId } = (res as orderTopic).data[0];
        if (side === "Sell") {
          const k = getKeySects(orderLinkId)
          const key = getKey(k.symbol, k.interval)
          if (orderStatus === "Filled")
            trade(key)
              .Kill({
                sellValue: +cumExecValue,
                price: +avgPrice,
                ...(k.tag && !tradesState.get(key)?.exitReason && { exitReason: `conditional stop hit: ${k.tag} ${key}` })
              });
          else if (orderStatus === "Rejected")
            traderBoy().send(`order rejected:
                             ${key}
                             data: ${JSON.stringify(res[0])}`)

        }
      }
    })
      .subscribe(["order", "wallet", "execution"], "v5Private");

  } catch (error) {
    console.log('erro initializeBybitPrivateWebSocket', error)
    traderBoy().send('erro initializeBybitPrivateWebSocket ' + error?.message)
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

  const { MIN_SIZE, MAX_SIZE, EXCHANGE_FEE } = TRADE_CONF

  // const interval = getInterval(key)
  // const IntervalInMinutes = IntervalToMinutes(interval)


  const multiplier = 1 // sizeDivider(IntervalInMinutes) / 100

  const { AvailableBalance, totalEquity } = await getBalance()
  console.log("🚀 ~ decideSize ~ totalEquity:", totalEquity)
  console.log("🚀 ~ decideSize ~ AvailableBalance:", AvailableBalance)


  const size = Math.min(totalEquity * multiplier, AvailableBalance, MAX_SIZE) * (1 - EXCHANGE_FEE) * (1 - .1)

  if (size < MIN_SIZE.bybit) {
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



