import { WebsocketClient } from "bybit-api";
import { BOT_CONFIG, TRADING_CONF } from "tradingbot_kline/config";
import logger from "tradingbot_kline/logger";
import { executionTopic, orderTopic, tickersTopic, walletTopic } from "./types";
import { CoinMapData } from "tradingbot_kline/types";
import { subscribeToTickers } from "tradingbot_kline/api-client";
import { AvailableBalance, CancelInvestment, computeSteppedSL, decideEntry, investedSymbols, loadStrategyConfigurations, Options, strategy_conf, updateInvestedS } from "./risk-manager";
import { getKey } from "../utiles";
import { traderBoy } from "tradingbot_kline/alerts/telegram";
import orders from "./orders";
import { coinsMap } from "tradingbot_kline/candles_Process";


let extraTime = 0



new WebsocketClient(Options)
  .on("update", async (res) => {
    if (res.topic === "wallet")
      AvailableBalance(+(res as walletTopic).data[0].totalAvailableBalance)

    if (res.topic === "execution") {
      const { symbol, side, orderId, execPrice, execFee, execQty, execValue } = (res as executionTopic).data[0]
      if (side === "Buy")
        updateInvestedS(symbol, {
          orderId,
          triggerPrice: +execPrice,
          orderStatus: "Filled",
          usdtValue: +execValue,
          sellingQty: +execQty - +execFee,

        })
    }
    if (res.topic === "order") {
      const { symbol, orderStatus, side } = (res as orderTopic).data[0]

      if (side === "Sell" && orderStatus === "Filled") {
        CancelInvestment(symbol)
      }
    }
  })
  .subscribe(["order", "wallet", "execution"], "v5Private")




export async function handleTickers(res: tickersTopic) {
  const tickerData = Array.isArray(res.data) ? res.data[0] : res.data;
  if (!tickerData || !tickerData.symbol) return;

  const { symbol, lastPrice } = tickerData



  if (!investedSymbols.has(symbol)) {
    logger.error("symbol not stored")
    return
    // process.exit(1)
  }

  const { entryPosition, triggerPrice, orderStatus, sellOrderId, sellingQty } = investedSymbols.get(symbol)

  if (!orderStatus) return

  if (orderStatus === "Waiting") {
    console.log('symbol', symbol)
  }

  if (orderStatus === "Unfilled") {
    console.log("lastPrice", lastPrice)
    if (lastPrice >= entryPosition.entry) {
      updateInvestedS(symbol, {
        orderStatus: "Waiting",
      })
      const orderId = await orders.placeMarketOrder({
        symbol,
        qty: entryPosition.size
      })
      if (!orderId) CancelInvestment(symbol)

    }

    return
  }


  if (orderStatus === "Filled") {
    console.log('Filled', symbol)
    const sellOrderId = await orders.placeStopLoss({
      symbol,
      quantity: sellingQty,
      triggerPrice: entryPosition.LastSL
    })
    if (sellOrderId) {

      updateInvestedS(symbol, {
        sellOrderId,
        orderStatus: "Untriggered"
      })
    }
  }


  if (orderStatus === "Untriggered") {
    //set stp lss
    // update sl if stop lost change
    const nextSL = computeSteppedSL(triggerPrice, +lastPrice, entryPosition.xPercent)
    if (nextSL > entryPosition.LastSL) {
      await orders.amendOrder({
        symbol,
        sellOrderId,
        nextSL
      })
      updateInvestedS(symbol, {
        entryPosition: {
          ...entryPosition,
          LastSL: nextSL,
        },
        orderStatus: "Untriggered",
      })
    }

    // take profit
    // if ((lastPrice - entryPosition.entry) / entryPosition.entry > TRADING_CONF.ON_TAKE_PROFIT) {
    // updateInvestedS(symbol, { orderStatus: "Waiting" })
    if (lastPrice >= entryPosition.Tp) {
      const orderId = await orders.exit({
        symbol,
        qty: sellingQty,
      })
      if (orderId) CancelInvestment(symbol)
      return
    }
    // }




    //seize prfit
    if (entryPosition.ts + strategy_conf.MAX_POSITION_HOLD + extraTime < Date.now()) {// passed nH after entry
      const key = getKey(symbol)

      const candlesHistory = coinsMap.get(key)
      const isLowerHigh = candlesHistory.find(c => c.kline.close > lastPrice)
      logger.warn("🚀 ~ handleTickers ~ isLowerHigh:", isLowerHigh)
      logger.warn('symbol', symbol)
      if (isLowerHigh) {
        const orderId = await orders.exit({
          symbol,
          qty: sellingQty,
        })
        if (orderId) CancelInvestment(symbol)
      } else {
        extraTime += 1000 * 60 * +BOT_CONFIG.KLINE_INTERVAL * 2
      }
    }
    return
  }


}


export async function ExecuteTrade(coinsMap: CoinMapData, strategy: "oversold" | "breakOut" | "MultiFrameAdx") {
  console.log("🚀 ~ ExecuteTrade ~ strategy:", strategy)
  const { close, open, symbol, high } = coinsMap.kline
  const { band, atr } = coinsMap.indicators

  loadStrategyConfigurations(strategy, {
    breakOut: 0.05,
    MultiFrameAdx: (atr / close) * 5,
    oversold: band.upper - close / close
  })

  console.log("🚀 ~ ExecuteTrade ~ atr:", atr)
  console.log('strategy_conf.ON_TAKE_PROFIT', strategy_conf.ON_TAKE_PROFIT)

  if (investedSymbols.size /* investedSymbols.has(symbol) || investedSymbols.values().next()?.value?.orderStatus === "Unfilled" */) {
    logger.warn(` already investin`)
    logger.info(symbol)
    return
  }

  const EntryData = await decideEntry(close, high, close - open)
  if (!EntryData) return
  const { entry, size, stop, priceChangePct, Tp } = EntryData
  const ts = Date.now()

  updateInvestedS(symbol, {
    entryPosition: {
      entry,
      LastSL: stop,
      size,
      Tp,
      xPercent: priceChangePct,
      ts,
    },
    orderStatus: "Unfilled",
  })

  try {
    subscribeToTickers([symbol])

    setTimeout(() => {
      //if order did not execute after a period of time => cancel
      if (investedSymbols.get(symbol)?.orderStatus === "Unfilled")
        CancelInvestment(symbol)
    }, strategy_conf.TIMEOUT_CANDLE_COUNT * +BOT_CONFIG.KLINE_INTERVAL * 60 * 1000 - 5_000);
    // setInterval(() => {
    // todo  //exit no matter what


    // }, 1000 * 60 * 60 * 5);

  } catch (error) {
    console.log("🚀 ~ ExecuteTrade:", error)
    await traderBoy().send(`error: ${JSON.stringify(error)}`)
    process.exit()
  }
}