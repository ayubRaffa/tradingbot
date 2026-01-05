import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { HTFConfirm } from "./base"

export async function Er_Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<strategyReturn> {

  let match: strategyReturn = null

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()


    if (
      secondHistory.inds.er < 0.9 &&
      lastHistory.inds.er >= 0.9 && lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m)
      match = await HTFConfirm("er", key, lastHistory)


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
