import { traderBoy } from "alerts/telegram";
import { HTFConfirm } from "./base";
import { InstrumentsState } from "types";
import { Strategies } from "bybit/trades/types";

export async function maSlopStrategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

  let match: string = null

  try {

    const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



    if (
      lastHistory.inds.ma.ka.m - lastHistory.inds.ma.ka.s < lastHistory.inds.atr * 3
      && secondHistory.inds.ma.ka.m - secondHistory.inds.ma.ka.s > lastHistory.inds.atr * 3
    )
      match = await HTFConfirm("kamaSlop_s/m_3", key, lastHistory)



    return match

  } catch (error) {
    console.error('Error handling maSlopStrategy:', error.message);
    traderBoy().send(`
            ${key}
            error maSlopStrategy: ${error.toString()}
            `)
    return null

  }
}