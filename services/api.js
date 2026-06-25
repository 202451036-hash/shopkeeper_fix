import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import logger from '../utils/logger';

// Environment-based API URL configuration
// Requirements: 5.1, 5.2, 5.3, 5.4
// Top-level function: getApiBaseUrl
const getApiBaseUrl = () => {
  const extra = Constants.expoConfig?.extra;
  const backendUrl = extra?.BACKEND_URL;

  if (!backendUrl) {
    console.error('BACKEND_URL is not configured in environment variables.');
    throw new Error('BACKEND_URL must be configured in .env file');
  }

  // Verify production URL uses HTTPS in non-dev mode
  if (!__DEV__ && !backendUrl.startsWith('https://')) {
    console.error('Production API URL must use HTTPS.');
    throw new Error('Production BACKEND_URL must use HTTPS');
  }

  return backendUrl;
};

const API_BASE_URL = getApiBaseUrl();

class ShopkeeperApiService {
  constructor() {
    this.baseURL = API_BASE_URL;
    this.token = null;
  }

  async getToken() {
    if (!this.token) {
      this.token = await SecureStore.getItemAsync('shopkeeperToken');
    }
    return this.token;
  }

  async setToken(token) {
    this.token = token;
    if (token) {
      await SecureStore.setItemAsync('shopkeeperToken', token);
    } else {
      await SecureStore.deleteItemAsync('shopkeeperToken');
    }
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}/api${endpoint}`;
    const token = await this.getToken();

    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      timeout: 30000, // 30 second timeout
      ...options,
    };

    if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
      config.body = JSON.stringify(config.body);
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), config.timeout);

      const response = await fetch(url, {
        ...config,
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      // Check if response is JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Server returned invalid response format');
      }

      const data = await response.json();

      if (!response.ok) {
        logger.debug(`API Error ${response.status} on ${url}`);
        // Handle specific error codes
        if (response.status === 401 || response.status === 403) {
          await this.setToken(null);
          throw new Error('Session expired. Please login again.');
        } else if (response.status === 429) {
          throw new Error('Too many requests. Please try again later.');
        } else if (response.status >= 500) {
          // Prefer detailed error from backend (data.error) over generic message
          const errorMsg = data.error || data.message || 'Unknown server error';
          throw new Error(errorMsg);
        }

        throw new Error(data.error || data.message || `Request failed with status ${response.status}`);
      }

      return data;
    } catch (error) {
      // Provide user-friendly error messages
      if (error.name === 'AbortError') {
        throw new Error('Request timeout. Please check your connection.');
      } else if (error.message.includes('Network request failed')) {
        throw new Error('Network error. Please check your internet connection.');
      }

      throw error;
    }
  }

  // Auth methods
  async login(email, password) {
    const response = await this.request('/shopkeeper/signin', {
      method: 'POST',
      body: { email, password },
    });

    if (response.success && response.token) {
      await this.setToken(response.token);
    }

    return response;
  }

  async register(formData) {
    return this.request('/shopkeeper/signup', {
      method: 'POST',
      headers: {},
      body: formData,
    });
  }

  async logout() {
    await this.setToken(null);
  }

  // Profile methods
  async getProfile(shopkeeperId) {
    return this.request(`/shopkeeper/profile/${shopkeeperId}`);
  }

  async updateProfile(shopkeeperId, formData) {
    return this.request(`/shopkeeper/profile/${shopkeeperId}`, {
      method: 'PUT',
      headers: {},
      body: formData,
    });
  }

  // Shop Online/Offline Status
  async getShopStatus() {
    return this.request('/shopkeeper/shop-status');
  }

  async updateShopStatus(isOnline) {
    return this.request('/shopkeeper/shop-status', {
      method: 'PATCH',
      body: { is_online: isOnline },
    });
  }

  // Dashboard Summary - Get complete dashboard data
  async getDashboardSummary() {
    return this.request('/shopkeeper/dashboard/summary');
  }

  // Home Delivery Status Toggle
  async updateHomeDelivery(homeDeliveryActive) {
    return this.request('/shopkeeper/dashboard/home-delivery-status', {
      method: 'PATCH',
      body: { homeDeliveryActive },
    });
  }

  // Online Status Toggle (alternative endpoint)
  async updateOnlineStatus(isOnline) {
    return this.request('/shopkeeper/dashboard/online-status', {
      method: 'PATCH',
      body: { isOnline },
    });
  }

  async updateExpoPushToken(expoPushToken) {
    const shopkeeperId = await AsyncStorage.getItem('userId');
    if (!shopkeeperId) {
      logger.error('User ID not found in AsyncStorage');
      throw new Error('User ID not found');
    }
    
    logger.log(`Updating push token for shopkeeper ${shopkeeperId}`);
    logger.debug(`Token: ${expoPushToken.substring(0, 20)}...`);
    
    try {
      const result = await this.request(`/shopkeeper/profile/${shopkeeperId}`, {
        method: 'PUT',
        body: { expo_push_token: expoPushToken },
      });
      logger.log('Push token update result:', result);
      return result;
    } catch (error) {
      logger.error('Failed to update push token via profile endpoint:', error);
      throw error;
    }
  }

  // Order methods
  async getOrders(status = null) {
    const query = status ? `?status=${status}` : '';
    return this.request(`/shopkeeper/orders${query}`);
  }

  async updateOrderStatus(orderId, status) {
    return this.request(`/shopkeeper/orders/${orderId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  }

  // Product methods
  async getProducts() {
    return this.request('/shopkeeper/products');
  }

  async addProduct(formData) {
    return this.request('/shopkeeper/products', {
      method: 'POST',
      headers: {},
      body: formData,
    });
  }

  async updateProduct(productId, formData) {
    return this.request(`/shopkeeper/products/${productId}`, {
      method: 'PUT',
      headers: {},
      body: formData,
    });
  }

  async deleteProduct(productId) {
    return this.request(`/shopkeeper/products/${productId}`, {
      method: 'DELETE',
    });
  }

  async updateStock(productId, stock) {
    return this.request(`/shopkeeper/products/${productId}/stock`, {
      method: 'PATCH',
      body: { stock },
    });
  }

  // Global products
  async getGlobalProducts() {
    return this.request('/shopkeeper/global-products');
  }

  async addFromGlobal(globalProductId, price, stock) {
    return this.request('/shopkeeper/products/from-global', {
      method: 'POST',
      body: { global_product_id: globalProductId, price, stock },
    });
  }

  // Earnings methods
  async getEarnings() {
    return this.request('/shopkeeper/earnings');
  }

  async getEarningsHistory() {
    return this.request('/shopkeeper/earnings/history');
  }

  async submitPaymentRequest(amount, paymentMethod, transactionId) {
    return this.request('/shopkeeper/submit-payment', {
      method: 'POST',
      body: { amount, payment_method: paymentMethod, transaction_id: transactionId },
    });
  }

  async getEarningsStatus() {
    return this.request('/shopkeeper/earnings/status');
  }

  // Subscription Status - Check grace period and suspension
  async getSubscriptionStatus() {
    return this.request('/shopkeeper/subscription-status');
  }

  // Payment Info - Get admin payment credentials
  async getPaymentInfo() {
    return this.request('/shopkeeper/payment-info');
  }

  // Stats
  async getStats() {
    return this.request('/shopkeeper/stats');
  }

  // Analytics
  async getAnalytics(timeframe = 'weekly') {
    return this.request(`/shopkeeper/analytics?timeframe=${timeframe}`);
  }

  // Push notification
  async savePushToken(token) {
    logger.log(`Saving push token via /push-token endpoint`);
    logger.debug(`Token: ${token.substring(0, 20)}...`);
    
    try {
      const result = await this.request('/shopkeeper/push-token', {
        method: 'POST',
        body: { token },
      });
      logger.log('Push token save result:', result);
      return result;
    } catch (error) {
      logger.error('Failed to save push token:', error);
      throw error;
    }
  }

  // Shop scale management
  async updateShopScale(shopkeeperId, scale) {
    return this.request(`/shopkeeper/update-scale/${shopkeeperId}`, {
      method: 'PUT',
      body: { shop_scale: scale }
    });
  }

  // Location management
  async updateLocation(shopkeeperId, locationData) {
    return this.request(`/shopkeeper/profile/${shopkeeperId}`, {
      method: 'PUT',
      body: {
        latitude: locationData.latitude,
        longitude: locationData.longitude,
        address: locationData.address
      }
    });
  }

  async verifyLocation(locationData) {
    return this.request('/shopkeeper/verify-location', {
      method: 'POST',
      body: locationData
    });
  }

  // Timer management
  async startOrderTimer(orderId, timerDuration = 420) {
    return this.request(`/shopkeeper/orders/${orderId}/start-timer`, {
      method: 'POST',
      body: { timer_duration: timerDuration }
    });
  }

  async stopOrderTimer(orderId, pickupCode) {
    return this.request(`/shopkeeper/orders/${orderId}/stop-timer`, {
      method: 'POST',
      body: { pickup_code: pickupCode }
    });
  }

  async getOrderTimer(orderId) {
    return this.request(`/shopkeeper/orders/${orderId}/timer`);
  }

  async cleanupExpiredTimers() {
    return this.request('/shopkeeper/cleanup-expired-timers', {
      method: 'POST'
    });
  }
}

export default new ShopkeeperApiService();