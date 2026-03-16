import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
  }

  /**
   * Get userId from storage with retry logic
   * Tries AsyncStorage first, then SecureStore as fallback
   */
  async getUserId(retryOnce = true) {
    try {
      // Try AsyncStorage first with consistent key "userId"
      let userId = await AsyncStorage.getItem('userId');
      if (userId) {
        logger.debug && logger.debug('Found userId in AsyncStorage', { userId });
        return Number(userId);
      }
      
      // Fallback to SecureStore with consistent key "userId"
      userId = await SecureStore.getItemAsync('userId');
      if (userId) {
        logger.debug && logger.debug('Found userId in SecureStore', { userId });
        return Number(userId);
      }
      
      // Retry logic: if first read returns null, wait 100ms and retry once
      if (retryOnce) {
        logger.log('UserId not found, retrying after 100ms...');
        await new Promise(resolve => setTimeout(resolve, 100));
        
        // Try AsyncStorage again
        userId = await AsyncStorage.getItem('userId');
        if (userId) {
          logger.debug && logger.debug('Found userId in AsyncStorage on retry', { userId });
          return Number(userId);
        }
        
        // Try SecureStore again
        userId = await SecureStore.getItemAsync('userId');
        if (userId) {
          logger.debug && logger.debug('Found userId in SecureStore on retry', { userId });
          return Number(userId);
        }
      }
      
      logger.warn('No userId found in storage after retry');
      return null;
    } catch (error) {
      logger.error('Error getting userId from storage', { error: error.message });
      return null;
    }
  }

  async connect() {
    if (this.socket?.connected) {
      logger.log('Socket already connected');
      return;
    }

    try {
      const shopkeeperToken = await SecureStore.getItemAsync('shopkeeperToken');
      if (!shopkeeperToken) {
        logger.warn('Socket: No shopkeeper token found, skipping connect');
        return;
      }

      // Read userId directly from storage (no JWT decoding)
      // JWT tokens are for authentication, not for extracting userId
      this.shopkeeperId = await this.getUserId(true);

      // Validate userId is not null/undefined before conversion
      if (!this.shopkeeperId || isNaN(this.shopkeeperId)) {
        logger.error('Socket: shopkeeperId not available or invalid, cannot join room', { 
          shopkeeperId: this.shopkeeperId 
        });
        return;
      }

      logger.log('Socket: Connecting...', { shopkeeperId: this.shopkeeperId, url: SOCKET_URL });

      // Disconnect existing socket if any
      if (this.socket) {
        this.socket.removeAllListeners();
        this.socket.disconnect();
      }

      // Create new socket connection
      this.socket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        timeout: 20000,
        forceNew: true,
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        autoConnect: true,
      });

      // Connection event handlers
      this.socket.on('connect', () => {
        logger.log('✅ Shopkeeper socket connected:', this.socket.id);
        this.isConnected = true;
        this.reconnectAttempts = 0;

        // Join shopkeeper room with numeric shopkeeperId
        if (this.shopkeeperId) {
          const numericId = Number(this.shopkeeperId);
          this.socket.emit('joinShop', numericId);
          logger.log('📡 Joined shop room:', `shop_${numericId}`, { shopkeeperId: numericId });
        }
      });

      this.socket.on('disconnect', (reason) => {
        logger.warn('Socket disconnected:', reason);
        this.isConnected = false;
      });

      this.socket.on('connect_error', (error) => {
        this.reconnectAttempts++;
        logger.error('Socket connection error:', { 
          error: error.message, 
          attempt: this.reconnectAttempts 
        });
        this.isConnected = false;
      });

      this.socket.on('reconnect', (attemptNumber) => {
        logger.log('Socket reconnected:', attemptNumber);
        this.isConnected = true;
        this.reconnectAttempts = 0;
        
        // Rejoin shop room after reconnection
        if (this.shopkeeperId) {
          const numericId = Number(this.shopkeeperId);
          this.socket.emit('joinShop', numericId);
          logger.log('📡 Rejoined shop room after reconnect:', `shop_${numericId}`);
        }
      });

      this.socket.on('reconnect_failed', () => {
        logger.error('Socket reconnection failed after max attempts');
        this.isConnected = false;
      });

      // Order event listeners - listen to BOTH event names for compatibility
      this.socket.on('newOrder', (data) => {
        logger.log('📦 New order received:', { orderId: data.orderId || data.id });
        this.emit('newOrderReceived', data);
        this.emit('newOrder', data);
      });

      this.socket.on('orderCreated', (data) => {
        logger.log('📦 Order created received:', { orderId: data.orderId || data.id });
        this.emit('newOrderReceived', data);
        this.emit('orderCreated', data);
      });

      this.socket.on('orderStatusUpdate', (data) => {
        logger.log('🔄 Order status update received:', { 
          orderId: data.orderId, 
          status: data.status 
        });
        this.emit('orderStatusUpdated', data);
        this.emit('orderStatusUpdate', data);
      });

      // Notification events
      this.socket.on('notification', (data) => {
        logger.log('🔔 Notification received:', data);
        this.emit('notification', data);
      });

      this.socket.on('adminNotification', (data) => {
        logger.log('🔔 Admin notification received:', data);
        this.emit('adminNotification', data);
      });

    } catch (err) {
      logger.error('Shopkeeper socket error:', err.message);
    }
  }

  disconnect() {
    if (this.socket) {
      logger.log('Disconnecting socket');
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

  // Event emitter methods
  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
    logger.debug && logger.debug('Registered listener:', event);
  }

  off(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
        logger.debug && logger.debug('Removed listener:', event);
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

  // Socket emit wrapper
  send(event, data) {
    if (this.socket && this.isConnected) {
      this.socket.emit(event, data);
      logger.debug && logger.debug('Sent socket event:', event);
    } else {
      logger.warn('Cannot send event, socket not connected:', event);
    }
  }

  updateOrderStatus(orderId, status) {
    this.send('updateOrderStatus', { 
      orderId, 
      status, 
      shopkeeperId: this.shopkeeperId 
    });
  }

  notifyCustomer(customerId, message) {
    this.send('notifyCustomer', { 
      customerId, 
      message, 
      shopkeeperId: this.shopkeeperId 
    });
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
