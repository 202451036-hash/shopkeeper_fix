import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import logger from './logger';

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:5000') + '/api';
const CACHE_KEY = 'service_status_cache';
const CACHE_TTL = 60 * 1000; // 60 seconds

class ServiceStatusService {
  constructor() {
    this.lastFetchTime = 0;
    this.cachedStatus = null;
    this.listeners = [];
  }

  /**
   * Subscribe to service status changes
   */
  subscribe(callback) {
    this.listeners.push(callback);
    return () => {
      this.listeners = this.listeners.filter(l => l !== callback);
    };
  }

  /**
   * Notify all listeners of status change
   */
  notifyListeners(status) {
    this.listeners.forEach(callback => {
      try {
        callback(status);
      } catch (error) {
        logger.error('Error in service status listener:', error);
      }
    });
  }

  /**
   * Get service status from cache if available and not expired
   */
  async getCachedStatus() {
    try {
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (!cached) return null;

      const { status, timestamp } = JSON.parse(cached);
      const now = Date.now();

      // Check if cache is still valid
      if (now - timestamp < CACHE_TTL) {
        logger.info('Using cached service status:', status);
        return status;
      }

      // Cache expired, remove it
      await AsyncStorage.removeItem(CACHE_KEY);
      return null;
    } catch (error) {
      logger.error('Error reading cached status:', error);
      return null;
    }
  }

  /**
   * Save status to cache
   */
  async cacheStatus(status) {
    try {
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({
        status,
        timestamp: Date.now()
      }));
    } catch (error) {
      logger.error('Error caching status:', error);
    }
  }

  /**
   * Fetch service status from backend
   */
  async fetchStatus() {
    try {
      const response = await axios.get(`${API_BASE_URL}/service/status`, {
        timeout: 5000
      });

      const status = response.data.status || 'online';
      const message = response.data.message;
      const lastUpdated = response.data.lastUpdated;
      const updatedBy = response.data.updatedBy;

      // Cache the status
      await this.cacheStatus(status);

      // Store full status info
      this.cachedStatus = {
        status,
        message,
        lastUpdated,
        updatedBy
      };

      logger.info('Fetched service status:', status);
      return this.cachedStatus;
    } catch (error) {
      logger.error('Error fetching service status:', error);
      
      // On network error, try to use cached status
      const cachedStatus = await this.getCachedStatus();
      if (cachedStatus) {
        logger.info('Using cached status due to network error');
        return { status: cachedStatus };
      }

      // If no cache available, default to online
      logger.warn('No cached status available, defaulting to online');
      return { status: 'online' };
    }
  }

  /**
   * Get current service status (uses cache if available)
   */
  async getStatus() {
    // Check if we have a cached status that's still valid
    const cachedStatus = await this.getCachedStatus();
    if (cachedStatus) {
      return { status: cachedStatus };
    }

    // Fetch fresh status from backend
    return this.fetchStatus();
  }

  /**
   * Start polling for service status changes
   */
  startPolling(interval = 60000) {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
    }

    logger.info('Starting service status polling with interval:', interval);

    // Initial fetch
    this.fetchStatus().then(status => {
      this.notifyListeners(status);
    });

    // Poll at regular intervals
    this.pollingInterval = setInterval(async () => {
      const status = await this.fetchStatus();
      this.notifyListeners(status);
    }, interval);
  }

  /**
   * Stop polling for service status changes
   */
  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      logger.info('Stopped service status polling');
    }
  }

  /**
   * Clear cache
   */
  async clearCache() {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
      this.cachedStatus = null;
      logger.info('Cleared service status cache');
    } catch (error) {
      logger.error('Error clearing cache:', error);
    }
  }

  /**
   * Check if service is offline
   */
  async isOffline() {
    const status = await this.getStatus();
    return status.status === 'offline';
  }

  /**
   * Check if service is online
   */
  async isOnline() {
    const status = await this.getStatus();
    return status.status === 'online';
  }
}

export default new ServiceStatusService();
