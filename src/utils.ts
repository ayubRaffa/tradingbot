import * as fs from 'fs';
import * as path from 'path';
import { Intervals, IntervalsBinance, OHLCT, exchanges } from './types'




// Function to add an object to the array stored in the JSON file
export const ReadJsonFile = async (key_page: string, p = "backTest/json") => {
  try {
    const filePath = path.join(__dirname, `${p}/${key_page}.json`);


    if (!fs.existsSync(filePath)) return null

    const fileContent = fs.readFileSync(filePath, 'utf-8');


    return JSON.parse(fileContent);

  } catch (error) {
    console.error('Error ReadJsonFile:', error);
  }
};
export const addObjectToFile = async (key: string, newObject: object, p = "backTest/json") => {
  try {
    const filePath = path.join(__dirname, `${p}/${key}.json`);

    // Step 1: Read the existing file (or create an empty array if it doesn't exist)
    let data = [];

    if (fs.existsSync(filePath)) {
      // If the file exists, read its contents
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      data = JSON.parse(fileContent);
    }

    // Step 2: Add the new object to the array
    data.push(newObject);

    // Step 3: Write the updated array back to the file
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));

    console.log('Object added successfully!');
  } catch (error) {
    console.error('Error adding object to file:', error);
  }
};

export const replaceobjectToFile = async (key: string, newObject: object, p = "backTest/json") => {
  try {
    const filePath = path.join(__dirname, `${p}/${key}.json`);


    if (!fs.existsSync(filePath)) {
      console.log("🚀 ~ replaceobjectToFile ~ filePath:", filePath)
      throw new Error("file nt exist")
    }

    fs.writeFileSync(filePath, JSON.stringify(newObject, null, 2));

    console.log('Object replaced successfully!');
  } catch (error) {
    console.error('Error adding object to file:', error);
  }
};

export function createKey(symbol: string, exchange: exchanges, interval: string, tag?: string) { return `${exchange}@${interval}.${symbol}${tag ? `.${tag}` : ""}` }
export function getInterval(key: string): Intervals | IntervalsBinance { return key.match(/(?<=@)[^.]+(?=\.)/)[0] as Intervals }

export function getKeySections(key: string) {
  const [exI, symbol, tag] = key.split(".")
  const [exchange, interval] = exI.split("@") as [exchanges, string]
  return { exchange, symbol, interval, tag }
}





let timeoutId: NodeJS.Timeout | null = null;
let count = 0

export function resetTimeout(duration: number, onTimeout: () => void, callAtFirst?: boolean) {
  // This function is called when we receive WebSocket data.
  // It resets the timeout.
  if (callAtFirst && count === 0) onTimeout();
  if (timeoutId) {
    clearTimeout(timeoutId);
  }
  count++
  timeoutId = setTimeout(() => {
    // console.log("count", count);
    count = 0
    onTimeout();
  }, duration);
}


// floor to step size
export function adjustBybitValue(value: number, step: number, mode: "floor" | "round" | "ceil"): number {
  const multiplier = 1 / step;
  //todo floor => ceil
  const precision = Math[mode](Math.log10(multiplier));
  return Number(
    (Math.floor(value * multiplier) / multiplier).toFixed(precision)
  );
}



export function createRateLimitedRunner(
  Mexconcurrent: number,
  tokensPerInterval: number,
  intervalMs: number
) {
  let active = 0;
  let tokens = tokensPerInterval;

  const queue: (() => void)[] = [];

  setInterval(() => {
    tokens = tokensPerInterval;
    drain();
  }, intervalMs);

  function drain() {
    while (active < Mexconcurrent && tokens > 0 && queue.length > 0) {
      const exec = queue.shift()!;
      tokens--;
      exec();
    }
  }

  function run<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const exec = () => {
        active++;

        fn()
          .then(resolve)
          .catch(reject)
          .finally(() => {
            active--;
            drain();
          });
      };

      queue.push(exec);
      drain();
    });
  }

  return run;
}
// export function limitConcurrency(Mexconcurrent: number) {
//   let active = 0;
//   const queue: (() => void)[] = [];

//   function run<T>(fn: () => Promise<T>): Promise<T> {
//     return new Promise((resolve, reject) => {
//       const exec = () => {
//         active++;
//         fn()
//           .then(resolve)
//           .catch(reject)
//           .finally(() => {
//             active--;
//             if (queue.length > 0) queue.shift()!();
//           });
//       };

//       if (active < Mexconcurrent) exec();
//       else queue.push(exec);
//     });
//   }

//   return run;
// }

export function precisionFromStep(step: string): number {
  return step.indexOf('.') === -1
    ? 0
    : step.replace(/0+$/, '').split('.')[1].length;
}

export function adjustValue(
  price: number,
  tick: number,
  Precision: number,
  mode: 'floor' | 'ceil' | 'round' = 'floor'
): string {
  const factor = price / tick;

  let adjustedFactor: number;
  switch (mode) {
    case 'ceil':
      adjustedFactor = Math.ceil(factor);
      break;
    case 'round':
      adjustedFactor = Math.round(factor);
      break;
    default:
      adjustedFactor = Math.floor(factor);
  }

  const adjustedPrice = adjustedFactor * tick;

  return adjustedPrice.toFixed(Precision);
}


export function combineValues(obj: unknown): string {
  let result = "";

  function walk(value: unknown) {
    if (typeof value === "string" || typeof value === "number") {
      result += String(value);
      return;
    }

    if (Array.isArray(value)) {
      for (const v of value) walk(v);
      return;
    }

    if (value && typeof value === "object") {
      for (const v of Object.values(value)) walk(v);
    }
  }

  walk(obj);
  return result;
}

export function isTimeFrameClosed(ts: number, tf: number) {
  const minute = Math.floor(ts / 60000);
  return minute % tf === 0;
}


export function IntervalToMinutes(i: string): number {
  const m = {
    //binance
    "1m": 1,
    "3m": 3,
    "5m": 5,
    "15m": 15,
    "30m": 30,
    "1h": 60,
    "2h": 120,
    "4h": 240,
    "6h": 360,
    "8h": 480,
    "12h": 720,
    "1d": 60 * 24,
    "1w": 60 * 24 * 7,
    //bybit
    "1": 1,
    "3": 3,
    "5": 5,
    "15": 15,
    "30": 30,
    "60": 60,
    "120": 120,
    "240": 240,
    "360": 360,
    "720": 720,
    "D": 60 * 24,
    "W": 60 * 24 * 7,
    //mexc
    "Min1": 1,
    "Min5": 5,
    "Min15": 15,
    "Min30": 30,
    "Min60": 60,
    "Hour4": 120,
    "Hour8": 240,
    "Day1": 60 * 24,
    "Week1": 60 * 24 * 7,
    "60m": 60

  }[i]

  return m//todo || IntervalToMinutes(BOT_CONFIG.BINANCE_INTERVALS[0]) * +i.split('@')[0]

}



export function getSortDirection(arr) {
  if (arr.length < 2) return null;

  for (let i = 1; i < arr.length; i++) {
    if (arr[i] >= arr[i - 1]) {
      // Check ascending
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[j] <= arr[j - 1]) return null;
      }
      return "ascending";
    }

    if (arr[i] <= arr[i - 1]) {
      // Check descending
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[j] >= arr[j - 1]) return null;
      }
      return "descending";
    }
  }

  return null; // all values are equal
}



export function sumGroups(array: OHLCT[], groupSize) {
  if (groupSize <= 0 || !Number.isInteger(groupSize)) {
    throw new Error("groupSize must be a positive integer");
  }

  const result: OHLCT[] = [];

  for (let i = 0; i < array.length; i += groupSize) {
    const group = array.slice(i, i + groupSize);
    const sum = aggregate(group);

    result.push(sum);
  }

  return result;
}


export function aggregate(candles: OHLCT[]): OHLCT {
  if (!candles.length) console.count("empty")
  try {

    return {
      t: candles[candles.length - 1].t,
      o: candles[0].o,
      h: Math.max(...candles.map(c => c.h)),
      l: Math.min(...candles.map(c => c.l)),
      c: candles[candles.length - 1].c,
      v: candles.reduce((s, c) => s + c.v, 0),
    };
  } catch (error) {
    console.log("🚀 ~ aggregate ~ candles:", candles)

  }
}


export function MexcWsIntervals(i: string) {
  return {
    "Min1": "1m",
    "Min5": "5m",
    "Min60": "60m",
    "Min30": "30m",
    "Min15": '15m',
    "15m": "Min15",
    "Hour4": "4h",
    "1m": "Min1",
    "5m": "Min5",
    "60m": "Min60",
    "30m": "Min30",
    "4h": "Hour4",
    "8h": "Hour8",
    "Hour8": "8h",
    "Day1": "1d",
    "1d": "Day1"
  }[i]
}



export function KeyToLinkId(key: string, type: "buy" | "sell" | "sl" | "tp" | 'oco') {
  const newK = key
    .replace(".", "_")
    .replace("@", "-")
  return `${newK}_${type}_${(Date.now() / 10_000).toFixed(0)}`
}
export function LinkIdToKey(LinkId: string) {
  const newK = LinkId
    .replace("-", "@")
    .split("_")
  return { key: `${newK[0]}.${newK[1]}`, tag: newK[2] }
}



