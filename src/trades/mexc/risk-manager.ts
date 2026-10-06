import { TRADE_CONF } from "config";
import { MexcClient } from "./api";
import { traderBoy } from "alerts/telegram";
import { MexcOrderUpdate } from "./types";
import { LinkIdToKey } from "utils";
import { trade, TRADES_STATS } from "./trading";

export function handleUserOrdersData(msg: MexcOrderUpdate["privateOrders"]) {
  console.log("PRIVATE EVENT:", msg);

  if (msg.tradeType === 1) {//buy
    if (msg.status === 2) {
      const { key } = LinkIdToKey(msg.clientId)
      trade(key).update({
        orderStatus: "Filled",
        triggerPrice: Number(msg.price),
        sellingQty: Number(msg.quantity),
      });
    } else
      console.info('status != 2', JSON.stringify(msg))
  } else
    if (msg.tradeType === 2) {//sell
      if (msg.status === 2) {
        const { key, tag } = LinkIdToKey(msg.clientId)
        trade(key)
          .Kill({
            ...(tag && !TRADES_STATS.get(key)?.exitReason && { exitReason: `conditional stop hit: ${tag} ${key}` })
          });
      } else
        console.info('status != 2', JSON.stringify(msg))
    }

}


export const getBalance = async () => {
  try {
    const account = await MexcClient.accountInfo();
    console.log("🚀 ~ account:", account)

    const usdt = account.balances.find(
      (balance) => balance.asset === 'USDT'
    );

    console.log('USDT available:', usdt?.free);
    console.log('USDT locked:', usdt?.locked);

    return usdt?.free as number
  } catch (error) {
    console.error("🚀 ~ AvailableBalance ~ error:", error);
    await traderBoy().send(`error available balance .retMsg: ${error}`);
    return 0
  }
};

export async function decideSize(
  key: string
) {

  const { MIN_SIZE, MAX_SIZE, EXCHANGE_FEE } = TRADE_CONF

  // const interval = getInterval(key)
  // const IntervalInMinutes = IntervalToMinutes(interval)


  const multiplier = 1 // sizeDivider(IntervalInMinutes) / 100

  const AvailableBalance = await getBalance()


  const size = Math.min(AvailableBalance, MAX_SIZE.mexc) * (1 - EXCHANGE_FEE) * (1 - .1)

  if (size < MIN_SIZE.mexc) {
    console.log(`
    size<minSize  ${key}
      size:${size},
      multiplier: ${multiplier}
      AvailableBalance: ${AvailableBalance}
      `)
    traderBoy().send(`size<minSize, ${key}`);
    return null;
  }

  return size
}