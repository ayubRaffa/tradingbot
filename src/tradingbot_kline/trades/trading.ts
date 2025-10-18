import { WebsocketClient } from "bybit-api";
import { BOT_CONFIG } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, Strateries, tickersTopic, walletTopic } from "./types";
import { subscribeToTickers } from "tradingbot_kline/api-client";
import {
  AvailableBalance,
  CancelInvestment,
  computeSteppedSL,
  createInvestmentS,
  decideEntry,
  investedInstrument,
  loadStrategyConfigurations,
  strategy_conf,
  updateInvestedS,
} from "./risk-manager";
import { getKey } from "../utiles";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import orders from "./orders";
import { coinsMap } from "tradingbot_kline/candles_Process";
import { WsOptions } from "./config";

let extraTime = 0;

export const PrivateWsClient = new WebsocketClient(WsOptions)

PrivateWsClient.on("update", async (res) => {
  if (res.topic === "wallet")
    AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance);

  if (res.topic === "execution") {
    const { symbol, side, orderId, execPrice, execFee, execQty } = (
      res as executionTopic
    ).data[0];
    if (side === "Buy")
      // if (!investedInstrument) {
      //   const EntryData = await decideEntry(close, high, close - open);
      //   if (!EntryData) return;
      //   const { entry, size, stop /*  Tp */, xPercent } = EntryData;
      //   traderBoy().send(`stop ${stop}`)
      //   const ts = Date.now();
      //   createInvestmentS(symbol)
      // }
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

  if (!investedInstrument) {
    logger.error("symbol not stored");
    return;
    // process.exit(1)
  }

  const { entryPosition,
    strategy,
    triggerPrice,
    orderStatus,
    sellingQty,
    slId, symbol:
    investedS,
    brokeEven,
    timedOut,
    highestPrice
  } = investedInstrument;

  if (investedS !== symbol) {
    traderBoy().send(`investedS!==symbol ${investedS}!==${symbol}`)
    return
  }

  if (!orderStatus) return;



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
    traderBoy().send(`excuteTrade ${symbol}, ${strategy}`)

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
    if (lastPrice >= close * (1 + 0.075)) {
      orders.exit({
        symbol,
        qty: sellingQty,
      });
      traderBoy().send(`exit do to spike surge higher than 7.5%: ${symbol}`);
      CancelInvestment(symbol);
    }
    //set stp lss
    // update sl if stop lost change
    const nextSL = computeSteppedSL(triggerPrice, +lastPrice, entryPosition.xPercent)
    if (nextSL > entryPosition.LastSL) {
      await orders.amendOrder({
        symbol,
        sellOrderId: slId,
        nextSL
      })
      updateInvestedS(symbol, {
        entryPosition: {
          ...entryPosition,
          LastSL: nextSL,
        },
        orderStatus,
      })

      if (!brokeEven && nextSL >= triggerPrice) {
        updateInvestedS(symbol, {
          brokeEven: true,
          orderStatus,
        })
        traderBoy().send(`brokeEven: ${symbol}`);
      }
    }


    if (brokeEven) {
      if (highestPrice > lastPrice * (1 + (entryPosition.xPercent / 100 / 1.5))) {
        traderBoy().send(`tailing stop exit: highestPrice ${highestPrice} lastPrice:${lastPrice} x:${entryPosition.xPercent}`);
        orders.exit({
          symbol,
          qty: sellingQty
        })
        updateInvestedS(symbol, { orderStatus: "Waiting" })
      }
      else if (lastPrice > (highestPrice || 0)) updateInvestedS(symbol, { highestPrice: lastPrice, orderStatus })
    }

    //seize prfit
    if (
      !timedOut &&
      entryPosition.ts + strategy_conf.MAX_POSITION_HOLD - 2_500 + extraTime <
      Date.now()
    ) {
      // passed nH after entry
      const key = getKey(symbol);

      const candlesHistory = coinsMap.get(key);
      const isLowerHigh = candlesHistory.filter((c) => c.kline.close > lastPrice);
      if (isLowerHigh.length < 1) {
        updateInvestedS(symbol, {
          timedOut: true,
          orderStatus
        })
      } else {
        extraTime += 1000 * 60 * +BOT_CONFIG.KLINE_INTERVAL * 2;
      }
    }
    return;
  }
}

export async function ExecuteTrade(
  symbol: string,
  strategy: Strateries["name"]
) {
  const coin = coinsMap.get(getKey(symbol))
  const lastHistory = coin[coin.length - 1];
  // const { band, atr } = coinsMap.indicators;


  if (
    investedInstrument /* investedSymbols.has(symbol) || investedSymbols.values().next()?.value?.orderStatus === "Unfilled" */
  ) {
    const { timedOut, sellingQty, symbol: investedSymbol } = investedInstrument

    if (!timedOut) return

    traderBoy().send(`symbole timedOut ${investedSymbol},`)
    await Promise.all([
      orders.exit({
        symbol: investedSymbol,
        qty: sellingQty,
      }),
      CancelInvestment(investedSymbol)
    ])
  }

  // updateInvestedS(symbol, { orderStatus: "Unfilled" });

  loadStrategyConfigurations(
    strategy
    /*    {
      breakOut: 0.05,
      MultiFrameAdx: (atr / close) * 1.5,
      oversold: (atr / close) * 1.5 //(band.sma - close) / close
    } */
  );
  const { kline: { high, close, open }, indicators: { atr } } = lastHistory
  const EntryData = await decideEntry(close, high, close - open, atr);
  if (!EntryData) return;
  const { entry, size, stop /*  Tp */, xPercent } = EntryData;
  const ts = Date.now();

  createInvestmentS(symbol)

  updateInvestedS(symbol, {
    entryPosition: {
      entry,
      LastSL: stop,
      size,
      /*  Tp, */
      xPercent,  //Math.abs(stop - close / close) * 100,
      ts,
    },
    strategy,
    orderStatus: "Unfilled",
  });


  try {
    subscribeToTickers([symbol]);

    setTimeout(() => {
      //if order did not execute after a period of time => cancel
      if (investedInstrument?.orderStatus === "Unfilled") {
        traderBoy().send(`investment cancled ${symbol}, `);
        CancelInvestment(symbol);
      }
    }, strategy_conf.TIMEOUT_CANDLE_COUNT * +BOT_CONFIG.KLINE_INTERVAL * 60 * 1000 - 5_000);
  } catch (error) {
    console.log("🚀 ~ ExecuteTrade:", error);
    await traderBoy().send(`error: ${JSON.stringify(error)}`);
  }
}

export async function ExitTrade(symbol: string) {
  traderBoy().send(`exit d t red heiken candle detected, ${symbol}`);
  await Promise.all([
    orders.exit({
      symbol,
      qty: investedInstrument.sellingQty,
    }),
    // CancelInvestment(symbol)
  ])
}




