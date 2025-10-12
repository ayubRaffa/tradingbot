import { RestClientV5 } from "bybit-api";

export const restClient = new RestClientV5();



// const res = await restClient.getInstrumentsInfo({ category: "spot" });

// console.log(res.result.list.filter(e => e.status === "Trading").length)

const response = await restClient.getTickers({
    category: 'linear',
    // symbol: "PROVEUSDT"
});

const symbolData = response.result.list
    .filter(ticker => {
        const volume = parseFloat(ticker.turnover24h || '0');
        return volume >= 0
            && ticker.lastPrice
        // && ticker.price24hPcnt
        // && !stableCoins.includes(ticker.symbol);
    })
    .sort((a, b) => +b.turnover24h - +a.turnover24h) // Sort by volume descending
    .slice(0, 700);

console.log("🚀 ~ getSymbols ~ response.result.list:", symbolData.length)
console.log('%c ', 'font-size: 1px; padding: 125px 125px; background-size: 250px 250px; background: no-repeat url(https://i2.wp.com/i.giphy.com/media/12BYUePgtn7sis/giphy-downsized.gif?w=770&amp;ssl=1);');
console.log('%cerror src\tradingbot_kline\t.ts line:29 ', 'color: red; display: block; width: 100%;', "error");
console.log('%csrc\tradingbot_kline\t.ts:30 Object', 'color: white; background-color: #007acc;', { a: 3 });
console.log('%csrc\tradingbot_kline\t.ts:31 Object', 'color: #26bfa5;', "sdqdsfsdf");