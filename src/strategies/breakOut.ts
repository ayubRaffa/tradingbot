

// export async function BreakOutStrategy(symbol: string, candlesHistory: InstrumentsState[]): Promise<Strategies["name"]> {
//   try {

//     const failStep = ""

//     const lastHistory = candlesHistory[candlesHistory.length - 1]

//     if (lastHistory.indicators.ma.e.s > lastHistory.indicators.ma.e.m
//       && lastHistory.kline.c > lastHistory.indicators.ma.e.s
//     ) {
//       // if (candlesHistory.slice(-3).find(e => e.indicators.er35 >= 0.3)) {
//       if (!(candlesHistory.slice(-100, -10).find(e => e.indicators.er35 >= 0.2))) {
//         if (lastHistory.kline.c > candlesHistory.slice(-100, -2).map(e => e.kline.c).sort((a, b) => b - a)[0]) {


//           // await GetKlineHistory(intervals[BOT_CONFIG.KLINE_INTERVAL].medium, { symbols: [symbol], UnConfirmed: true, limit: 200, debug: true, backTest: { end: lastHistory.kline.t } })
//           // const MediumFrameState = coinsMap.get(getKey(symbol, intervals[BOT_CONFIG.KLINE_INTERVAL].medium))

//           // if (MediumFrameState.slice(-1)[0].indicators.fdi < 1.5) {

//           return "breakOut"
//         }

//         // } else failStep = "fdi on medium >1.5"

//         // if (failStep)
//         //   console.log("failStep", failStep, symbol, "movingAverageX_KAMA")


//       }
//       // }
//     }



//   } catch (error) {
//     console.error('Error handling Kline update:', error);
//     await traderBoy().send(`error BreakOutStrategy: ${error.toString()}`)
//   }
// }

