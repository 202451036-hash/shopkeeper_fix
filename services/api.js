import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const API_BASE_URL = Constants.expoConfig?.extra?.BACKEND_URL || 'https://nexbackend.onrender.com';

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
      ...options,
    };

    if (config.body && typeof config.body === 'object' && !(config.body instanceof FormData)) {
      config.body = JSON.stringify(config.body);
    }

    try {
      const response = await fetch(url, config);

      
      // Check if response is JSON
      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        const textResponse = await response.text();
        throw new Error('Server returned non-JSON response. Check server logs.');
      }
      
      const data = await response.json();

      
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          await this.setToken(null);
          throw new Error('Session expired. Please login again.');
        }
        throw new Error(data.message || `Request failed with status ${response.status}`);
      }
      
      return data;
    } catch (error) {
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
    return this.request('/shopkeeper/earnings/payment', {
      method: 'POST',
      body: { amount, payment_method: paymentMethod, transaction_id: transactionId },
    });
  }

  async getEarningsStatus() {
    return this.request('/shopkeeper/earnings/status');
  }

  // Stats
  async getStats() {
    return this.request('/shopkeeper/stats');
  }

  // Push notification
  async savePushToken(token) {
    return this.request('/shopkeeper/push-token', {
      method: 'POST',
      body: { token },
    });
  }

  // Shop scale management
  async updateShopScale(shopkeeperId, scale) {
    return this.request(`/shopkeeper/update-scale/${shopkeeperId}`, {
      method: 'PUT',
      body: { shop_scale: scale }
    });
  }

  // Billing and subscription
  async getSubscriptionStatus() {
    return this.request('/shopkeeper/subscription-status');
  }

  async submitPayment(amount, paymentMethod, transactionId, notes) {
    return this.request('/shopkeeper/submit-payment', {
      method: 'POST',
      body: { amount, payment_method: paymentMethod, transaction_id: transactionId, notes }
    });
  }

  async getPaymentHistory() {
    return this.request('/shopkeeper/payment-history');
  }
}

export default new ShopkeeperApiService();