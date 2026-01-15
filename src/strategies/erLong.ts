import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"

export async function erLl_Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<strategyReturn> {

  let match: strategyReturn = null

  // return 'klsdfjlk'

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()


    if (
      lastHistory.inds.erxxs >= 1
      // && secondHistory.inds.erxxs < 0.8
    ) {
      match = { HTF_atr: 0, s: 'erxxs' }
    }
    if (
      lastHistory.inds.ersss >= 1
      // && secondHistory.inds.erxxs < 0.8
    ) {
      match = { HTF_atr: 0, s: 'ersss' }
    }




    return match
  } catch (error) {
    console.error('Error handling movingAverageXStrategy:', error);
    console.log(candlesHistory.length)
    console.log(candlesHistory[candlesHistory.length - 1])
    console.log(key)
    traderBoy().send(`
            ${key}
            error movingAverageXStrategy: ${error.toString()}
            `)
    // console.log(candlesHistory.length, symbol)
    return null

  }
}
