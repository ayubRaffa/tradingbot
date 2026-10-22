
// import * as cheerio from "cheerio";

// import { restClient } from "./api";

// type BinanceNotice = {
//   title: string;
//   url: string;
//   publishedAt: string | null;
//   description: string;
//   classification: string;
// };

// type BinanceCheckResult = {
//   exchange: "BINANCE";
//   symbol: string;
//   classification: string;
//   confirmedDelisted: boolean;
//   notices: BinanceNotice[];
//   status?: string;
//   checkedAt: string;
// };

// const BINANCE_ANNOUNCEMENTS =
//   "https://www.binance.com/bapi/composite/v1/public/cms/article/catalog/list/query";

// const IMPORTANT_TERMS = [
//   {
//     classification: "DELISTING_ANNOUNCED",
//     pattern: /\b(delist(?:ing|ed)?|removal of spot trading pairs|remove spot trading pairs|trading pair removal|cease trading)\b/i,
//   },
//   {
//     classification: "TRADING_SUSPENSION",
//     pattern: /\b(suspend(?:ed|sion)?\s+(?:spot\s+)?trading|halt(?:ed)?\s+trading|temporary suspension|trading suspension|resume trading)\b/i,
//   },
//   {
//     classification: "LISTING_OR_TRADING_UPDATE",
//     pattern: /\b(new spot trading pairs|will list|spot listing|trading will open|trading opens)\b/i,
//   },
//   {
//     classification: "EXCHANGE_NOTICE",
//     pattern: /\b(maintenance|system upgrade|wallet maintenance|deposit suspension|withdrawal suspension|network upgrade|token swap|migration)\b/i,
//   },
// ];

// function matchesBinanceSymbol(text: string, symbol: string): boolean {
//   const normalized = symbol.toUpperCase().trim();

//   // Match both BTCUSDT and BTC/USDT, without matching
//   // a symbol embedded in a longer alphanumeric identifier.
//   const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
//   const pair = normalized.match(/^([A-Z0-9]+)(USDT|USDC|BTC|ETH|BNB|FDUSD|TUSD|TRY|EUR|BRL|USD)$/);

//   const alternatives = [
//     escaped,
//     ...(pair ? [
//       `${pair[1]}/${pair[2]}`,
//       `${pair[1]}-${pair[2]}`,
//     ] : []),
//   ];

//   return alternatives.some(candidate =>
//     new RegExp(
//       `(^|[^A-Z0-9])${candidate}($|[^A-Z0-9])`,
//       "i",
//     ).test(text)
//   );
// }

// function classifyNotice(title: string, description: string): string | null {
//   const text = `${title} ${description}`;

//   for (const term of IMPORTANT_TERMS) {
//     if (term.pattern.test(text)) {
//       return term.classification;
//     }
//   }

//   return null;
// }

// async function getBinanceAnnouncements(
//   pages = 5,
// ): Promise<BinanceNotice[]> {
//   const results: BinanceNotice[] = [];

//   for (let page = 1; page <= pages; page++) {
//     const url = new URL(BINANCE_ANNOUNCEMENTS);

//     url.search = new URLSearchParams({
//       type: "1",
//       pageNo: String(page),
//       pageSize: "50",
//       catalogId: "48",
//     }).toString();

//     const response = await fetch(url, {
//       signal: AbortSignal.timeout(15_000),
//       headers: {
//         "User-Agent": "Mozilla/5.0",
//         "Accept": "application/json",
//       },
//     });

//     if (!response.ok) {
//       console.log("🚀 ~ getBinanceAnnouncements ~ response:", response)
//       throw new Error(
//         `Binance announcements HTTP ${response.status}`,
//       );
//     }

//     const data = await response.json();

//     // This is a website endpoint, not a documented,
//     // stable public API. Validate its shape before using it.
//     const articles = data?.data?.articles;

//     if (!Array.isArray(articles)) {
//       throw new Error(
//         "Unexpected Binance announcement response; schema may have changed",
//       );
//     }

//     for (const article of articles) {
//       const title = String(article.title ?? "");
//       const description = String(
//         article.body ?? article.description ?? "",
//       );

//       const classification = classifyNotice(title, description);

//       if (!classification) continue;

//       results.push({
//         title,
//         url: article.code
//           ? `https://www.binance.com/en/support/announcement/detail/${article.code}`
//           : "https://www.binance.com/en/support/announcement",
//         publishedAt: article.releaseDate
//           ? new Date(Number(article.releaseDate)).toISOString()
//           : null,
//         description,
//         classification,
//       });
//     }

//     if (articles.length < 50) break;
//   }

//   return results;
// }

// async function getBinanceSpotStatus(symbol: string) {
//   const url = new URL("https://api.binance.com/api/v3/exchangeInfo");
//   url.searchParams.set("symbol", symbol.toUpperCase());

//   const response = await fetch(url, {
//     signal: AbortSignal.timeout(15_000),
//   });

//   if (response.status === 400) {
//     const error = await response.json().catch(() => null);

//     if (error?.code === -1121) {
//       return null;
//     }

//     throw new Error(
//       `Binance exchangeInfo error: ${JSON.stringify(error)}`,
//     );
//   }

//   if (!response.ok) {
//     throw new Error(`Binance exchangeInfo HTTP ${response.status}`);
//   }

//   const data = await response.json();

//   return data.symbols?.find(
//     (item: { symbol: string }) =>
//       item.symbol === symbol.toUpperCase(),
//   ) ?? null;
// }
import { MainClient, } from 'binance';
import { BinanceWsOptions } from 'config';
import { getKeySections } from 'utils';
import { BinanceInstruments, unsubscribeFromKlinesBinance } from './api';
import { assetStore } from 'candles_Process';
import { traderBoy } from 'alerts/telegram';


const restClient = new MainClient(
  {
    api_key: BinanceWsOptions.APIKEY,
    api_secret: BinanceWsOptions.APISECRET,
    baseUrl: "https://api.binance.com"
  }
)
export async function checkBinanceDelistingSymbol(
  key: string,
): Promise<boolean> {
  try {
    // const token =  symbol.replace("USDT", "")
    const { symbol, interval } = getKeySections(key)
    const list = await restClient.getDelistSchedule();
    console.log("🚀 ~ checkBinanceDelisting ~ announcements:", list)

    const s = list.find((e) => {
      return e.symbols.find(e => e === symbol)
    })
    if (s) {
      BinanceInstruments[symbol] = undefined
      unsubscribeFromKlinesBinance([symbol], interval)
      assetStore.delete(key)
      traderBoy(`item delisted ${key}`)
    }
    return !!s
  } catch (error) {
    console.error("Binance delisting check failed:", error);

    return null
  }
}



