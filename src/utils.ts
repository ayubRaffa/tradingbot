import * as fs from 'fs';
import * as path from 'path';
import { Intervals, IntervalsBinance } from './types'
import { KlineInterval } from 'binance';



// import { plot, green, blue, red, } from "asciichart";

/**
 * Utility functions for Kline-based trading bot
 */

/**
 * Clears the console
 */
export function clearConsole(): void {
  process.stdout.write('\x1Bc');
}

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
 * Calculates percentage change between two numbers
 */
export function calculatePercentageChange(oldVal: number, newVal: number): number {
  return ((newVal - oldVal) / oldVal) * 100;
}

/**
 * Generates a random ID
 */
export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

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
export const ReadJsonFile = async (key: string) => {
  try {
    const filePath = path.join(__dirname, `/json/${key}.json`);


    if (!fs.existsSync(filePath)) return null

    const fileContent = fs.readFileSync(filePath, 'utf-8');


    return JSON.parse(fileContent);

  } catch (error) {
    console.error('Error ReadJsonFile:', error);
  }
};
export const addObjectToFile = async (key: string, newObject: object) => {
  try {
    const filePath = path.join(__dirname, `/json/${key}.json`);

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




export function addDeleteAfter(list: string[], value: string, deleteAfter: number) {
  if (!list.includes(value)) {
    list.push(value);
    setTimeout(() => {
      // Remove item from the array
      list = list.filter(i => i !== value);
      console.log(`Deleted: ${value}`);
    }, deleteAfter);
  }
}

export function getKey(symbol: string, interval: string, tag?: string) { return `${interval}.${symbol}${tag ? `.${tag}` : ""}` }
export function getSymbol(key: string) { return key.split(".")[1] }
export function getInterval(key: string): Intervals | IntervalsBinance { return key.split(".")[0] as Intervals }

export function getKeySects(key: string) {
  const [interval, symbol, tag] = key.split(".")
  return { interval, symbol, tag }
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

export function sliceIntoFour<T>(arr: T[]): T[][] {
  const result: T[][] = [];
  const chunkSize = Math.ceil(arr.length / 4);

  for (let i = 0; i < arr.length; i += chunkSize) {
    result.push(arr.slice(i, i + chunkSize));
  }

  // If array was perfectly divisible by 4, this will return 4 chunks
  // If not, the last one might be smaller, or you might get < 4 chunks

  // Ensure exactly 4 chunks (even if some are empty)
  while (result.length < 4) {
    result.push([]);
  }

  return result.slice(0, 4); // Trim extra if array was too small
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

// export function drawChart(symbol: string, cvdSeries: number[], emaSeries: number[], longMa: number[]) {
//   const cvdPlot = downsample(cvdSeries);
//   const emaPlot = downsample(emaSeries);
//   const longEmaPlot = downsample(longMa);
//   const chart = plot([cvdPlot, emaPlot, longEmaPlot], {
//     height: 30,
//     colors: [green, blue, red],
//     format: (x) => x.toFixed(2),
//   });

//   console.clear();
//   console.log(chart);
//   console.log("Green: CVD  |  Blue: EMA | Red: long EMA");
//   console.log("symbol: ", symbol)

//   // --- write to file ---
//   // const time = new Date().toISOString();
//   // const header = `\n=== ${time} ===\n`;

//   // const logFile = `cvd_log_${symbol}_${getMinutes()}m.txt`;
//   // fs.appendFileSync(logFile, header + chart + "\n");
// }
// function downsample(data: number[], maxPoints = 100) {
//   if (data.length <= maxPoints) return data;
//   const step = Math.floor(data.length / maxPoints);
//   return data.filter((_, i) => i % step === 0);
// }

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

export function limitConcurrency(maxConcurrent: number) {
  let active = 0;
  const queue: (() => void)[] = [];

  function run<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const exec = () => {
        active++;
        fn()
          .then(resolve)
          .catch(reject)
          .finally(() => {
            active--;
            if (queue.length > 0) queue.shift()!();
          });
      };

      if (active < maxConcurrent) exec();
      else queue.push(exec);
    });
  }

  return run;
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

export function sleepUntilNOneMinuteBefore(targets: number[], n: number) {//[0, 15, 30, 45]true quarter-hour marks
  const now = new Date();

  const minute = now.getMinutes();
  const second = now.getSeconds();
  const ms = now.getMilliseconds();

  // find the next quarter
  let nextQuarter = targets.find(t => t > minute);
  if (nextQuarter === undefined) {
    // wrap to next hour at 00
    nextQuarter = 60;
  }

  // final target minute = one minute before the quarter
  const targetMinute = nextQuarter - n;

  // compute delay
  const minutesToWait = targetMinute - minute - 1;
  const delay =
    minutesToWait * 60_000 +
    (60 - second) * 1000 -
    ms;
  console.log("🚀 ~ sleepUntilNOneMinuteBefore ~ delay:", delay)

  return new Promise(resolve => setTimeout(resolve, delay));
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

export function sizeDivider(s: number): number {
  if (s >= 60) {
    return 100;
  } else if (s <= 1) {
    return 15;
  } else {
    // Calculate the percentage increase based on x
    const percentage = 15 + (s - 1) * 2.25;
    return Math.min(percentage, 100); // Ensure it doesn't exceed 100%
  }
}



export function MaxTp(i: number) {
  switch (i) {
    case 1:
      return 0.02
    case 3:
      return 0.025
    case 5:
      return 0.035
    case 15:
      return 0.06
    default:
      return 0.07
      break;
  }
}


const I: Record<Intervals, KlineInterval> = {
  "1": "1m",
  "3": "3m",
  "5": "5m",
  "15": "15m",
  "30": "30m",
  "60": "1h",
  "120": "2h",
  "240": "4h",
  "720": "12h",
  "360": "6h",
  "D": "1d",
  "W": "1w"
}
const IBybit: Record<Intervals, number> = {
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
  "W": 60 * 24 * 7
}
const IBinance: Record<IntervalsBinance, number> = {
  "1m": 1,
  "3m": 3,
  "5m": 5,
  "15m": 15,
  "30m": 30,
  "1h": 60,
  "2h": 120,
  "4h": 240,
  "6h": 360,
  "12h": 720,
  "1d": 60 * 24,
  "1w": 60 * 24 * 7
}
// export function BInterval<T extends boolean | undefined>(
//   i: T extends true ? KlineInterval : Intervals,
//   invert?: T
// ): T extends true ? Intervals : KlineInterval {
//   return (!invert
//     ? I[i as Intervals]
//     : Object.keys(I).find(k => I[k as Intervals] === i)
//   ) as never;
// }

export function IntervalMinutes(i: string): number {
  return IBinance[i] ?? IBybit[i]
}
