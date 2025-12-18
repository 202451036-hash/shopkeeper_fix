import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { io } from 'socket.io-client';

// Fallback chain: expo config -> env variable -> hardcoded URL
const SOCKET_URL = Constants.expoConfig?.extra?.BACKEND_URL 
  || process.env.EXPO_PUBLIC_BACKEND_URL 
  || 'https://nexbackend.onrender.com';

// Reconnection configuration
const RECONNECTION_CONFIG = {
  initialDelay: 2000,
  maxDelay: 60000,
  maxAttempts: 5,
  backoffMultiplier: 2,
};

class ShopkeeperSocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
    this.shopkeeperId = null;
    this.listeners = new Map();
    this.reconnectionAttempts = 0;
    this.reconnectionTimer = null;
    this.isReconnecting = false;
  }

  getReconnectionDelay() {
    return Math.min(
      RECONNECTION_CONFIG.initialDelay * Math.pow(RECONNECTION_CONFIG.backoffMultiplier, this.reconnectionAttempts),
      RECONNECTION_CONFIG.maxDelay
    );
  }

  scheduleReconnection() {
    if (this.isReconnecting || this.reconnectionAttempts >= RECONNECTION_CONFIG.maxAttempts) {
      return;
    }

    this.isReconnecting = true;
    const delay = this.getReconnectionDelay();

    this.reconnectionTimer = setTimeout(() => {
      this.reconnectionAttempts++;
      this.isReconnecting = false;
      this.connect();
    }, delay);
  }

  clearReconnectionTimer() {
    if (this.reconnectionTimer) {
      clearTimeout(this.reconnectionTimer);
      this.reconnectionTimer = null;
      this.isReconnecting = false;
    }
  }

  resetReconnection() {
    this.reconnectionAttempts = 0;
    this.isReconnecting = false;
    this.clearReconnectionTimer();
  }

  async connect() {
    if (this.socket?.connected) return;

    if (!SOCKET_URL) {
      console.warn('Socket: SOCKET_URL is undefined');
      return;
    }

    try {
      // Get shopkeeper ID from storage
      const shopkeeperToken = await SecureStore.getItemAsync('shopkeeperToken');
      if (!shopkeeperToken) {
        return; // Silent - user not logged in
      }

      // Decode token to get shopkeeper ID
      try {
        const payload = JSON.parse(atob(shopkeeperToken.split('.')[1]));
        this.shopkeeperId = payload.id;
      } catch {
        return; // Invalid token
      }

      if (__DEV__) {
        console.log('Socket: Connecting as shopkeeper', this.shopkeeperId);
      }

      this.socket = io(SOCKET_URL, {
        transports: ['polling', 'websocket'], // polling first - more reliable for Render cold starts
        timeout: 30000, // Longer timeout for cold starts
        forceNew: true,
        upgrade: true,
        reconnection: false, // We handle reconnection ourselves
      });

      this.socket.on('connect', () => {
        if (__DEV__) {
          console.log('Socket: Connected', this.socket.id);
        }
        this.isConnected = true;
        this.reconnectionAttempts = 0;
        this.clearReconnectionTimer();
        
        // Join shopkeeper room
        if (this.shopkeeperId) {
          this.socket.emit('joinShop', this.shopkeeperId);
        }
      });

      this.socket.on('disconnect', (reason) => {
        this.isConnected = false;
        
        // Only reconnect for unexpected disconnects
        if (reason !== 'io server disconnect' && reason !== 'io client disconnect') {
          this.scheduleReconnection();
        }
      });

      this.socket.on('connect_error', () => {
        // Silent handling - schedule reconnection
        this.isConnected = false;
        this.scheduleReconnection();
      });

      this.socket.on('error', () => {
        // Silent handling
        this.isConnected = false;
      });

      // Listen for new orders
      this.socket.on('newOrder', (orderData) => {
        if (__DEV__) {
          console.log('Socket: New order received', orderData?.id);
        }
        this.emit('newOrderReceived', orderData);
      });

      // Listen for order status updates
      this.socket.on('orderStatusUpdate', (updateData) => {
        if (__DEV__) {
          console.log('Socket: Order status update', updateData?.orderId, updateData?.status);
        }
        this.emit('orderStatusUpdated', updateData);
      });

    } catch {
      // Silent handling - schedule reconnection
      this.scheduleReconnection();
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