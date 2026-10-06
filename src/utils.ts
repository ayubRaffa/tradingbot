import * as fs from 'fs';
import * as path from 'path';
import { Intervals, IntervalsBinance, OHLCT } from './types'
import { BINANCE_INTERVALS, BOT_CONFIG, MexcWsOptions } from 'config';
import { highVolumeBinanceSymbols } from 'trades/binance/api';
import { highVolumeBybitSymbols } from 'trades/bybit/api';
import { Candle } from 'node-binance-api';



/**
 * Formats a number with commas
 */
export function formatNumber(num: number): string {
  return num.toLocaleString('en-US');
}

/**
 * Sleeps for the specified milliseconds
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generates a random ID
 */


/**
 * Formats timestamp to readable time
 */
export function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString();
}



export const WriteTextFile = async (
  key: string,
  text: string
): Promise<boolean> => {
  try {
    const filePath = path.join(__dirname, `/trades/text/${key}.txt`);

    // Ensure directory exists
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(filePath, text, "utf-8");
    return true;

  } catch (error) {
    console.error("Error WriteTextFile:", error);
    return false;
  }
};
// Function to add an object to the array stored in the JSON file
export const ReadJsonFile = async (key_page: string) => {
  try {
    const filePath = path.join(__dirname, `backTest/json/${key_page}.json`);


    if (!fs.existsSync(filePath)) return null

    const fileContent = fs.readFileSync(filePath, 'utf-8');


    return JSON.parse(fileContent);

  } catch (error) {
    console.error('Error ReadJsonFile:', error);
  }
};
export const addObjectToFile = async (key: string, newObject: object) => {
  try {
    const filePath = path.join(__dirname, `backTest/json/${key}.json`);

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

export function createKey(symbol: string, exchange: "bn" | "by" | "mx", interval: string, tag?: string) { return `${exchange}@${interval}.${symbol}${tag ? `.${tag}` : ""}` }
export function getInterval(key: string): Intervals | IntervalsBinance { return key.match(/(?<=@)[^.]+(?=\.)/)[0] as Intervals }

export function getKeySections(key: string) {
  const [exI, symbol, tag] = key.split(".")
  const [exchange, interval] = exI.split("@") as ["bn" | "by" | "mx", string]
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
export function floorToStep(value: number, step: number): number {
  const multiplier = 1 / step;
  //todo floor => ceil
  const precision = Math.floor(Math.log10(multiplier));
  return Number(
    (Math.floor(value * multiplier) / multiplier).toFixed(precision)
  );
}

export function groupConsecutive(arr: number[]): number[][] {
  if (arr.length === 0) return [];

  const groups: number[][] = [];
  let currentGroup: number[] = [arr[0]];

  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === arr[i - 1]) {
      currentGroup.push(arr[i]);
    } else {
      groups.push(currentGroup);
      currentGroup = [arr[i]];
    }
  }
  groups.push(currentGroup);
  return groups;
}

export function sliceIntoChunks<T>(arr: T[], chunks: number): T[][] {
  const result: T[][] = [];
  const chunkSize = Math.ceil(arr.length / chunks);

  for (let i = 0; i < arr.length; i += chunkSize) {
    result.push(arr.slice(i, i + chunkSize));
  }

  // Ensure exactly `chunks` number of arrays (fill with empty if needed)
  while (result.length < chunks) {
    result.push([]);
  }

  // Trim if overshot
  return result.slice(0, chunks);
}

export function getMinutes() {
  const now = new Date();
  const hours = now.getHours().toString().padStart(2, '0');
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const seconds = now.getSeconds().toString().padStart(2, '0');

  return `${hours}_${minutes}_${seconds}`
};

export function percentAway(num: number, avgPos: number, avgNeg: number) {
  if (num === 0) return 0;

  const avg = num > 0 ? avgPos : avgNeg;
  const diff = Math.abs(num - avg);
  const percent = (diff / Math.abs(avg)) * 100;

  return percent;
}


export function withTimeout<T>(promise: Promise<T>, ms = 5000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error("Timeout")), ms)
    )
  ]);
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
export function findKeyInMap<K, V>(
  map: Map<K, V>,
  predicate: (value: V, key: K) => boolean
): K | undefined {
  for (const [key, value] of map) {
    if (predicate(value, key)) return key;
  }
  return undefined;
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

export function sizeDivider(m: number): number {
  switch (m) {
    case 5:
      return 15
    case 15:
      return 20
    case 30:
      return 25
    case 60:
      return 35
    case 120:
      return 45
    case 240:
      return 60
    case 360:
      return 65
    case 480:
      return 75
    case 720:
      return 80
    default:
      return 50
  }
}


export function MaxTp(i: number) {
  switch (i) {
    case 1:
      return 0.03
    case 3:
      return 0.035
    case 5:
      return 0.04
    case 15:
      return 0.06
    default:
      return 0.06
      break;
  }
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

  return m || IntervalToMinutes(BOT_CONFIG.BINANCE_INTERVALS[0]) * +i.split('@')[0]

}



export function getSortDirection(arr) {
  if (arr.length < 2) return null;

  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > arr[i - 1]) {
      // Check ascending
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[j] <= arr[j - 1]) return null;
      }
      return "ascending";
    }

    if (arr[i] < arr[i - 1]) {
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
    "Hour4": "4h",
    "1m": "Min1",
    "5m": "Min5",
    "60m": "Min60",
    "4h": "Hour4",
  }[i]
}



export function KeyToLinkId(key: string, type: "buy" | "sell" | "sl" | "tp" | 'oco') {
  const newK = key
    .replace(".", "_")
    .replace("@", "-")
  return `${newK}_${type}_${(Date.now() / 1_000).toFixed(0)}`
}
export function LinkIdToKey(LinkId: string) {
  const newK = LinkId
    .replace("-", "@")
    .split("_")
  return { key: `${newK[0]}.${newK[1]}`, tag: newK[2] }
}