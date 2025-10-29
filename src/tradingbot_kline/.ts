/* const avnt = [{
    open: 0.221086328125,
    high: 0.2234,
    low: 0.2207,
    close: 0.222125,
}, {
    open: 0.220718212890625,
    high: 0.2212,
    low: 0.2182,
    close: 0.22035000000000002,
}, {
    open: 0.2222091796875,
    high: 0.2265,
    low: 0.221,
    close: 0.2237,
}, {
    open: 0.22400468750000002,
    high: 0.2279,
    low: 0.22400468750000002,
    close: 0.2258,
}, {
    open: 0.22467744140625,
    high: 0.2263,
    low: 0.2244,
    close: 0.22535,
}, {
    open: 0.224701123046875,
    high: 0.2258,
    low: 0.2234,
    close: 0.224725,
}, {
    open: 0.22488852539062498,
    high: 0.227,
    low: 0.2224,
    close: 0.225075,
}, {
    open: 0.22647084960937502,
    high: 0.2296,
    low: 0.2261,
    close: 0.22805,
}, {
    open: 0.226687744140625,
    high: 0.2307,
    low: 0.2219,
    close: 0.2269,
}, {
    open: 0.22676943359375,
    high: 0.2289,
    low: 0.2252,
    close: 0.22685,
}, {
    open: 0.2267716796875,
    high: 0.229,
    low: 0.225,
    close: 0.226775,
}, {
    open: 0.22628837890625,
    high: 0.2266,
    low: 0.2248,
    close: 0.2258,
}, {
    open: 0.22669589843750002,
    high: 0.2289,
    low: 0.2258,
    close: 0.22710000000000002,
}, {
    open: 0.226335205078125,
    high: 0.2273,
    low: 0.2247,
    close: 0.225975,
}, {
    open: 0.226017236328125,
    high: 0.2268,
    low: 0.2245,
    close: 0.2257,
}, {
    open: 0.2261345703125,
    high: 0.2268,
    low: 0.2255,
    close: 0.22625,
}, {
    open: 0.22612021484375,
    high: 0.2267,
    low: 0.2254,
    close: 0.22609999999999997,
}, {
    open: 0.2261099609375,
    high: 0.2271,
    low: 0.2251,
    close: 0.2261,
}, {
    open: 0.225753955078125,
    high: 0.2266,
    low: 0.2246,
    close: 0.22540000000000002,
}, {
    open: 0.22508916015625,
    high: 0.2254,
    low: 0.2225,
    close: 0.22442499999999999,
}, {
    open: 0.22538154296875001,
    high: 0.2265,
    low: 0.2247,
    close: 0.22567500000000001,
}, {
    open: 0.227128955078125,
    high: 0.2319,
    low: 0.2259,
    close: 0.228875,
}, {
    open: 0.22866357421875,
    high: 0.2314,
    low: 0.2286,
    close: 0.23020000000000002,
}, {
    open: 0.22941914062500002,
    high: 0.2315,
    low: 0.2283,
    close: 0.23017500000000002,
}, {
    open: 0.23056025390625,
    high: 0.2346,
    low: 0.2299,
    close: 0.2317,
}, {
    open: 0.23121748046875001,
    high: 0.2335,
    low: 0.2298,
    close: 0.231875,
}, {
    open: 0.23250869140625002,
    high: 0.2359,
    low: 0.2311,
    close: 0.2338,
}, {
    open: 0.233365771484375,
    high: 0.2384,
    low: 0.2303,
    close: 0.23422500000000002,
}, {
    open: 0.234945556640625,
    high: 0.241,
    low: 0.2328,
    close: 0.236525,
}, {
    open: 0.23736118164062503,
    high: 0.2427,
    low: 0.2361,
    close: 0.23977500000000002,
}, {
    open: 0.23915859375000004,
    high: 0.2429,
    low: 0.2388,
    close: 0.24095000000000003,
}, {
    open: 0.24158100585937503,
    high: 0.249,
    low: 0.2396,
    close: 0.24400000000000002,
}, {
    open: 0.24300332031250002,
    high: 0.2516,
    low: 0.2388,
    close: 0.244425,
}, {
    open: 0.24170180664062502,
    high: 0.2418,
    low: 0.239,
    close: 0.2404,
}, {
    open: 0.24141455078125,
    high: 0.2425,
    low: 0.239,
    close: 0.24112499999999998,
}
]

import { RestClientV5 } from "bybit-api";


type OHLC = { open: number; high: number; low: number; close: number };

function wickNoiseByColor(candles: OHLC[], window: number) {
    const sliced = candles.slice(-window);

    const greenRatios: number[] = [];
    const redRatios: number[] = [];

    for (const c of sliced) {
        const isGreen = c.close >= c.open;
        const range = Math.max(c.high - c.low, 1e-8); // prevent div by 0

        if (isGreen) {
            const lowerWick = Math.min(c.open, c.close) - c.low;
            greenRatios.push(lowerWick / range);
        } else {
            const upperWick = c.high - Math.max(c.open, c.close);
            redRatios.push(upperWick / range);
        }
    }

    function stats(values: number[]) {
        const n = values.length;
        if (n === 0) return { avg: 0, std: 0 };
        const mean = values.reduce((sum, v) => sum + v, 0) / n;
        const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / (n > 1 ? n - 1 : 1);
        return { avg: mean, std: Math.sqrt(variance) };
    }

    return {
        green: stats(greenRatios),
        red: stats(redRatios)
    };
}
function InconsistentVolatility(
    candles: OHLC[],
    window: number,
): number {
    if (candles.length < window + 1) {
        console.log("🚀 ~ InconsistentVolatility ~ candles:", candles)
    };

    const pctChanges: number[] = [];
    for (let i = 1; i < candles.length; i++) {
        const prev = candles[i - 1].close;
        const curr = candles[i].close;
        const change = (curr - prev) / prev;
        pctChanges.push(Math.abs(change));
    }

    const recent = pctChanges.slice(-window);
    const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
    const variance = recent.reduce((a, b) => a + (b - mean) ** 2, 0) / recent.length;
    const std = Math.sqrt(variance);
    const ratio = mean === 0 ? 0 : std / mean;

    // return true if regime is inconsistent
    return ratio;
}
function getColorFlipRate(candles: OHLC[], window: number): number {
    const recent = candles.slice(-window);
    let flips = 0;
    for (let i = 1; i < recent.length; i++) {
        const prevUp = recent[i - 1].close > recent[i - 1].open;
        const currUp = recent[i].close > recent[i].open;
        if (prevUp !== currUp) flips++;
    }
    return flips / (recent.length - 1);
}
console.log(InconsistentVolatility(avnt, 14))
console.log(getColorFlipRate(avnt, 14))
console.log(wickNoiseByColor(avnt, 14)) */



function maStraightness(ma) {
    if (ma.length < 3) return 0;

    const n = ma.length;
    const x0 = 0, x1 = n - 1;
    const y0 = ma[0], y1 = ma[n - 1];
    const slope = (y1 - y0) / (x1 - x0);

    // Compute total deviation from ideal straight line
    let deviationSum = 0;
    for (let i = 0; i < n; i++) {
        const expected = y0 + slope * (i - x0);
        deviationSum += Math.abs(ma[i] - expected);
    }

    // Normalize by total price movement to get a ratio
    const totalMove = Math.abs(y1 - y0) || 1;
    return deviationSum / totalMove;
}
