import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { io } from 'socket.io-client';

// Fallback chain: expo config -> env variable -> hardcoded URL
const SOCKET_URL = Constants.expoConfig?.extra?.BACKEND_URL 
  || process.env.EXPO_PUBLIC_BACKEND_URL 
  || 'https://nexbackend.onrender.com';

class ShopkeeperSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.shopkeeperId = null;
    this.listeners = new Map();
  }

  async connect() {
    if (this.socket?.connected) return;

    console.log('Socket connecting to:', SOCKET_URL);
    
    if (!SOCKET_URL) {
      console.error('SOCKET_URL is undefined - check app.config.js or .env');
      return;
    }

    try {
      // Get shopkeeper ID from storage
      const shopkeeperToken = await SecureStore.getItemAsync('shopkeeperToken');
      if (!shopkeeperToken) {
        console.log('Socket: No shopkeeper token found');
        return;
      }

      // Decode token to get shopkeeper ID
      const payload = JSON.parse(atob(shopkeeperToken.split('.')[1]));
      this.shopkeeperId = payload.id;
      console.log('Socket: Connecting as shopkeeper', this.shopkeeperId);

      this.socket = io(SOCKET_URL, {
        transports: ['polling', 'websocket'], // polling first - more reliable on Render
        timeout: 20000,
        forceNew: true,
        upgrade: true,
      });

      this.socket.on('connect', () => {
        console.log('Socket connected:', this.socket.id);
        this.isConnected = true;
        
        // Join shopkeeper room
        if (this.shopkeeperId) {
          this.socket.emit('joinShop', this.shopkeeperId);
        }
      });

      this.socket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
        this.isConnected = false;
      });

      this.socket.on('connect_error', (error) => {
        console.error('Socket connect_error:', error.message);
        this.isConnected = false;
      });

      // Listen for new orders
      this.socket.on('newOrder', (orderData) => {
        this.emit('newOrderReceived', orderData);
      });

      // Listen for order status updates
      this.socket.on('orderStatusUpdate', (updateData) => {
        this.emit('orderStatusUpdated', updateData);
      });

    } catch (error) {
      // Shopkeeper socket connection error
    }
  }

  disconnect() {
    if (this.socket) {
      if (this.shopkeeperId) {
        this.socket.emit('leaveRoom', `shop_${this.shopkeeperId}`);
      }
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.shopkeeperId = null;
    }
  }

  // Event listener management
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          // Socket event callback error
        }
      });
    }
  }

  // Send message to socket
  send(event, data) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    }
  }

  // Shopkeeper specific methods
  updateOrderStatus(orderId, status) {
    this.send('updateOrderStatus', { orderId, status, shopkeeperId: this.shopkeeperId });
  }

  notifyCustomer(customerId, message) {
    this.send('notifyCustomer', { customerId, message, shopkeeperId: this.shopkeeperId });
  }

  getConnectionStatus() {
    return {
      connected: this.isConnected,
      socketId: this.socket?.id,
      shopkeeperId: this.shopkeeperId,
    };
  }
}

export default new ShopkeeperSocketService();