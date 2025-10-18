import {
  instruments,
  unsubscribeFromTickers,
} from "tradingbot_kline/api-client";
import { RestClientV5 } from "bybit-api";
import logger from "tradingbot_kline/logger";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import { InvestementValues, Strateries } from "./types";
import orders from "./orders";
import { floorToStep } from "tradingbot_kline/utiles";
import { default_Conf, WsOptions } from "./config";




export let strategy_conf: typeof default_Conf & {
  strategy: Strateries["name"];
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
        // ON_TAKE_PROFIT: tp.MultiFrameAdx,
        TIMEOUT_CANDLE_COUNT: 2,
      };
      break;
    case "movingAverageX":
      strategy_conf = {
        ...default_Conf,
        strategy: "movingAverageX",
        // MAX_SIZE: 0.25,// 1/4 balance
        // ON_TAKE_PROFIT: tp.breakOut
      };
      break;
    case "oversold":
      strategy_conf = {
        ...default_Conf,
        MAX_POSITION_HOLD: 1000 * 60 * 60,
        MAX_LOST_PER_TRADE: 0.02,
        MIN_LOST_PER_TRADE: 0.005,
        strategy: "oversold",
        // ON_TAKE_PROFIT: tp.oversold,
        TIMEOUT_CANDLE_COUNT: 2,
      };
      break;
    default:
      strategy_conf = { ...default_Conf, strategy: "maAlign" }
      break;
  }
}




export let investedInstrument: InvestementValues | null = null;
// export const investedInstrument = new Map<string, InvestementValues>();

export const createInvestmentS = (symbol: string) => {
  if (investedInstrument) {
    traderBoy().send(`investedins already exist: ${investedInstrument.toString()}`)
    return
  }
  investedInstrument = { orderStatus: "Waiting", symbol };
}

export const updateInvestedS = (symbol: string, values: InvestementValues) => {
  if (!investedInstrument || investedInstrument?.symbol !== symbol) {
    traderBoy().send(`investedInstrument?.symbol !== symbol ${investedInstrument?.symbol} ${symbol} `)
    return
  }

  Object.keys(values).forEach((v) => {
    if (values[v]) {
      investedInstrument[v] = values[v];
    }
  });
  // addObjectToFile(getKey(symbol), investedInstrument);
};

export async function CancelInvestment(symbol: string) {
  if (investedInstrument?.symbol !== symbol) {
    traderBoy().send(`CancelInvestment investedInstrument?.symbol !== symbol ${investedInstrument?.symbol} ${symbol} `)
    return
  }

  const slId = investedInstrument?.slId;
  investedInstrument = null;
  unsubscribeFromTickers([symbol]);

  if (slId)
    await orders.cancelOrder({
      symbol,
      orderId: slId,
    });
  // if (tpId)
  //   orders.cancelOrder({
  //     symbol,
  //     orderId: tpId,
  //   });
  logger.info("investment canceled", symbol);
}

export const AvailableBalance: (newBalance?: number) => number | Promise<number> = async (b) => {
  if (b) return b;
  try {
    const res = await new RestClientV5(WsOptions).getWalletBalance({
      accountType: "UNIFIED",
    });
    return +res.result.list[0].totalAvailableBalance;
  } catch (error) {
    logger.error("🚀 ~ AvailableBalance ~ error:", error);
    process.exit(1);
  }
};

const maxSizeFn = async () =>
  (await AvailableBalance()) * strategy_conf.MAX_SIZE;

export async function decideEntry(
  currentPrice: number,
  high: number,
  priceChange: number,
  atr: number
) {
  const riskPct = strategy_conf.RISK_CAPITAL * 100; // qte willing to loss every trade

  const maxSize = await maxSizeFn();
  const minSize = 1.5;
  const entry = Math.min(high * 1.001, currentPrice + priceChange * 0.1); // + priceChange * 0.1
  const atrPct = (atr * 100) / currentPrice;
  const xPercent = atrPct * 1.5
  const stop = computeSteppedSL(entry, currentPrice, xPercent);
  const risk = entry - stop;
  const dollarRisk = (maxSize * riskPct) / 100;
  const size =
    Math.min(dollarRisk / risk, maxSize) * (1 - strategy_conf.EXCHANGE_FEE);
  // const Tp = (1 + strategy_conf.ON_TAKE_PROFIT) * currentPrice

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
  let x = Math.min(Math.abs(xPercent) / 100, strategy_conf.MAX_LOST_PER_TRADE); //max lost in a trade

  x = Math.max(x, strategy_conf.MIN_LOST_PER_TRADE);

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


export function prepareOrder(symbol: string, rawPrice: number, rawQty: number) {
  const instrument = instruments[symbol];

  const { basePrecision, tickSize, minOrderAmt, quotePrecision } = instrument;

  let price = rawPrice;

  if (rawPrice) {
    price = floorToStep(price, quotePrecision);
    price = floorToStep(price, tickSize);
  }

  if (!rawQty) return { price };

  // align qty
  let qty = rawQty;
  qty = floorToStep(qty, basePrecision);

  //todo // enforce notional
  // const notional = price * qty;
  // if (notional < minOrderAmt) {
  //   // bump qty up to minimum notional
  //   qty = floorToStep(minOrderAmt / price, qtyStep);
  // }

  return { price, qty };
}
