import { traderBoy } from "alerts/telegram"
import { BINANCE_INTERVALS } from "config"
import { highVolumeBinanceSymbols } from "trades/binance/api"
import { highVolumeBybitSymbols } from "trades/bybit/api"
import { InstrumentsState, strategyReturn } from "types"
import { aggregate, getInterval, getKeySects, getSymbol, IntervalToMinutes } from "utils"


const blackList = ["BTTCUSDT", "MOVEUSDT"]

export function HighATR_Strategy(key: string, candleHistory: InstrumentsState[]): strategyReturn {

  const [lastHistory, secondHistory, third] = candleHistory.slice(-3).reverse()
  try {

    const { symbol, interval } = getKeySects(key)

    if (!isHighV(key)) return null


    if (blackList.includes(symbol)) return null


    const minutes = IntervalToMinutes(interval)

    const Ks = candleHistory.map((e) => e.k)



    const { c, o } = lastHistory.k


    // if (minutes > 240) {
    //   const agg4 = aggregate(Ks.slice(-20))
    //   const agg3 = aggregate(Ks.slice(-4))

    //   if (

    //     (agg3.c - agg3.o) > lastHistory.inds.atr * 3 &&
    //     (agg4.c - agg4.o) > lastHistory.inds.atr * 6
    //     && (c - o) > 0// secondHistory.inds.atr

    //   )
    //     return { s: 'aggregate>=240', r: "5,5,atr", m: lastHistory }

    // } else if (minutes >= 120) {
    //   const agg2 = aggregate(Ks.slice(-200))
    //   const agg = aggregate(Ks.slice(-40))
    //   if (

    //     (agg.c - agg.o) > lastHistory.inds.atr * 9 &&
    //     (agg2.c - agg2.o) > lastHistory.inds.atr * 13
    //     && (c - o) > 0// secondHistory.inds.atr

    //   )
    //     return { s: 'aggregate', r: "5,5,atr", m: lastHistory }
    // }


    // const threshold =
    //   minutes <= 120
    //     ? -20
    //     : minutes <= 360
    //       ? -15
    //       : -10


    // const { c: lowC, o: lowO } = aggregate(Ks.slice(-5))
    // const { c: medC, o: medO, l: medL } = aggregate(Ks.slice(-20, -4))
    // const { c: highC, o: highO } = aggregate(Ks.slice(-100, -21))


    // if (minutes < 120) {
    /*   if (
        (medC - medO) / medO < -.05 &&
        medL > lowC
      )
        return { s: "med_high_<120", r: "0,0,entry", m: lastHistory }

    } */ /* else
      if (minutes < 720) {
        if (
          (highC - highO) > (medC - medO) &&
          (medC - medO) / medO > .25
        )
          return { s: "med_high", r: "15,15,atr", m: lastHistory }

      } *//*  else {
    if (
      (medC - medO) / medO > 1 &&
      lowC - lowO / lowO < 0
    )
      return { s: "med_high_entry", r: "5,5,atr", m: lastHistory }

  } */




    return null

  } catch (error) {
    console.log("key", key)
    console.log("candle.length", candleHistory.length)
    console.log("candleHistory.reverse()[0]", candleHistory.reverse()[0])
    console.log("candleHistory.reverse()[1]", candleHistory.reverse()[1])
    console.error('Error handling HighATR_Strategy:', error);
    traderBoy().send(`
            ${key}
            error Er_Strategy: ${error}
            `)
    return null

  }
}


function isHighV(key: string) {
  const isBinance = BINANCE_INTERVALS.includes(getInterval(key))

  if (isBinance) return highVolumeBinanceSymbols.includes(getSymbol(key))

  return highVolumeBybitSymbols.includes(getSymbol(key))
}