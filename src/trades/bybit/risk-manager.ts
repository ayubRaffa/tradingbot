import { RestClientV5 } from "bybit-api";
import { traderBoy } from "alerts/telegram";
import { TradeValues } from "./types";
import { BybitWsOptions, TRADE_CONF } from "config";

import { WebsocketClient } from "bybit-api";
import { executionTopic, orderTopic } from "./types";
import { setSlTp, trade, TRADES_STATS } from "./trading";
import { createKey, getKeySections, LinkIdToKey } from "utils";





export let PrivateWsClient: WebsocketClient = null




export const initializeBybitPrivateWebSocket = () => {
  if (PrivateWsClient) return
  try {
    PrivateWsClient = new WebsocketClient(BybitWsOptions)
    PrivateWsClient.on("update", async (res) => {
      if (res.topic === "order") {
        const { orderStatus, side, cumExecValue, avgPrice, orderLinkId, cumExecQty, cumExecFee, feeCurrency ,qty} = (res as orderTopic).data[0];
        const { key, tag } = LinkIdToKey(orderLinkId)
        const state = TRADES_STATS.get(key);
        if (!state) {
          console.error("state not exist for this key" + key)
          return
        }
        if (side === "Buy") {
          if (orderStatus === "Filled") {
            const fee = key.replace("USDT", "")
              .includes(feeCurrency)
              ? +cumExecFee
              : 0
              console.log("🚀 ~ initializeBybitPrivateWebSocket ~ qty:", qty)
              console.log("🚀 ~ initializeBybitPrivateWebSocket ~ cumExecQty:", cumExecQty)
              console.log("🚀 ~ initializeBybitPrivateWebSocket ~ fee:", fee)
              console.log("🚀 ~ initializeBybitPrivateWebSocket ~ cumExecFee:", cumExecFee)
            trade(key)
              .update({
                triggerPrice: +avgPrice,
                orderStatus: "Filled",
                // usdtValue: +execValue,
                sellingQty: +cumExecQty - fee,
              });
            setSlTp(
              key,
              +avgPrice,
              state,
            )
          }/*  else if (orderStatus === "PartiallyFilled") {
            if (state.orderStatus !== "Filled") {
              const fee = key.replace("USDT", "")
                .includes(feeCurrency)
                ? +cumExecFee
                : 0
              trade(key)
                .update({
                  triggerPrice: +avgPrice,
                  orderStatus: "PartiallyFilled",
                  // usdtValue: +execValue,
                  sellingQty: +cumExecQty - fee,
                });
            }
          } */
        }


        if (side === "Sell") {
          if (orderStatus === "Filled") {
            if (!TRADES_STATS.get(key)?.exitReason) {
              traderBoy(`no ExitReason : ${key}`)
            } else
              trade(key)
                .Kill({
                  sellValue: +cumExecValue,
                  price: +avgPrice,
                  ...(tag && !TRADES_STATS.get(key)?.exitReason
                    && { exitReason: `conditional stop hit: ${tag} ${key}` })
                });
          }
          else if (orderStatus === "Rejected")
            traderBoy(`order rejected:
                             ${key}
                             data: ${JSON.stringify(res[0])}`)

        }
      }
    })
      .subscribe(["order", "execution"], "v5Private");

  } catch (error) {
    console.log('erro initializeBybitPrivateWebSocket', error)
    traderBoy('erro initializeBybitPrivateWebSocket ' + error?.message)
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
    await traderBoy(`error available balance .retMsg: ${error}`);
    return { AvailableBalance: 0 }
  }
};

export const getCoinEquity = async (symbol: string) => {
  const res = await new RestClientV5(BybitWsOptions).getWalletBalance({
    accountType: "UNIFIED",
  });
  const { equity, usdValue } = res.result.list[0].coin
    .find((e) => e.coin === symbol.replace("USDT", ""))

  return { equity: +equity, usdValue: +usdValue, }

}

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


  const size = Math.min(totalEquity * multiplier, AvailableBalance, MAX_SIZE.BY) * (1 - EXCHANGE_FEE) * (1 - .025)

  if (size < MIN_SIZE.BY) {
    console.log(`size<minSize, ${key}`);
    return null;
  }

  return size
}



