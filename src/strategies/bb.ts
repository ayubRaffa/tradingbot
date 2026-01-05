import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { HTFConfirm } from "./base"

export async function Bb_Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<strategyReturn> {

  let match: strategyReturn = null

  try {

    const [lastHistory] = candlesHistory.slice(-1)


    if (lastHistory.inds.bb.lower > lastHistory.k.o
      && lastHistory.inds.bb.lower < lastHistory.k.c)
      match = await HTFConfirm("bb", key, lastHistory)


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
