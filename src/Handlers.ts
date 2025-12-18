// import { triggerKlineAlert } from "./alert-system";
import { AnalyzeKline, processKlineRawData } from "./kline_processor";
import { resetTimeout } from "./utils";
import { restClient } from "./api";
import { traderBoy } from "./alerts/telegram";



const is = []
export async function handleKlineUpdate(res) {
  const closedInterval = processKlineRawData(res)
  if (!closedInterval) return;

  if (!is.includes(closedInterval)) is.push(closedInterval)


  resetTimeout((1000), () => {
    AnalyzeKline(is)
    is.length = 0
  })

}


export async function handleOrderBook(symbol: string,
  lastPrice: number,
  windowPct: number,
  side: "toBuy" | "toSell",
) {

  try {
    const { result } = await restClient.getOrderbook({ symbol, category: "spot", limit: 200 })

    if (result && result.a && result.b) {
      // convert strings to numbers and store
      const asks = (result.a as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);
      const bids = (result.b as [string, string][]).map(([p, s]) => [Number(p), Number(s)] as [number, number]);

      //
      const orderbook = { bids, asks };
      const midPrice = lastPrice;
      // const candles = coinsMap.get(getKey(result.s)).map(e => e.kline)
      // const avgVol = candles.slice(-10).reduce((s, c) => s + c.volume, 0) / 10;

      const upLimit = midPrice * (1 + windowPct / 100);
      const downLimit = midPrice * (1 - windowPct / 100);

      let inWindow: [number, number][]

      if (side === "toBuy") inWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      else if (side === "toSell") inWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      const accumulatedSizes = inWindow.reduce((a, c) => a + c[1], 0)

      //* ----------

      // upLimit = midPrice * (1 + higherWindowPct / 100);
      // downLimit = midPrice * (1 - higherWindowPct / 100);

      // const asksInWindow = orderbook.asks.filter(l => l[0] > midPrice && l[0] <= upLimit);
      // const bidsInWindow = orderbook.bids.filter(l => l[0] < midPrice && l[0] >= downLimit);

      // const askWeighted = asksInWindow.reduce((s, l) => s + l[1] * l[0], 0);
      // const bidWeighted = bidsInWindow.reduce((s, l) => s + l[1] * l[0], 0);

      // const weightedImbalance = askWeighted + bidWeighted === 0 ? 0 : (bidWeighted - askWeighted) / (askWeighted + bidWeighted);

      return { accumulatedSizes, upLimit, downLimit }

    }
  } catch (error) {
    await traderBoy().send(`getMaxPositionSize: ${error?.message ?? error}`);
  }
}



