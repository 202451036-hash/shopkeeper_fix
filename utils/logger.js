/**
 * Production-safe logger utility
 * Automatically disables console logs in production builds
 * VERBOSE MODE ENABLED FOR DEBUGGING
 */

const isDevelopment = __DEV__;
const VERBOSE_DEBUG = true; // Enable verbose debugging

export const logger = {
  /**
   * Log general information (disabled in production)
   */
  log: (...args) => {
    if (isDevelopment || VERBOSE_DEBUG) {
      const timestamp = new Date().toISOString();
      console.log(`[${timestamp}] [LOG]`, ...args);
    }
  },

  /**
   * Log errors (always enabled, but sanitized in production)
   */
  error: (...args) => {
    const timestamp = new Date().toISOString();
    if (isDevelopment || VERBOSE_DEBUG) {
      console.error(`[${timestamp}] [ERROR]`, ...args);
    } else {
      // In production, log to error tracking service (e.g., Sentry)
      // Sentry.captureException(args[0]);
      console.error('An error occurred'); // Generic message
    }
  },

  /**
   * Log warnings (disabled in production)
   */
  warn: (...args) => {
    if (isDevelopment || VERBOSE_DEBUG) {
      const timestamp = new Date().toISOString();
      console.warn(`[${timestamp}] [WARN]`, ...args);
    }
  },

  /**
   * Log debug information (disabled in production)
   */
  debug: (...args) => {
    if (isDevelopment || VERBOSE_DEBUG) {
      const timestamp = new Date().toISOString();
      console.debug(`[${timestamp}] [DEBUG]`, ...args);
    }
  },

  /**
   * Log info (disabled in production)
   */
  info: (...args) => {
    if (isDevelopment || VERBOSE_DEBUG) {
      const timestamp = new Date().toISOString();
      console.info(`[${timestamp}] [INFO]`, ...args);
    }
  },
};

export default logger;
