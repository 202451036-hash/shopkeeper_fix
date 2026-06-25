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
    this.isConnecting = false;
    this.shopkeeperId = null;
    this.listeners = new Map();
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 999;
    this.healthCheckInterval = null;
    this._lastConnectPromise = null;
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
    // Already connected — nothing to do
    if (this.socket?.connected) {
      logger.log('Socket already connected');
      return;
    }

    // Socket exists but still connecting — nothing to do
    if (this.socket && this.isConnecting) {
      logger.log('Socket connect already in progress');
      return;
    }

    // Socket exists but disconnected — clean up before reconnecting
    if (this.socket && !this.socket.connected) {
      logger.log('Cleaning up stale socket before reconnecting...');
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    this.isConnecting = true;

    try {
      const shopkeeperToken = await SecureStore.getItemAsync('shopkeeperToken');
      if (!shopkeeperToken) {
        logger.warn('Socket: No shopkeeper token found, skipping connect');
        this.isConnecting = false;
        return;
      }

      this.shopkeeperId = await this.getUserId(true);

      if (!this.shopkeeperId || isNaN(this.shopkeeperId)) {
        logger.error('Socket: shopkeeperId not available or invalid, cannot join room', { 
          shopkeeperId: this.shopkeeperId 
        });
        this.isConnecting = false;
        return;
      }

      logger.log('Socket: Connecting...', { shopkeeperId: this.shopkeeperId, url: SOCKET_URL });

      this.socket = io(SOCKET_URL, {
        transports: ['polling'],
        timeout: 45000,
        forceNew: false,
        reconnection: true,
        reconnectionAttempts: this.maxReconnectAttempts,
        reconnectionDelay: 2000,
        reconnectionDelayMax: 10000,
        autoConnect: true,
        upgrade: false,
        rememberUpgrade: false,
      });

      this._setupListeners();
    } catch (err) {
      logger.error('Shopkeeper socket error:', err.message);
      this.isConnecting = false;
    }
  }

  _setupListeners() {
    this.socket.on('connect', () => {
      logger.log('✅ Shopkeeper socket connected:', this.socket.id);
      this.isConnected = true;
      this.isConnecting = false;
      this.reconnectAttempts = 0;

      if (this.shopkeeperId) {
        const numericId = Number(this.shopkeeperId);
        this.socket.emit('joinShop', numericId);
        logger.log('📡 Joined shop room:', `shop_${numericId}`, { shopkeeperId: numericId });
      }

      if (this.healthCheckInterval) clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = setInterval(() => {
        if (this.socket && !this.socket.connected && !this.isConnecting) {
          logger.warn('🔄 Health check: socket not connected, attempting reconnect...');
          this.connect().catch(() => {});
        }
      }, 30000);
    });

    this.socket.on('disconnect', (reason) => {
      logger.warn('Socket disconnected:', reason);
      this.isConnected = false;
      this.isConnecting = false;
      if (reason === 'transport close' || reason === 'transport error' || reason === 'ping timeout' || reason === 'io server disconnect') {
        logger.log('🔄 Attempting reconnect due to:', reason);
        setTimeout(() => {
          if (!this.isConnected && this.shopkeeperId && !this.isConnecting) {
            this.connect().catch(() => {});
          }
        }, 5000);
      }
    });

    this.socket.on('connect_error', (error) => {
      this.reconnectAttempts++;
      logger.error('Socket connection error:', { 
        error: error.message, 
        attempt: this.reconnectAttempts,
        transport: this.socket?.io?.engine?.transport?.name || 'unknown',
        url: SOCKET_URL,
      });
      this.isConnected = false;
    });

    this.socket.on('reconnect', (attemptNumber) => {
      logger.log('Socket reconnected after attempts:', attemptNumber);
      this.isConnected = true;
      this.isConnecting = false;
      this.reconnectAttempts = 0;
      
      if (this.shopkeeperId) {
        const numericId = Number(this.shopkeeperId);
        this.socket.emit('joinShop', numericId);
        logger.log('📡 Rejoined shop room after reconnect:', `shop_${numericId}`);
      }
    });

    this.socket.on('reconnect_failed', () => {
      logger.error('Socket reconnection failed after max attempts');
      this.isConnected = false;
      this.isConnecting = false;
    });

    this.socket.on('orderCreated', (data) => {
      logger.log('📦 Order created received:', { orderId: data.orderId || data.id });
      this.emit('orderCreated', data);
      this.emit('newOrder', data);
      this.emit('newOrderReceived', data);
    });

    this.socket.on('newOrder', (data) => {
      logger.log('📦 New order received:', { orderId: data.orderId || data.id });
      this.emit('newOrder', data);
      this.emit('newOrderReceived', data);
      this.emit('orderCreated', data);
    });

    this.socket.on('newOrderReceived', (data) => {
      logger.log('📦 New order received:', { orderId: data.orderId || data.id });
      this.emit('newOrderReceived', data);
      this.emit('newOrder', data);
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

    this.socket.on('orderStatusUpdated', (data) => {
      logger.log('🔄 Order status updated received:', { 
        orderId: data.orderId, 
        status: data.status 
      });
      this.emit('orderStatusUpdated', data);
      this.emit('orderStatusUpdate', data);
    });

    this.socket.on('notification', (data) => {
      logger.log('🔔 Notification received:', data);
      this.emit('notification', data);
    });

    this.socket.on('adminNotification', (data) => {
      logger.log('🔔 Admin notification received:', data);
      this.emit('adminNotification', data);
    });
  }

  disconnect() {
    if (this.socket) {
      logger.log('Disconnecting socket');
      if (this.healthCheckInterval) {
        clearInterval(this.healthCheckInterval);
        this.healthCheckInterval = null;
      }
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
