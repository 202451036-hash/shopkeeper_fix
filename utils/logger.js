/**
 * Production-safe logger utility
 * Automatically disables console logs in production builds
 */

const isDevelopment = __DEV__;

export const logger = {
  /**
   * Log general information (disabled in production)
   */
  log: (...args) => {
    if (isDevelopment) {
      console.log(...args);
    }
  },

  /**
   * Log errors (always enabled, but sanitized in production)
   */
  error: (...args) => {
    if (isDevelopment) {
      console.error(...args);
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
    if (isDevelopment) {
      console.warn(...args);
    }
  },

  /**
   * Log debug information (disabled in production)
   */
  debug: (...args) => {
    if (isDevelopment) {
      console.debug(...args);
    }
  },

  /**
   * Log info (disabled in production)
   */
  info: (...args) => {
    if (isDevelopment) {
      console.info(...args);
    }
  },
};

export default logger;
