/**
 * Logger configuration for the Kline breakout bot
 */

// import winston from 'winston';
// import path from 'path';
// import { format } from 'winston';
// import 'winston-daily-rotate-file';

// // Create logs directory if it doesn't exist
// const logDir = path.join(process.cwd(), 'logs');

// // Define log format
// const logFormat = format.combine(
//   format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
//   format.errors({ stack: true }),
//   format.json(),
//   format.printf(({ timestamp, level, message, ...meta }) => {
//     return `${timestamp} [${level.toUpperCase()}] ${message} ${Object.keys(meta).length ? JSON.stringify(meta, null, 2) : ''
//       }`;
//   })
// );

// Create the logger
// const logger = winston.createLogger({
//   level: process.env.LOG_LEVEL || 'info',
//   format: logFormat,
//   defaultMeta: { service: 'kline-breakout-bot' },
//   transports: [
//     // Write all logs with level 'error' and below to error.log
//     new winston.transports.DailyRotateFile({
//       filename: path.join(logDir, 'error-%DATE%.log'),
//       datePattern: 'YYYY-MM-DD',
//       level: 'error',
//       maxFiles: '7d',
//     }),
//     // Write all logs with level 'info' and below to combined.log
//     new winston.transports.DailyRotateFile({
//       filename: path.join(logDir, 'warn-%DATE%.log'),
//       datePattern: 'YYYY-MM-DD',
//       level: 'warn',
//       maxFiles: '7d',
//     }),
//     new winston.transports.DailyRotateFile({
//       filename: path.join(logDir, 'info-%DATE%.log'),
//       datePattern: 'YYYY-MM-DD',
//       level: 'info',
//       maxFiles: '7d',
//     }),
//   ],
// });

// If we're not in production, log to the console as well
// const logger = winston.createLogger({
//   transports: [
//     new winston.transports.Console({
//       silent: process.env.NODE_ENV === 'production'
//     })
//   ]
// });


// Create a stream for Morgan (if needed for HTTP logging)
// logger.stream = {

//   write: (message: string) => {
//     logger.info(message.trim());
//   },
// };

// export default logger;s