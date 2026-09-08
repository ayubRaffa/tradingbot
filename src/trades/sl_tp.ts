import { traderBoy } from "alerts/telegram";
import { InstrumentsState, OHLC } from "types";

export function CalculateSL_TP(
  key: string,
  price: number,
  matchingCandle: InstrumentsState,
  sl_tpRatioString: string,
) {

  if (!sl_tpRatioString) {

    traderBoy().send(`
      sl_tpRatioString nt set
      key:${key}
      `)

    return {}

  }


  const [tp_multiplier, sl_multiplayer, base] = sl_tpRatioString.split(",")


  const { k, inds } = matchingCandle

  let xPercent: number;
  let xTp: number

  if (base === "atr") {
    xPercent = (inds.atr * +sl_multiplayer)
    xTp = (inds.atr * +tp_multiplier)
  } else {
    const pch = Math.abs(k.c - k.o)
    xPercent = (pch * +sl_multiplayer)
    xTp = (pch * +tp_multiplier)
  }

  const TP = k.c + Math.min(xTp, k.c * .195)
  const SL = k.c - Math.min(xPercent, k.c * .195)




  return {
    TP,
    SL,
  };
}


