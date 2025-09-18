


import TelegramBot from 'node-telegram-bot-api';
import { CombinedSignal } from 'tradingbot_kline/types';


const token = '8377823403:AAFHcWUCc2LucL1svMMwBC9fTIAOM4eJcNs';
const bot = new TelegramBot(token, { polling: true });
const chatId = "8417338161"

export function traderBoy() {
  const bollingerAlert = ({ adxChange, atr, symbol, trend, isAtrSuffisant, bollingerSignal, lowerB }:
    {
      symbol: string,
      adxChange: number | string,
      trend: string,
      atr: number,
      isAtrSuffisant: boolean,
      bollingerSignal: CombinedSignal
      lowerB: number | string
    }) => {
    send(`
      bollingerAlert !!!
        symbole: ${symbol}
        adxChange: ${adxChange}
        trend: ${trend}
        atr: ${atr.toFixed(2)}
        isAtrSuffisant: ${isAtrSuffisant.valueOf()}
        rsi: ${bollingerSignal.rsi.toFixed(2)}
        wideEnough: ${bollingerSignal.wideEnough.valueOf()}
        signal: ${bollingerSignal.finalSignal}
        lowerB:${lowerB}
        `)
  }
  const spikeDetected = ({ adx, trend, atr, bbw, symbol, largeWick, priceChange, buyRatio, buyersNum, imb, sellersNum, finalDecision }:
    {
      symbol: string,
      adx: number,
      trend: "long" | "short"
      largeWick: boolean,
      atr: number,
      priceChange: number,
      buyRatio: string | number,
      buyersNum: string | number,
      sellersNum: string | number,
      imb: string | number,
      finalDecision: "genuine" | "fake"
      bbw: number | string
    }) => {
    send(`
      spike detected !!!
        symbole: ${symbol}
        adx: ${adx.toFixed(3)}
        trend: ${trend}
        largeWick: ${largeWick}
        atr: ${atr.toFixed(3)}
        bbw:${bbw}
        priceChange: ${priceChange.toFixed(2)}
        buyRatio: ${buyRatio}
        buyersNum: ${buyersNum}
        sellersNum: ${sellersNum}
        imb: ${imb}
        finalDecision:${finalDecision}
        `)
  }
  // link: bybit://spot/trade/${symbol}
  const reportIssue = (text: string, subject = "something went wrong") => {
    send(`
      subject: ${subject}
      ${text}
      `)
  }
  const imbalance = (symbol: string, imb: number | string, bidQ: number | string, askQ: string | number) => {
    send(`
      subject: imbalance detected
      symbol: ${symbol}
      bidQ: ${bidQ}
      askQ: ${askQ}
      imb: ${imb}
      `)
  }


  const send = async (text: string) => {
    try {

      const { message_id } = await bot.sendMessage(chatId, text)
      console.log('message_id', message_id)
    } catch (error) {
      console.log("🚀 ~ traderBoy ~ error:", error)
      return null
    }
  }
  return { spikeDetected, imbalance, bollingerAlert, send }
}

// Send a message to a specific chat