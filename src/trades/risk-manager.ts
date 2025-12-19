import { RestClientV5 } from "bybit-api";
import { traderBoy } from "alerts/telegram";
import { Strategies, TradeValues } from "./types";
import orders from "./orders";
import { addObjectToFile, getInterval, getSymbol } from "utils";
import { default_Conf, WsOptions } from "./config";
import { coinsMap } from "candles_Process";
import { subscribeToKlines, unsubscribeFromKlines } from "api";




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
        X_PERCENT_Multiple: 10,
        strategy: "movingAverageX_KAMA",
      };
      break;
    default:
      strategy_conf = {
        ...default_Conf,
        X_PERCENT_Multiple: 10,
        strategy: s,
      };
      break;
  }
}

//todo
export let tradingHelpers = {
  extraTime: 0,
  startTime: 0,
  sendAlert: "",
  sendAlert2: null,
  orderBookAtCreation: 0,
}
const resetTradingHelpers = () => { tradingHelpers = { sendAlert2: null, extraTime: 0, startTime: 0, sendAlert: undefined, orderBookAtCreation: 0 } }


export const tradesState = new Map<string, TradeValues>()


export const trade = (key: string) => {
  const tradeState = tradesState.get(key)
  const interval = getInterval(key)
  const symbol = getSymbol(key)
  return {
    create: async (strategy: Strategies["name"], entry?: number) => {
      if (tradeState) {
        traderBoy().send(`trade already exist: ${JSON.stringify(trade)}`)
        return
      }

      const coin = coinsMap.get(key)
      if (!coin) {
        traderBoy().send(`coin not found ${key}: ${coin}`);
        return
      }

      loadStrategyConfigurations(strategy);

      const lastHistory = coin[coin.length - 1];
      const { k, inds } = lastHistory

      if (!entry) {
        const EntryData = await decideEntry(k.c, inds.atr, +interval);
        if (!EntryData) return;
        const { entry, size, stop, takeProfit, xPercent } = EntryData;
        const ts = Date.now();



        tradesState.set(key, {
          orderStatus: "Unfilled",
          symbol,
          entryPosition: {
            entry,
            LastSL: stop.sl,
            size,
            xPercent,
            takeProfit,
            ts,
          },
          strategy: strategy_conf.strategy,
        })
      }
      else {
        const xPercent = inds.atr / k.c * 100 * strategy_conf.X_PERCENT_Multiple
        const stop = computeSteppedSL(entry, entry, xPercent)
        tradesState.set(key, {
          orderStatus: "Filled",
          symbol,
          entryPosition: {
            LastSL: stop.sl,
            ts: Date.now(),
            entry,
            xPercent,
            size: null
          },
          strategy: strategy_conf.strategy,
        })
      }

      try {
        // startPublicTradeTracking([symbol])
        // subscribeToTickers([symbol]);
        if (interval !== "1")
          subscribeToKlines([symbol], interval)

        setTimeout(() => {
          //if order did not execute after a period of time => cancel
          if (tradesState.get(key)?.orderStatus === "Unfilled") {
            trade(key).update({ exitReason: `trade canceled ${key}`, canceled: true })
            trade(key).Kill({});
          }
        }, strategy_conf.TIMEOUT_CANDLE_COUNT * 60 * 1000 - 1_500);
      } catch (error) {
        traderBoy().send(`error: ${JSON.stringify(error)}`);
      }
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
        traderBoy().send(`no trade to kill for this kay: ${key} `)
        return
      }

      // unsubscribeFromTickers([symbol]);
      // killPublicTradeTracking([symbol])
      if (interval !== "1")
        unsubscribeFromKlines([symbol], interval)
      resetTradingHelpers()
        // clearTradeTout()


        ;[`${key}.tp`, `${key}.sl`].forEach(id => {
          orders.cancelOrder({
            key,
            sellOrderLinkId: id
          });
        })

      // const { trend, isErr } = await BtcTrend();

      addObjectToFile("trades", {
        symbol,
        exitReason: options?.exitReason || tradeState?.exitReason,
        brokeEven: tradeState.brokeEven,
        strategy: tradeState.strategy,
        timedOut: tradeState.timedOut,
        unfilledTimeLapse: tradeState.unfilledTime + "s",
        timeLapse: ((Date.now() - tradeState.entryPosition.ts) / 1000).toFixed(0) + "s",
        performance: {
          profitPrt: ((options.price - tradeState.entryPosition.entry) / tradeState.entryPosition.entry * 100).toFixed(2) + " %",
          XPercent: (tradeState.entryPosition.xPercent).toFixed(2),
          EntryValue: (tradeState.entryPosition?.size)?.toFixed(2),
          ExitValue: (options.sellValue)?.toFixed(2),
        },
        // btcMarket: !isErr && ema.medium < ema.medium || trend === "bearish"
      } as typeof tradeState);

      const reason = options?.exitReason || tradeState?.exitReason || `conditional stop hit ${key}`

      tradesState.delete(key);
      traderBoy().send(reason);
    }
  }
}



export const AvailableBalance = async (b?: number) => {
  if (b) return b;
  try {
    const res = await new RestClientV5(WsOptions).getWalletBalance({
      accountType: "UNIFIED",
    });
    if (res.retCode !== 0) throw res.retMsg
    return +res.result.list[0].totalAvailableBalance;
  } catch (error) {
    console.error("🚀 ~ AvailableBalance ~ error:", error);
    await traderBoy().send(`error available balance .retMsg: ${error}`);
    process.exit(1);
  }
};
// async function sizeDivider() {
//   const tradesHistory = (await ReadJsonFile("trades") || [])
//   if (!tradesHistory.length)
//     return 1
//   tradesHistory.reverse().push({ brokeEven: true })
//   const indexOfBE = tradesHistory.findIndex(e => e.brokeEven)
//   const m = Math.min(indexOfBE * 2 || 1, 8)
//   traderBoy().send(`m: ${m}`);
//   return m
// };
async function CalcMaxSize(interval: number) {

  const multiplier = await sizeDivider(interval) / 100
  const balance = await AvailableBalance() * multiplier
  return Math.min(balance, strategy_conf.MAX_SIZE);

}

export async function decideEntry(
  currentPrice: number,
  atr: number,
  interval: number
) {

  const { MIN_LOST_PER_TRADE_PCT, MAX_LOST_PER_TRADE_PCT, EXCHANGE_FEE, X_PERCENT_Multiple, MIN_SIZE } = strategy_conf;

  // const riskPct = strategy_conf.RISK_CAPITAL * 100; // qte willing to loss every trade

  const maxSize = await CalcMaxSize(interval);

  const entry = currentPrice// + atr * 0.05; // + priceChange * 0.1
  const atrPct = atr / currentPrice * 100
  let xPercent = Math.max(atrPct * X_PERCENT_Multiple, MIN_LOST_PER_TRADE_PCT)
  xPercent = Math.min(Math.abs(xPercent), MAX_LOST_PER_TRADE_PCT); //max lost in a trade
  const stop = computeSteppedSL(entry, currentPrice, xPercent);
  const risk = entry - stop.sl;
  // const dollarRisk = (maxSize * riskPct) / 100;
  const size = maxSize * (1 - EXCHANGE_FEE)
  //const size = Math.min(dollarRisk / risk, maxSize) * (1 - EXCHANGE_FEE);
  // const Tp = (1 + ON_TAKE_PROFIT) * currentPrice
  const tp = currentPrice * (1 + xPercent / 100)

  if (size < MIN_SIZE) {
    await traderBoy().send(`error: size<minSize maxSize:${maxSize}, size:${size}`);
    return null;
  }

  return {
    entry,
    risk,
    stop,
    size,
    takeProfit: tp,
    xPercent /*  Tp */,
  };
}


export function computeSteppedSL(
  entryPrice: number,
  currentPrice: number,
  xPercent: number
): { sl: number, be: boolean } {
  const x = xPercent / 100

  let be = false

  // Initial SL: entry - x%
  let sl = entryPrice * (1 - x)

  // If price has moved up at least x% → move SL to break-even
  if (currentPrice >= entryPrice * (1 + (x / 2))) {//todo
    be = true
    sl = entryPrice * (1 - (x / 2));
  }



  /*  if (currentPrice >= entryPrice * (1 + (x / 2))) {
    sl = entryPrice * (1 - (x / 2));
  }

  if (currentPrice >= entryPrice * (1 + x)) {
    sl = entryPrice * (1 + strategy_conf.EXCHANGE_FEE);
  } */


  return { sl, be }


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

export function MaxTp(i: number) {
  switch (i) {
    case 1:
      return 0.015
    case 3:
      return 0.025
    case 5:
      return 0.04
    case 15:
      return 0.06
    default:
      return 0.05
      break;
  }
}