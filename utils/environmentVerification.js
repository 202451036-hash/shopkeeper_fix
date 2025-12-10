import Constants from 'expo-constants';
import logger from './logger';

/**
 * Environment Configuration Verification Utility
 * 
 * This utility verifies that all environment variables are properly configured
 * and provides safe fallback values for production deployment.
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */

class EnvironmentVerification {
  constructor() {
    this.config = Constants.expoConfig?.extra || {};
    this.errors = [];
    this.warnings = [];
  }

  /**
   * Verify EXPO_PUBLIC_BACKEND_URL is set correctly
   * Requirements: 5.1, 5.2, 5.3
   */
  verifyBackendUrl() {
    const backendUrl = this.config.BACKEND_URL;
    
    if (!backendUrl) {
      this.errors.push('BACKEND_URL is not configured');
      return false;
    }

    // Check if URL is valid
    try {
      const url = new URL(backendUrl);
      
      // In production, ensure HTTPS is used
      if (!__DEV__ && url.protocol !== 'https:') {
        this.errors.push(`Production BACKEND_URL must use HTTPS. Current: ${url.protocol}`);
        return false;
      }

      // Verify it's not a placeholder
      if (backendUrl.includes('localhost') && !__DEV__) {
        this.errors.push('Production BACKEND_URL cannot be localhost');
        return false;
      }

      logger.log(`✓ BACKEND_URL verified: ${backendUrl}`);
      return true;
    } catch (error) {
      this.errors.push(`Invalid BACKEND_URL format: ${backendUrl}`);
      return false;
    }
  }

  /**
   * Verify development backend URL
   * Requirements: 5.2
   */
  verifyDevBackendUrl() {
    const devBackendUrl = this.config.DEV_BACKEND_URL;
    
    if (!devBackendUrl) {
      this.warnings.push('DEV_BACKEND_URL is not configured (optional for production)');
      return true; // Not critical for production
    }

    try {
      new URL(devBackendUrl);
      logger.log(`✓ DEV_BACKEND_URL verified: ${devBackendUrl}`);
      return true;
    } catch (error) {
      this.warnings.push(`Invalid DEV_BACKEND_URL format: ${devBackendUrl}`);
      return true; // Not critical for production
    }
  }

  /**
   * Verify NODE_ENV configuration
   * Requirements: 5.1
   */
  verifyNodeEnv() {
    const nodeEnv = this.config.NODE_ENV;
    
    if (!nodeEnv) {
      this.warnings.push('NODE_ENV is not set, defaulting to "production"');
      return true; // Has safe fallback
    }

    const validEnvs = ['development', 'production', 'test'];
    if (!validEnvs.includes(nodeEnv)) {
      this.warnings.push(`NODE_ENV has unexpected value: ${nodeEnv}. Expected: ${validEnvs.join(', ')}`);
    }

    logger.log(`✓ NODE_ENV verified: ${nodeEnv}`);
    return true;
  }

  /**
   * Verify fallback values are safe
   * Requirements: 5.4
   */
  verifyFallbackValues() {
    const fallbacks = {
      BACKEND_URL: 'https://nexbackend.onrender.com',
      DEV_BACKEND_URL: 'http://localhost:5000',
      NODE_ENV: 'production',
      API_TIMEOUT: 30000,
      MAX_RETRY_ATTEMPTS: 3
    };

    let allSafe = true;

    // Verify production fallback is HTTPS
    if (!fallbacks.BACKEND_URL.startsWith('https://')) {
      this.errors.push('Production fallback BACKEND_URL must use HTTPS');
      allSafe = false;
    }

    // Verify production fallback is not localhost
    if (fallbacks.BACKEND_URL.includes('localhost')) {
      this.errors.push('Production fallback BACKEND_URL cannot be localhost');
      allSafe = false;
    }

    // Verify timeout is reasonable (between 10s and 60s)
    if (fallbacks.API_TIMEOUT < 10000 || fallbacks.API_TIMEOUT > 60000) {
      this.warnings.push(`API_TIMEOUT fallback (${fallbacks.API_TIMEOUT}ms) is outside recommended range (10000-60000ms)`);
    }

    // Verify retry attempts is reasonable (1-5)
    if (fallbacks.MAX_RETRY_ATTEMPTS < 1 || fallbacks.MAX_RETRY_ATTEMPTS > 5) {
      this.warnings.push(`MAX_RETRY_ATTEMPTS fallback (${fallbacks.MAX_RETRY_ATTEMPTS}) is outside recommended range (1-5)`);
    }

    if (allSafe) {
      logger.log('✓ All fallback values are safe');
    }

    return allSafe;
  }

  /**
   * Verify API configuration values
   */
  verifyApiConfig() {
    const apiTimeout = this.config.API_TIMEOUT;
    const maxRetries = this.config.MAX_RETRY_ATTEMPTS;

    if (apiTimeout && (apiTimeout < 10000 || apiTimeout > 60000)) {
      this.warnings.push(`API_TIMEOUT (${apiTimeout}ms) is outside recommended range (10000-60000ms)`);
    }

    if (maxRetries && (maxRetries < 1 || maxRetries > 5)) {
      this.warnings.push(`MAX_RETRY_ATTEMPTS (${maxRetries}) is outside recommended range (1-5)`);
    }

    logger.log(`✓ API configuration verified (timeout: ${apiTimeout}ms, retries: ${maxRetries})`);
    return true;
  }

  /**
   * Run all verification checks
   * Returns: { success: boolean, errors: string[], warnings: string[] }
   */
  verifyAll() {
    logger.log('=== Environment Configuration Verification ===');
    logger.log(`Environment: ${__DEV__ ? 'Development' : 'Production'}`);
    
    this.errors = [];
    this.warnings = [];

    // Run all checks
    this.verifyBackendUrl();
    this.verifyDevBackendUrl();
    this.verifyNodeEnv();
    this.verifyFallbackValues();
    this.verifyApiConfig();

    // Log results
    if (this.errors.length > 0) {
      logger.error('❌ Environment verification failed:');
      this.errors.forEach(error => logger.error(`  - ${error}`));
    }

    if (this.warnings.length > 0) {
      logger.warn('⚠️  Environment verification warnings:');
      this.warnings.forEach(warning => logger.warn(`  - ${warning}`));
    }

    if (this.errors.length === 0 && this.warnings.length === 0) {
      logger.log('✅ All environment checks passed');
    }

    logger.log('=== Verification Complete ===');

    return {
      success: this.errors.length === 0,
      errors: this.errors,
      warnings: this.warnings,
      config: {
        backendUrl: this.config.BACKEND_URL,
        devBackendUrl: this.config.DEV_BACKEND_URL,
        nodeEnv: this.config.NODE_ENV,
        apiTimeout: this.config.API_TIMEOUT,
        maxRetries: this.config.MAX_RETRY_ATTEMPTS,
        isDevelopment: __DEV__
      }
    };
  }

  /**
   * Get current environment configuration
   */
  getConfig() {
    return {
      backendUrl: this.config.BACKEND_URL || 'https://nexbackend.onrender.com',
      devBackendUrl: this.config.DEV_BACKEND_URL || 'http://localhost:5000',
      nodeEnv: this.config.NODE_ENV || 'production',
      apiTimeout: this.config.API_TIMEOUT || 30000,
      maxRetries: this.config.MAX_RETRY_ATTEMPTS || 3,
      isDevelopment: __DEV__
    };
  }
}

// Export singleton instance
const environmentVerification = new EnvironmentVerification();

export default environmentVerification;

// Export for testing
export { EnvironmentVerification };

