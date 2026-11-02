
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
let storedTaggedS: {
  tag: string;
  leader: string[];
  symbols: string[];
}[];
export async function getBinanceTaggedTokens(symbol?: string) {
  if (storedTaggedS) return storedTaggedS
  try {
    // Binance's internal asset query endpoint used by the frontend markets page
    const url = 'https://www.binance.com/bapi/asset/v2/public/asset-service/product/get-products'; // Alternatively, asset catalog endpoints

    // A cleaner approach is querying the public asset index / asset detail route if available,
    // or fetching the general asset list:
    const response = await fetch(url);
    const data = await response.json()
    // if (!response.data || !response.data.success) {
    //   throw new Error('Failed to fetch asset data from Binance web API.');
    // }
    // console.log("🚀 ~ getBinanceTaggedTokens ~ Object.keys(data):", Object.keys(data))
    let assets = data.data.filter((e) => e.q === "USDT");
    if (symbol) assets = assets.filter((e) => e.s === symbol)
    const tags = [...new Set(assets.map((e) => e.tags).flat())]
    const a = tags
      .map((e) => {
        return {
          tag: e,
          leader: tagsLeaders.find((ee) => ee.tag === e)?.leaders ?? ["BTCUSDT"],
          symbols: assets.filter((ee) => ee.tags.includes(e)).map((e) => e.s),
        }
      })

    storedTaggedS = a as typeof storedTaggedS
    return a
    // const taggedCoins: { symbol: string, tags: string[] }[] = [];

    // assets.forEach(asset => {
    //   // Check for tag fields (Binance often maps these as riskTags, seedTag, monitoringTag, or tags array)
    //   const tags = asset.tags || [];

    //   if (tags.includes("Seed") || tags.includes('Monitoring') || tags.includes('stablecoin')) {
    //     taggedCoins.push({ symbol: asset.s, tags: asset.tags });
    //   }
    // });

    // return taggedCoins
  } catch (error) {
    console.error('Error fetching tagged tokens:', error.message);
    process.exit()
  }
}

const tagsLeaders = [
  {
    tag: "RWA",
    leaders: ["MKRUSDT", "ONDOUSDT"]
  },
  {
    tag: "Meme",
    leaders: ["DOGEUSDT"]
  },
  {
    tag: "AI",
    leaders: ["TAOUSDT", "RENDERUSDT"]
  },
  {
    tag: "defi",
    leaders: ["AAVEUSDT"]
  },
  {
    tag: "Layer1_Layer2",
    leaders: ["ETHUSDT"]
  },
  {
    tag: "Solana",
    leaders: ["SOLUSDT"]
  },
  {
    tag: "Gaming",
    leaders: ["IMXUSDT", "GALAUSDT"]
  },
  {
    tag: "NFT",
    leaders: ["BLURUSDT", "APEUSDT"]
  },
  {
    tag: "Infrastructure",
    leaders: ["LINKUSDT"]
  },
  {
    tag: "Payments",
    leaders: ["XRPUSDT", "LTCUSDT"]
  },
  {
    tag: "storage-zone",
    leaders: ["FILUSDT"]
  },

]