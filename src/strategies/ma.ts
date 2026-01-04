import { traderBoy } from "alerts/telegram"
import { Strategies } from "bybit/trades/types"
import { InstrumentsState } from "types"
import { HTFConfirm } from "./base"

export async function movingAverageX_Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

    let match: string = null

    // return 'klsdfjlk'

    try {

        const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



        //* Kama cross accrued
        if (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
            && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
            match = await HTFConfirm("kama_s/l", key, lastHistory)


        if (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m
            && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m)
            match = await HTFConfirm("kama_s/m", key, lastHistory)




        //* ema cross
        if (lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.l
            && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.l)
            match = await HTFConfirm("ema_s/l", key, lastHistory)


        if (lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m
            && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.m)
            match = await HTFConfirm("ema_s/m", key, lastHistory)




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
