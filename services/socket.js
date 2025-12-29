import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { io } from 'socket.io-client';
import logger from '../utils/logger';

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

    try {
      const shopkeeperToken = await SecureStore.getItemAsync('shopkeeperToken');
      if (!shopkeeperToken) return;

      // Decode token to get shopkeeper ID
      try {
        const payload = JSON.parse(atob(shopkeeperToken.split('.')[1]));
        this.shopkeeperId = payload.id;
      } catch {
        return;
      }

      // Disconnect existing socket if any
      if (this.socket) {
        this.socket.removeAllListeners();
        this.socket.disconnect();
      }

      this.socket = io(SOCKET_URL, {
        transports: ['polling', 'websocket'],
        timeout: 30000,
        forceNew: true,
        upgrade: true,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 10000,
      });

      this.socket.on('connect', () => {
        logger.log('Shopkeeper socket connected:', this.socket.id);
        this.isConnected = true;
        if (this.shopkeeperId) {
          this.socket.emit('joinShop', this.shopkeeperId);
        }
      });

      this.socket.on('disconnect', () => {
        this.isConnected = false;
      });

      // Suppress error logging
      this.socket.on('connect_error', () => {
        this.isConnected = false;
      });

      this.socket.on('error', () => {
        this.isConnected = false;
      });

      // Order events
      this.socket.on('newOrder', (data) => {
        logger.log('Socket: newOrder received', data);
        this.emit('newOrderReceived', data);
      });

      this.socket.on('orderStatusUpdate', (data) => {
        logger.log('Socket: orderStatusUpdate received', data);
        this.emit('orderStatusUpdated', data);
      });

    } catch (err) {
      logger.error('Shopkeeper socket error:', err.message);
    }
  }

  disconnect() {
    if (this.socket) {
      if (this.shopkeeperId) {
        this.socket.emit('leaveRoom', `shop_${this.shopkeeperId}`);
      }
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      this.shopkeeperId = null;
    }
  }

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
      this.listeners.get(event).forEach(cb => {
        try {
          cb(data);
        } catch (err) {
          logger.error('Socket callback error:', err.message);
        }
      });
    }
  }

  send(event, data) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    }
  }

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
