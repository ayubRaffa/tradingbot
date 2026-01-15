import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { HTFConfirm } from "./base"

export function HighATR_Strategy(key: string, candlesHistory: InstrumentsState[]): strategyReturn {

  let match: strategyReturn = null

  try {

    const [secondHistory, lastHistory] = candlesHistory.slice(-2)


    if (Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.o >= 0.25)
      match = { s: "-20", HTF_atr: 0 }

    if (
      Math.abs(lastHistory.k.c - lastHistory.k.o) / lastHistory.k.c >= 0.1 &&
      Math.abs(lastHistory.k.c - lastHistory.k.o) > Math.abs(secondHistory.k.c - secondHistory.k.o) * 250
      // && (secondHistory.k.c - secondHistory.k.o) * 1.1 >= secondHistory.inds.atr
    )
      match = { s: "*250", HTF_atr: 0 }


    return match

  } catch (error) {
    console.error('Error handling Er_Strategy:', error.message);
    traderBoy().send(`
            ${key}
            error Er_Strategy: ${error.toString()}
            `)
    return null

  }
}
