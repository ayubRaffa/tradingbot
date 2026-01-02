import { traderBoy } from "alerts/telegram"
import { Strategies } from "bybit/trades/types"
import { InstrumentsState } from "types"
import { HTFConfirm } from "./base"

export async function Bb_Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

  let match: string = null

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()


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
