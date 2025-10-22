import {

  subscribeToTickers,
  unsubscribeFromTickers,
} from "tradingbot_kline/api-client";
import { RestClientV5 } from "bybit-api";
import logger from "tradingbot_kline/logger";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { Strategies, TradeValues } from "./types";
import orders from "./orders";
import { addObjectToFile, getKey, ReadJsonFile } from "tradingbot_kline/utils";
import { default_Conf, WsOptions } from "./config";
import { coinsMap, BtcTrend } from "tradingbot_kline/candles_Process";
import { BOT_CONFIG } from "tradingbot_kline/config";




export let strategy_conf: typeof default_Conf & {
  strategy: Strategies["name"];
} = { ...default_Conf, strategy: "MultiFrameAdx" };

export function loadStrategyConfigurations(
  s: (typeof strategy_conf)["strategy"] /* tp: Record<typeof strategy_conf["strategy"], number> */
) {
  switch (s) {
    case "MultiFrameAdx":
      strategy_conf = {
        ...default_Conf,
        strategy: "MultiFrameAdx",
        MAX_POSITION_HOLD: 1000 * 60 * 60,
      };
      break;
    case "movingAverageX":
      strategy_conf = {
        ...default_Conf,
        strategy: "movingAverageX",
      };
      break;
    case "oversold":
      strategy_conf = {
        ...default_Conf,
        MAX_POSITION_HOLD: 1000 * 60 * 60,
        strategy: "oversold",
      };
      break;
    default:
      strategy_conf = { ...default_Conf, strategy: "maAlign" }
      break;
  }
}




export let tradedInstrument: TradeValues | null = null;

export const trade = {
  create: async (symbol: string, entry?: number) => {
    if (tradedInstrument) {
      traderBoy().send(`trade already exist: ${tradedInstrument.toString()}`)
      return
    }

    const coin = coinsMap.get(getKey(symbol))
    if (!coin?.length) {
      traderBoy().send(`coin not found ${symbol}: ${coin}`);
      return
    }
    const lastHistory = coin[coin.length - 1];
    const { kline: { high, close, open }, indicators: { atr } } = lastHistory

    if (!entry) {
      const EntryData = await decideEntry(close, high, close - open, atr);
      if (!EntryData) return;
      const { entry, size, stop /*  Tp */, xPercent } = EntryData;
      const ts = Date.now();


      tradedInstrument = {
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
      };
    }
    else {
      const xPercent = atr / close * 100 * 1.5
      const stop = computeSteppedSL(entry, entry, xPercent)
      tradedInstrument = {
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
      };
    }

    try {
      subscribeToTickers([symbol]);

      setTimeout(() => {
        //if order did not execute after a period of time => cancel
        if (tradedInstrument?.orderStatus === "Unfilled") {
          trade.Kill(symbol, { exitReason: `trade canceled ${symbol}, ` });
        }
      }, strategy_conf.TIMEOUT_CANDLE_COUNT * +BOT_CONFIG.KLINE_INTERVAL * 60 * 1000 - 2_500);
    } catch (error) {
      await traderBoy().send(`error: ${JSON.stringify(error)}`);
    }
  },
  update: (symbol: string, values: TradeValues) => {
    if (!tradedInstrument || tradedInstrument?.symbol !== symbol) {
      traderBoy().send(`tradedInstrument?.symbol !== symbol ${tradedInstrument?.symbol} ${symbol} `)
      return
    }

    Object.keys(values).forEach((v) => {
      if (values[v]) {
        tradedInstrument[v] = values[v];
      }
    });
  },
  Kill: async (symbol: string, options: { sellValue?: number, price?: number, exitReason?: string }) => {
    if (tradedInstrument?.symbol !== symbol) {
      traderBoy().send(`CancelInvestment tradedInstrument?.symbol !== symbol ${tradedInstrument?.symbol} ${symbol} `)
      return
    }
    const slId = tradedInstrument?.slId;
    unsubscribeFromTickers([symbol]);

    if (slId)
      orders.cancelOrder({
        symbol,
        orderId: slId,
      });

    const { ma, trend, isErr } = await BtcTrend();

    addObjectToFile("trades", {
      exitReason: options?.exitReason || tradedInstrument?.exitReason,
      brokeEven: tradedInstrument.brokeEven ?? false,
      strategy: tradedInstrument.strategy,
      timedOut: tradedInstrument.timedOut ?? false,
      timeStamp: new Date().toISOString(),
      performance: {
        entre: tradedInstrument.entryPosition.entry,
        exit: options.price,
        XPercent: tradedInstrument.entryPosition.xPercent,
        EntryValue: tradedInstrument.entryPosition.size,
        ExitValue: options.sellValue,
      },
      btcMarket: !isErr && ma.short < ma.medium || trend === "bearish"
    } as typeof tradedInstrument);


    traderBoy().send(`invest canaled: ${options?.exitReason || tradedInstrument?.exitReason}`);
    tradedInstrument = null;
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
async function sizeDivider() {
  const tradesHistory = await ReadJsonFile("trades")
  if (!tradesHistory || !tradesHistory.length)
    return 1
  const indexOfBE = tradesHistory.reverse().findIndex(e => e.brokeEven)
  return indexOfBE * 2 || 1
};
async function CalcMaxSize() {
  const multiple = strategy_conf.SIZE_MULTI / await sizeDivider()
  return (await AvailableBalance()) * multiple;

}

export async function decideEntry(
  currentPrice: number,
  high: number,
  priceChange: number,
  atr: number
) {

  const { MIN_LOST_PER_TRADE_PCT, MAX_LOST_PER_TRADE_PCT, EXCHANGE_FEE, X_PERCENT_Multiple } = strategy_conf;

  const riskPct = strategy_conf.RISK_CAPITAL * 100; // qte willing to loss every trade

  const maxSize = await CalcMaxSize();

  const minSize = 1.5;
  const entry = Math.min(high * 1.001, currentPrice + priceChange * 0.1); // + priceChange * 0.1
  const atrPct = (Math.max(atr, priceChange) * 100) / currentPrice;
  let xPercent = Math.max(atrPct * X_PERCENT_Multiple, MIN_LOST_PER_TRADE_PCT)
  xPercent = Math.min(Math.abs(xPercent), MAX_LOST_PER_TRADE_PCT); //max lost in a trade
  const stop = computeSteppedSL(entry, currentPrice, xPercent);
  const risk = entry - stop;
  const dollarRisk = (maxSize * riskPct) / 100;
  const size =
    Math.min(dollarRisk / risk, maxSize) * (1 - EXCHANGE_FEE);
  // const Tp = (1 + ON_TAKE_PROFIT) * currentPrice

  if (size < minSize) {
    logger.error("size is smaller than the min size");
    await traderBoy().send(`error: size<minSize`);
    return null;
  }

  //todo size > liquidity in 0.5% order book  then size = li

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
  let sl = entryPrice * (1 - x);

  // If price has moved up at least x% → move SL to break-even
  if (currentPrice >= entryPrice * (1 + x) * (1 + strategy_conf.EXCHANGE_FEE)) {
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



