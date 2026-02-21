import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import logger from '../utils/logger';

const getApiBaseUrl = () => {
  const extra = Constants.expoConfig?.extra;
  const backendUrl = extra?.BACKEND_URL;

  if (!backendUrl) {
    console.error('BACKEND_URL is not configured in environment variables.');
    throw new Error('BACKEND_URL must be configured in .env file');
  }

  return backendUrl;
};

const API_BASE_URL = getApiBaseUrl();

class InventoryApiService {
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

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}/api/inventory${endpoint}`;
    const token = await this.getToken();

    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
      timeout: 30000,
      ...options,
    };

    if (config.body && typeof config.body === 'object') {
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

      const contentType = response.headers.get('content-type');
      if (!contentType || !contentType.includes('application/json')) {
        throw new Error('Server returned invalid response format');
      }

      const data = await response.json();

      if (!response.ok) {
        logger.debug(`Inventory API Error ${response.status} on ${url}`);
        throw new Error(data.message || `Request failed with status ${response.status}`);
      }

      return data;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Request timeout. Please check your connection.');
      } else if (error.message.includes('Network request failed')) {
        throw new Error('Network error. Please check your internet connection.');
      }
      throw error;
    }
  }

  // Lookup product by barcode
  async lookupBarcode(barcode) {
    return this.request(`/barcode/${barcode}`);
  }

  // Restock product
  async restockProduct(barcode, quantity, shopId) {
    return this.request('/restock', {
      method: 'POST',
      body: { barcode, quantity, shop_id: shopId }
    });
  }

  // Update product price
  async updatePrice(productId, newPrice, shopId) {
    return this.request('/price-update', {
      method: 'POST',
      body: { product_id: productId, new_price: newPrice, shop_id: shopId }
    });
  }

  // Get inventory history for a product
  async getInventoryHistory(productId) {
    return this.request(`/history/${productId}`);
  }

  // Get price history for a product
  async getPriceHistory(productId) {
    return this.request(`/price-history/${productId}`);
  }

  // Get low stock products
  async getLowStockProducts(shopId, threshold = 10) {
    return this.request(`/low-stock/${shopId}?threshold=${threshold}`);
  }
}

export default new InventoryApiService();
