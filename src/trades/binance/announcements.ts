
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