import { io } from 'socket.io-client';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

const SOCKET_URL = Constants.expoConfig?.extra?.BACKEND_URL || 'https://nexbackend-jyg5.onrender.com';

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
      // Get shopkeeper ID from storage
      const shopkeeperToken = await SecureStore.getItemAsync('shopkeeperToken');
      if (!shopkeeperToken) return;

      // Decode token to get shopkeeper ID
      const payload = JSON.parse(atob(shopkeeperToken.split('.')[1]));
      this.shopkeeperId = payload.id;

      this.socket = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        timeout: 20000,
        forceNew: true,
      });

      this.socket.on('connect', () => {
        console.log('Shopkeeper socket connected:', this.socket.id);
        this.isConnected = true;
        
        // Join shopkeeper room
        if (this.shopkeeperId) {
          this.socket.emit('joinShop', this.shopkeeperId);
        }
      });

      this.socket.on('disconnect', (reason) => {
        console.log('Shopkeeper socket disconnected:', reason);
        this.isConnected = false;
      });

      this.socket.on('connect_error', (error) => {
        console.error('Shopkeeper socket connection error:', error);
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
      console.error('Shopkeeper socket connection error:', error);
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
          console.error('Socket event callback error:', error);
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