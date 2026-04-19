import { traderBoy } from "alerts/telegram"
import { InstrumentsState, strategyReturn } from "types"
import { HTF } from "./base"
import { getInterval, IntervalToMinutes } from "utils"

export async function MA_Strategy(key: string, candleHistory: InstrumentsState[]): Promise<strategyReturn> {

    const [lastHistory, secondHistory] = candleHistory.slice(-2).reverse()
    try {


        const threshold = .02

        const minutes = IntervalToMinutes(getInterval(key))


        if (minutes >= 60)
            return null

        if (lastHistory.inds.atr / lastHistory.k.c < threshold)
            return null


        if (lastHistory.inds.ma.ka.l > lastHistory.inds.ma.ka.m
            && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.l
            // && lastHistory.inds.ma.ka.l - lastHistory.inds.ma.ka.m > lastHistory.inds.atr / 40
        )
            return { s: "Kama", r: "2,10,atr" }



        // if (lastHistory.inds.ma.ka.s > lastHistory.inds.ma.ka.m
        //     && secondHistory.inds.ma.ka.m > secondHistory.inds.ma.ka.s
        // ) {
        //     const lastMediumFrameCandle = await HTF(key)


        //     if ((lastMediumFrameCandle.inds.ma.e.s < lastMediumFrameCandle.inds.ma.e.m))
        //         return { s: "Kama", r: "7.5,7.5" }
        // }


    } catch (error) {
        console.log("key", key)
        console.log("caqndle.length", candleHistory.length)
        console.log("candleHistory.reverse()[0]", candleHistory.reverse()[0])
        console.log("candleHistory.reverse()[1]", candleHistory.reverse()[1])
        console.error('Error handling HighATR_Strategy:', error);
        traderBoy().send(`
            ${key}
            error ma_Strategy: ${error}
            `)
        return null

    }
}
