/**
 * Logger service for consistent logging across the app
 * Provides methods for different log levels: debug, info, log, warn, error
 */

const isDevelopment = process.env.NODE_ENV !== 'production';

const logger = {
  /**
   * Debug level logging - only in development
   */
  debug: (...args) => {
    if (isDevelopment) {
      console.debug('[DEBUG]', ...args);
    }
  },

  /**
   * Info level logging
   */
  info: (...args) => {
    console.log('[INFO]', ...args);
  },

  /**
   * General logging
   */
  log: (...args) => {
    console.log('[LOG]', ...args);
  },

  /**
   * Warning level logging
   */
  warn: (...args) => {
    console.warn('[WARN]', ...args);
  },

  /**
   * Error level logging
   */
  error: (...args) => {
    console.error('[ERROR]', ...args);
  },
};

export default logger;
