


import TelegramBot from 'node-telegram-bot-api';


const token = '8377823403:AAFHcWUCc2LucL1svMMwBC9fTIAOM4eJcNs';
const bot = new TelegramBot(token, { polling: true });
const chatId = "8417338161"

export function traderBoy() {
  const spikeDetected = ({ adx, atr, symbol, trend, priceChange, buyRatio, buyersNum, imb, sellersNum }:
    {
      symbol: string,
      adx: string | number,
      trend: string,
      atr: string | number,
      priceChange: string | number,
      buyRatio: string | number,
      buyersNum: string | number,
      sellersNum: string | number,
      imb: string | number
    }) => {
    send(`
      spike detected !!!
        symbole: ${symbol}
        adx: ${adx}
        trend: ${trend}
        atr: ${atr}
        priceChange: ${priceChange}
        buyRatio: ${buyRatio}
        buyersNum: ${buyersNum}
        sellersNum: ${sellersNum}
        imb: ${imb}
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
  return { spikeDetected, imbalance }
}

// Send a message to a specific chat