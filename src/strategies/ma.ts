import { traderBoy } from "alerts/telegram"
import { Strategies } from "trades/types"
import { InstrumentsState } from "types"
import { HigherFrames } from "./base"

export async function movingAverageX_Strategy(key: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {

    let match: string = null

    try {

        const [lastHistory, secondHistory] = candlesHistory.slice(-2).reverse()



        //* Kama cross accrued
        if (
            (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.l
                && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.l)
        )
            match = await HigherFrames("kama_s/l", key, lastHistory)


        if (
            (lastHistory.inds.ma.ka.s < lastHistory.inds.ma.ka.m
                && secondHistory.inds.ma.ka.s > secondHistory.inds.ma.ka.m)
        )
            match = await HigherFrames("kama_s/m", key, lastHistory)

        /* //* Kama cross reversed
        if (
            (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.l
                && secondHistory.inds.ma.ka.s < secondHistory.inds.ma.ka.l)
        )
            match = await HigherFrames("kama_s/l", key, lastHistory)


        if (
            (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.m
                && secondHistory.inds.ma.ka.s < secondHistory.inds.ma.ka.m)
        )
            match = await HigherFrames("kama_s/m", key, lastHistory) */

        if (
            (lastHistory.inds.ma.ka.m < lastHistory.inds.ma.ka.l
                && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l)
        )
            match = await HigherFrames("kama_m/l", key, lastHistory)


        //* ema cross
        if (
            (lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.l
                && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.l)
        )
            match = await HigherFrames("ema_s/l", key, lastHistory)


        if (
            (lastHistory.inds.ma.e.s < lastHistory.inds.ma.e.m
                && secondHistory.inds.ma.e.s > secondHistory.inds.ma.e.m)
        )
            match = await HigherFrames("ema_s/m", key, lastHistory)

        /*  //* ema cross reversed
         if (
             (lastHistory.inds.ma.e.s > lastHistory.inds.ma.e.l
                 && secondHistory.inds.ma.e.s < secondHistory.inds.ma.e.l)
         )
             match = await HigherFrames("ema_s/l_rev", key, lastHistory)
 
 
         if (
             (lastHistory.inds.ma.e.s > lastHistory.inds.ma.e.m
                 && secondHistory.inds.ma.e.s < secondHistory.inds.ma.e.m)
         )
             match = await HigherFrames("ema_s/m_rev", key, lastHistory) */

        if (
            (lastHistory.inds.ma.e.m < lastHistory.inds.ma.e.l
                && secondHistory.inds.ma.e.m > secondHistory.inds.ma.e.l)
        )
            match = await HigherFrames("ema_m/l", key, lastHistory)




        return match

    } catch (error) {
        console.error('Error handling movingAverageXStrategy:', error.message);
        traderBoy().send(`error movingAverageXStrategy: ${error.toString()}`)
        // console.log(candlesHistory.length, symbol)
        return null

    }
}
