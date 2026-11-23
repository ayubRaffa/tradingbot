import { traderBoy } from "alerts/telegram";
import { InstrumentsState, OHLC, strategyReturn } from "types";
import { createKey, getKeySections } from "utils";
import { trade } from "../trades/binance/trading";
import { findMeanReversionEntry2 } from "indicators";
import { assetStore } from "candles_Process";

export function MeanReversionExitStrategies(
  key: string,
  assetLastPrice: number,
  btcLastPrice: number,
  meanOptions: strategyReturn["meanOptions"]
): boolean {


  const { symbol, exchange, interval } = getKeySections(key)

  const btcHistory = assetStore.get(createKey("BTCUSDT", exchange, interval))
  const candleHistory = assetStore.get(key)

  if (!btcHistory) {
    console.count("btc not found")
    return null
  }

  // const lastCandle = candleHistory[candleHistory.length - 1]

  // if (Math.floor(btcHistory[btcHistory.length - 1].k.t / 10_000) !== Math.floor(lastCandle.k.t / 10_000)) {
  //   console.count("timestamp not match")
  //   return null
  // }





  try {


    if (!meanOptions) {
      console.error("meanOptions not found")
      return null
    }

    const { ZScore, candleLength, exitZD } = meanOptions


    const AssetSample = candleHistory
      .slice(-candleLength)
      .map((a) => a.k)

    const btcSample = btcHistory
      .slice(-candleLength)
      .map((e) => e.k)

    AssetSample[AssetSample.length - 1] = { c: assetLastPrice, t: 0, h: 0, v: 0, l: 0, o: 0 }
    if (btcLastPrice)
      btcSample[btcSample.length - 1] = { c: btcLastPrice, t: 0, h: 0, v: 0, l: 0, o: 0 }
    const entry2 = findMeanReversionEntry2(
      {
        symbol: "BTCUSDT",
        candles: btcSample
      },
      {
        symbol,
        candles: AssetSample
      },
      "ASSET_B",
      {
        window: candleLength - 1,
        exitZ: Math.min(2, ZScore * exitZD),
      }
    );
    if (entry2.signal === "SELL_B") {
      // zScore[key] = undefined
      return true
    }





  } catch (error) {

    // console.log("🚀 ~ StrategiesV2 ~ lastHistory:", lastHistory)

    console.error('Error handling movingAverageXStrategy:', error);
    return false

  }
}



export function CalculateSL_TP(

  key: string,
  entry: number,
  matchingCandle: InstrumentsState,
  sl_tpRatioString: string,

) {

  if (!sl_tpRatioString) {

    traderBoy(`
      sl_tpRatioString nt set
      key:${key}
      `)

    return {}

  }


  const [tp_multiplier, sl_multiplayer, base] = sl_tpRatioString.split(",")



  if (!base || !+tp_multiplier || !+sl_multiplayer) {
    console.log(`
      base messing
      ${sl_tpRatioString}
      key:${key}
      `)

    return {}
  }

  const { k, inds } = matchingCandle

  let xPercent: number;
  let xTp: number

  switch (base) {
    case "atr":
      xPercent = (inds.atr * +sl_multiplayer)
      xTp = (inds.atr * +tp_multiplier)
      break;
    case "pch":
      xPercent = (Math.abs(k.c - k.o) * +sl_multiplayer)
      xTp = (Math.abs(k.c - k.o) * +tp_multiplier)
      break;
    case "entry":
      xPercent = (entry * +sl_multiplayer)
      xTp = (entry * +tp_multiplier)
      break;
  }


  const TP = k.c + Math.min(xTp, k.c * .195)
  const SL = k.c - Math.min(xPercent, k.c * .195)




  return {
    TP,
    SL,
  };
}




