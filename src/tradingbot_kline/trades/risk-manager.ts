import {

  subscribeToTickers,
  unsubscribeFromTickers,
} from "tradingbot_kline/api-client";
import { RestClientV5 } from "bybit-api";
import logger from "tradingbot_kline/logger";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { Strategies, TradeValues } from "./types";
import orders from "./orders";
import { addObjectToFile, getKey } from "tradingbot_kline/utils";
import { default_Conf, WsOptions } from "./config";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { cvdStates, killPublicTradeTracking, startPublicTradeTracking } from "tradingbot_kline/trades/publictrades";




export let strategy_conf: typeof default_Conf & {
  strategy: Strategies["name"];
} = { ...default_Conf, strategy: "breakOut" };

export function loadStrategyConfigurations(
  s: (typeof strategy_conf)["strategy"] /* tp: Record<typeof strategy_conf["strategy"], number> */
) {
  switch (s) {
    case "movingAverageX2":
      strategy_conf = {
        ...default_Conf,
        X_PERCENT_Multiple: 5,
        MAX_POSITION_HOLD: 1000 * 60 * 60 * 5,
        TIMEOUT_CANDLE_COUNT: 2,
        strategy: "movingAverageX2",
      };
      break;
    case "movingAverageX":
      strategy_conf = {
        ...default_Conf,
        X_PERCENT_Multiple: 5,
        MAX_POSITION_HOLD: 1000 * 60 * 60 * 3,
        TIMEOUT_CANDLE_COUNT: 2,
        strategy: "movingAverageX",
      };
      break;
    case "oversold":
      strategy_conf = {
        ...default_Conf,
        TIMEOUT_CANDLE_COUNT: 3,
        MAX_POSITION_HOLD: 1000 * 60 * 60 * 3,
        X_PERCENT_Multiple: 2.5,
        strategy: "oversold",

      };
      break;
    default:
      strategy_conf = { ...default_Conf, strategy: "maAlign" }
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
  deciding: false
}
const resetTradingHelpers = () => { tradingHelpers = { deciding: false, sendAlert2: null, extraTime: 0, startTime: 0, sendAlert: undefined, orderBookAtCreation: 0 } }


export const tradesState = new Map<string, TradeValues>()

// export let tradedInstrument: TradeValues | null = null;

export const trade = (symbol: string) => {
  const tradeState = tradesState.get(symbol)

  return {
    create: async (entry?: number) => {
      if (tradeState) {
        traderBoy().send(`trade already exist: ${JSON.stringify(trade)}`)
        return
      }

      const coin = coinsMap.get(getKey(symbol))
      if (!coin) {
        traderBoy().send(`coin not found ${symbol}: ${coin}`);
        return
      }
      const lastHistory = coin[coin.length - 1];
      const { kline: { high, close, open }, indicators: { atr } } = lastHistory

      if (!entry) {
        const EntryData = await decideEntry(close, high, Math.abs(close - open), atr);
        if (!EntryData) return;
        const { entry, size, stop /*  Tp */, xPercent } = EntryData;
        const ts = Date.now();



        tradesState.set(symbol, {
          orderStatus: "Unfilled",
          symbol,
          entryPosition: {
            entry,
            LastSL: stop,
            size,
            xPercent,
            ts,
          },
          strategy: strategy_conf.strategy,
        })
      }
      else {
        const xPercent = atr / close * 100 * strategy_conf.X_PERCENT_Multiple
        const stop = computeSteppedSL(entry, entry, xPercent)
        tradesState.set(symbol, {
          orderStatus: "Filled",
          symbol,
          entryPosition: {
            LastSL: stop,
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
        subscribeToTickers([symbol]);

        setTimeout(() => {
          //if order did not execute after a period of time => cancel
          if (tradesState.get(symbol)?.orderStatus === "Unfilled") {
            trade(symbol).update({ exitReason: `trade canceled ${symbol}, ${cvdStates.get(symbol)?.shortEMA?.length}`, canceled: true })
            trade(symbol).Kill({});
          }
        }, strategy_conf.TIMEOUT_CANDLE_COUNT * 60 * 1000 - 1_500);
      } catch (error) {
        await traderBoy().send(`error: ${JSON.stringify(error)}`);
      }
    },
    update: (values: TradeValues) => {
      if (!tradeState) {
        traderBoy().send(`no trade for this symbol: ${symbol} `)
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
        traderBoy().send(`no trade to kill for this symbol: ${symbol} `)
        return
      }

      unsubscribeFromTickers([symbol]);
      killPublicTradeTracking([symbol])
      resetTradingHelpers()
      // clearTradeTout()


      if (tradeState?.slId)
        orders.cancelOrder({
          symbol,
          orderId: tradeState.slId,
        });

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

      const reason = options?.exitReason || tradeState?.exitReason || "conditional stop hit"

      tradesState.delete(symbol);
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
    logger.error("🚀 ~ AvailableBalance ~ error:", error);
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
async function CalcMaxSize() {
  const multiple = strategy_conf.SIZE_MULTI / 1 //!await sizeDivider()
  return (await AvailableBalance()) * multiple;

}

export async function decideEntry(
  currentPrice: number,
  high: number,
  priceChange: number,
  atr: number
) {

  const { MIN_LOST_PER_TRADE_PCT, MAX_LOST_PER_TRADE_PCT, EXCHANGE_FEE, X_PERCENT_Multiple, MIN_SIZE } = strategy_conf;

  // const riskPct = strategy_conf.RISK_CAPITAL * 100; // qte willing to loss every trade

  const maxSize = await CalcMaxSize();
  console.log("🚀 ~ decideEntry ~ maxSize:", maxSize)

  const entry = Math.min(high * 1.001, Math.max(currentPrice + priceChange * 0.1, currentPrice + atr * 0.1)); // + priceChange * 0.1
  const atrPct = (Math.max(atr, priceChange) * 100) / currentPrice;
  let xPercent = Math.max(atrPct * X_PERCENT_Multiple, MIN_LOST_PER_TRADE_PCT)
  xPercent = Math.min(Math.abs(xPercent), MAX_LOST_PER_TRADE_PCT); //max lost in a trade
  const stop = computeSteppedSL(entry, currentPrice, xPercent);
  const risk = entry - stop;
  // const dollarRisk = (maxSize * riskPct) / 100;
  const size = maxSize * (1 - EXCHANGE_FEE)
  //const size = Math.min(dollarRisk / risk, maxSize) * (1 - EXCHANGE_FEE);
  // const Tp = (1 + ON_TAKE_PROFIT) * currentPrice

  if (size < MIN_SIZE) {
    await traderBoy().send(`error: size<minSize maxSize:${maxSize}, size:${size}`);
    return null;
  }

  return {
    active: true,
    entry,
    partialTake: true,
    risk,
    stop,
    size,
    xPercent /*  Tp */,
  };
}


export function computeSteppedSL(
  entryPrice: number,
  currentPrice: number,
  xPercent: number
): number {
  const x = xPercent / 100

  // Initial SL: entry - x%
  let sl = entryPrice * (1 - x)

  // If price has moved up at least x% → move SL to break-even
  if (currentPrice >= entryPrice * (1 + x)) {
    sl = entryPrice * (1 + strategy_conf.EXCHANGE_FEE);
  }

  // For every additional 2x% above entry, SL moves up by +x% of entry
  // const gainFromEntry = currentPrice - entryPrice;
  // const stepSize = entryPrice * 2 * x;
  // if (gainFromEntry >= stepSize) {
  //   const steps = Math.floor(gainFromEntry / stepSize); // how many 4x% blocks passed
  //   sl = entryPrice * (1 + steps * x);
  // }

  return sl;
}



