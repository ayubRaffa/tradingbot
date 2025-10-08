import { WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, tickersTopic, walletTopic } from "./types";
import { CoinMapData } from "tradingbot_kline/types";
import { subscribeToTickers } from "tradingbot_kline/api-client";
import {
  AvailableBalance,
  CancelInvestment,
  decideEntry,
  investedSymbols,
  loadStrategyConfigurations,
  Options,
  strategy_conf,
  updateInvestedS,
} from "./risk-manager";
import { getKey } from "../utiles";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import orders from "./orders";
import { coinsMap } from "tradingbot_kline/candles_Process";

let extraTime = 0;

new WebsocketClient(Options)
  .on("update", async (res) => {
    if (res.topic === "wallet")
      AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

    if (res.topic === "execution") {
      const { symbol, side, orderId, execPrice, execFee, execQty } = (
        res as executionTopic
      ).data[0];
      if (side === "Buy")
        updateInvestedS(symbol, {
          orderId,
          triggerPrice: +execPrice,
          orderStatus: "Filled",
          // usdtValue: +execValue,
          sellingQty: +execQty - +execFee,
        });
    }
    if (res.topic === "order") {
      const { symbol, orderStatus, side } = (res as orderTopic).data[0];

      if (side === "Sell" && orderStatus === "Filled") {
        CancelInvestment(symbol);
      }
    }
  })
  .subscribe(["order", "wallet", "execution"], "v5Private");

export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  const { symbol, lastPrice } = tickerData;

  if (!investedSymbols.has(symbol)) {
    logger.error("symbol not stored");
    return;
    // process.exit(1)
  }

  const { entryPosition, triggerPrice, orderStatus, sellingQty, slId } = investedSymbols.get(symbol);

  if (!orderStatus) return;

  if (orderStatus === "Waiting") {
    console.log("symbol", symbol);
  }

  if (orderStatus === "Unfilled") {
    if (lastPrice >= entryPosition.entry) {
      updateInvestedS(symbol, {
        orderStatus: "Waiting",
      });
      const orderId = await orders.placeMarketOrder({
        symbol,
        qty: entryPosition.size,
      });
      if (!orderId) CancelInvestment(symbol);
    }

    return;
  }

  if (orderStatus === "Filled") {
    console.log("Filled", symbol);
    const [stopLostId] = await Promise.all([
      orders.placeStopLoss({
        symbol,
        quantity: sellingQty,
        triggerPrice: entryPosition.LastSL,
      }),
      // orders.placeTakeProfit({
      //   symbol,
      //   quantity: sellingQty,
      //   triggerPrice: entryPosition.Tp
      // })
    ]);
    updateInvestedS(symbol, {
      slId: stopLostId,
      // tpId: TakeProfitId,
      orderStatus: "Untriggered",
    });
    // CancelInvestment(symbol)
  }

  if (orderStatus === "Untriggered") {
    const history = coinsMap.get(getKey(symbol));
    const close = history[history.length - 1].kline.close;
    if (lastPrice >= close * (1 + 0.05)) {
      orders.exit({
        symbol,
        qty: sellingQty,
      });
      traderBoy().send(`exit do to spike surge higher than 5%: ${symbol}`);
      CancelInvestment(symbol);
    }
    //set stp lss
    // update sl if stop lost change
    // const nextSL = computeSteppedSL(triggerPrice, +lastPrice, entryPosition.xPercent)
    // if (nextSL > entryPosition.LastSL) {
    //   traderBoy().send(`nextSL:${nextSL}`)
    //   await orders.amendOrder({
    //     symbol,
    //     sellOrderId: slId,
    //     nextSL
    //   })
    //   updateInvestedS(symbol, {
    //     entryPosition: {
    //       ...entryPosition,
    //       LastSL: nextSL,
    //     },
    //     orderStatus: "Untriggered",
    //   })
    // }

    //seize prfit
    if (
      entryPosition.ts + strategy_conf.MAX_POSITION_HOLD + extraTime <
      Date.now()
    ) {
      // passed nH after entry
      const key = getKey(symbol);

      const candlesHistory = coinsMap.get(key);
      const isLowerHigh = candlesHistory.filter((c) => c.kline.close > lastPrice);
      if (isLowerHigh.length > 1) {
        updateInvestedS(symbol, {
          timedOut: true,
          orderStatus: "Untriggered"
        })
      } else {
        extraTime += 1000 * 60 * +BOT_CONFIG.KLINE_INTERVAL * 2;
      }
    }
    return;
  }
}

export async function ExecuteTrade(
  coinsMap: CoinMapData,
  strategy: "oversold" | "breakOut" | "MultiFrameAdx"
) {
  const { close, open, symbol, high } = coinsMap.kline;
  // const { band, atr } = coinsMap.indicators;

  if (
    investedSymbols.size /* investedSymbols.has(symbol) || investedSymbols.values().next()?.value?.orderStatus === "Unfilled" */
  ) {
    logger.warn(` already investin`, symbol);
    const { timedOut, sellingQty } = investedSymbols.values().next().value
    if (timedOut) {
      const investedSymbol = investedSymbols.keys().next().value
      await Promise.all([
        orders.exit({
          symbol: investedSymbol,
          qty: sellingQty,
        }),
        CancelInvestment(investedSymbol)
      ])
      traderBoy().send(`exit d t TIMEOUT reached, ${investedSymbol}`);
    } else return;
  }

  updateInvestedS(symbol, { orderStatus: "Unfilled" });

  loadStrategyConfigurations(
    strategy
    /*    {
      breakOut: 0.05,
      MultiFrameAdx: (atr / close) * 1.5,
      oversold: (atr / close) * 1.5 //(band.sma - close) / close
    } */
  );

  const EntryData = await decideEntry(close, high, close - open);
  if (!EntryData) return;
  const { entry, size, stop /*  Tp */ } = EntryData;
  const ts = Date.now();

  updateInvestedS(symbol, {
    entryPosition: {
      entry,
      LastSL: stop,
      size,
      /*  Tp, */
      xPercent: Math.abs(stop - close / close) * 100,
      ts,
    },
    orderStatus: "Unfilled",
  });

  try {
    subscribeToTickers([symbol]);

    setTimeout(() => {
      //if order did not execute after a period of time => cancel
      if (investedSymbols.get(symbol)?.orderStatus === "Unfilled")
        CancelInvestment(symbol);
    }, strategy_conf.TIMEOUT_CANDLE_COUNT * +BOT_CONFIG.KLINE_INTERVAL * 60 * 1000 - 5_000);
  } catch (error) {
    console.log("🚀 ~ ExecuteTrade:", error);
    await traderBoy().send(`error: ${JSON.stringify(error)}`);
  }
}

export async function ExitTrade(symbol: string) {
  const investedSymbol = investedSymbols.get(symbol);
  const orderId = await orders.exit({
    symbol,
    qty: investedSymbol.sellingQty,
  });
  if (orderId)
    traderBoy().send(`exit d t red heiken candle detected, ${symbol}`);
  CancelInvestment(symbol);
}
