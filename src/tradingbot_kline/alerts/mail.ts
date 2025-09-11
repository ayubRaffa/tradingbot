/* eslint-disable import/no-extraneous-dependencies */
/* eslint-disable import/no-unresolved */
import { createTransport } from 'nodemailer';
import { readFileSync } from 'fs'
import { google } from 'googleapis';
import { OAuth2Client as OAuth2ClientType } from 'google-auth-library';
import logger from 'tradingbot_kline/logger';
import { TRADING_CONFIG } from 'tradingbot_kline/config';
// import { log } from '../middleWare/Loggers.js';



const { OAUTH2_CLIENT_SECRET, NODE_ENV } = process.env
// console.log('🚀 ~ OAUTH2_CLIENT_SECRET:', OAUTH2_CLIENT_SECRET)





const RedirectUri = 'https://developers.google.com/oauthplayground'
const RefreshToken = '1//04_ayv9-avf7qCgYIARAAGAQSNwF-L9Ireakn_OS76HoiNQ9MSZUR7lix6BROUIsXxa3CUcibFF2mteRXT65GDc1aeTuUxSo4zxA'
const OAuth2ClientId = '997676261589-35f72k18a05qkgie0qg6gpq1sot92t1m.apps.googleusercontent.com'


let Oauth2Client: OAuth2ClientType | undefined
function Credentials() {
  if (Oauth2Client) return Oauth2Client
  Oauth2Client = new google.auth.OAuth2(OAuth2ClientId, OAUTH2_CLIENT_SECRET, RedirectUri)
  Oauth2Client.setCredentials({ refresh_token: RefreshToken })
  return Oauth2Client
}

export default async function nodeMailer() {
  try {
    // if (NODE_ENV !== 'production') return null
    const accessToken = await Credentials()?.getAccessToken()
    const transporter = createTransport({
      // @ts-ignore
      service: 'gmail',
      // host: 'smtp.gmail.com', // 'smtp.ethereal.email',
      auth: {
        type: 'oauth2',
        user: "raffa4991@gmail.com",
        clientId: OAuth2ClientId,
        clientSecret: OAUTH2_CLIENT_SECRET,
        refreshToken: RefreshToken,
        accessToken,
      },
      // port: 587,
      tls: { rejectUnauthorized: false },
      // secure: false, // true for 465, false for other ports
      // auth: {
      //   user: 'raffa4991games@gmail.com', // 'herminia.reinger@ethereal.email ', // generated ethereal user
      //   pass: '1234AZERqsdfwxcv', // generated ethereal password
      // },
    });

    const sendBreakOutAlert = async (symbol: string, subject = "break out detected") => {
      const info = await transporter.sendMail({
        from: `me`, // sender address
        to: "ayubraffiai@gmail.com", // list of receivers
        // subject: t('sendEmail.accountVerification', 'account verification') || 'account verification', // Subject line
        subject: `${symbol} - ${subject}`, // Subject line
        text: `
        link: https://www.bybit.com/trade/${symbol}
        interval: ${TRADING_CONFIG.KLINE_INTERVAL}
        `,

      });
      // if (info.rejected.length > 0) throw createHttpError(500, t('sendEmail.sendEmailError', 'something went wrong when sending email') || '')
      return info
    }

    const sendReport = async (subject: string, text: string) => {
      const info = await transporter.sendMail({
        from: `me`, // sender address
        to: "ayubraffiai@gmail.com", // list of receivers
        // subject: t('sendEmail.accountVerification', 'account verification') || 'account verification', // Subject line
        subject, // Subject line
        text,

      });
      return info
    }


    return { sendBreakOutAlert, sendReport }
  } catch (error) {
    // console.log('error', error)
    logger.error('NodeMailer error', { error })
  }
}
