import { traderBoy } from "alerts/telegram";
import { InstrumentsState, OHLC } from "types";
import { getKeySections } from "utils";
import { trade } from "./binance/trading";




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
    traderBoy(`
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




