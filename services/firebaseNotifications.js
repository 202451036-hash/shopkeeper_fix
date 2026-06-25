import messaging from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import logger from '../utils/logger';

// Configure notification handler
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

class FirebaseNotificationService {
  constructor() {
    this.fcmToken = null;
    this.unsubscribeTokenRefresh = null;
  }

  async initialize() {
    try {
      // Request permission (iOS requires this, Android 13+ also requires runtime permission)
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        logger.log('❌ FCM: Permission not granted');
        logger.log('Permission status:', authStatus);
        return false;
      }

      logger.log('✅ FCM: Permission granted');

      // Create notification channel
      await this.createNotificationChannel();

      // Get FCM token
      try {
        this.fcmToken = await messaging().getToken();
        logger.log('📱 FCM Token:', this.fcmToken);
        
        if (!this.fcmToken) {
          logger.error('❌ FCM: Token is null or empty');
          return false;
        }
      } catch (tokenError) {
        logger.error('❌ FCM: Failed to get token:', tokenError);
        return false;
      }

      // Set up token refresh listener
      this.setupTokenRefreshListener();

      // Set up foreground message handler - display notification and let orders.jsx handle Alert
      messaging().onMessage(async remoteMessage => {
        logger.log('📬 FCM: Foreground message received:', remoteMessage);
        // Display system notification even when app is in foreground
        await this.displayNotification(remoteMessage);
      });

      // Handle notification opened app (background/quit state)
      messaging().onNotificationOpenedApp(remoteMessage => {
        logger.log('👆 FCM: Notification opened app:', remoteMessage);
        // Handle navigation based on notification data
        if (remoteMessage.data?.orderId) {
          logger.log('Order ID from notification:', remoteMessage.data.orderId);
        }
      });

      // Check if app was opened from a notification (quit state)
      const initialNotification = await messaging().getInitialNotification();
      if (initialNotification) {
        logger.log('🚀 FCM: App opened from notification:', initialNotification);
        if (initialNotification.data?.orderId) {
          logger.log('Order ID from initial notification:', initialNotification.data.orderId);
        }
      }

      logger.log('✅ FCM: Initialization complete');
      return true;
    } catch (error) {
      logger.error('❌ FCM: Initialization error:', error);
      logger.error('Error code:', error.code);
      logger.error('Error message:', error.message);
      return false;
    }
  }

  async createNotificationChannel() {
    try {
      // Expo notifications handles channels automatically on Android
      // No manual channel creation needed
      logger.log('✅ Notification channel ready (managed by Expo)');
    } catch (error) {
      logger.error('Error setting up notifications:', error);
    }
  }

  async displayNotification(remoteMessage) {
    try {
      const { notification, data } = remoteMessage;
      
      await Notifications.scheduleNotificationAsync({
        content: {
          title: notification?.title || 'New Order',
          body: notification?.body || '',
          data: data || {},
          sound: true,
        },
        trigger: null, // Show immediately
      });
      
      logger.log('✅ Notification displayed');
    } catch (error) {
      logger.error('Error displaying notification:', error);
    }
  }

  setupTokenRefreshListener() {
    // Listen for token refresh
    this.unsubscribeTokenRefresh = messaging().onTokenRefresh(async token => {
      logger.log('🔄 FCM: Token refreshed:', token);
      this.fcmToken = token;
      
      // Automatically send updated token to server
      try {
        const apiService = await import('../services/api.js');
        await this.sendTokenToServer(apiService.default);
        logger.log('✅ FCM: Refreshed token sent to server');
      } catch (error) {
        logger.error('❌ FCM: Failed to send refreshed token:', error);
      }
    });
  }

  async getFCMToken() {
    if (!this.fcmToken) {
      try {
        this.fcmToken = await messaging().getToken();
      } catch (error) {
        logger.error('❌ FCM: Error getting token:', error);
        return null;
      }
    }
    return this.fcmToken;
  }

  async sendTokenToServer(apiService, retryCount = 0) {
    if (!this.fcmToken) {
      logger.log('⚠️ FCM: No token available to send');
      return false;
    }

    const maxRetries = 3;
    const retryDelay = Math.min(1000 * Math.pow(2, retryCount), 10000); // Exponential backoff, max 10s

    try {
      // The API should have a method to update the expo_push_token
      // (backend handles both Expo and FCM tokens in the same field)
      const result = await apiService.updateExpoPushToken(this.fcmToken);
      logger.log('✅ FCM: Token sent to server successfully');
      logger.log('Server response:', result);
      
      // Clear any pending retry
      await this.clearPendingToken();
      return true;
    } catch (error) {
      const isNetworkError = error.message?.includes('Network error') || 
                            error.message?.includes('timeout') ||
                            error.message?.includes('connection');
      
      logger.error('❌ FCM: Failed to send token to server:', error);
      logger.error('Error details:', error.message);
      
      // Try alternative method
      try {
        logger.log('Trying alternative method: savePushToken');
        await apiService.savePushToken(this.fcmToken);
        logger.log('✅ FCM: Token sent via alternative method');
        
        // Clear any pending retry
        await this.clearPendingToken();
        return true;
      } catch (altError) {
        logger.error('❌ FCM: Alternative method also failed:', altError);
        
        // If it's a network error and we haven't exceeded retries, schedule retry
        if (isNetworkError && retryCount < maxRetries) {
          logger.log(`⏳ FCM: Will retry in ${retryDelay / 1000}s (attempt ${retryCount + 1}/${maxRetries})`);
          
          // Store token for later retry
          await this.storePendingToken();
          
          // Schedule retry
          setTimeout(() => {
            this.sendTokenToServer(apiService, retryCount + 1);
          }, retryDelay);
        } else {
          // Store token for retry on next app launch
          await this.storePendingToken();
          logger.log('⚠️ FCM: Token stored for retry on next app launch');
        }
        
        return false;
      }
    }
  }

  async storePendingToken() {
    if (!this.fcmToken) return;
    
    try {
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      await AsyncStorage.setItem('pendingFCMToken', this.fcmToken);
      await AsyncStorage.setItem('pendingFCMTokenTime', Date.now().toString());
    } catch (error) {
      logger.error('Failed to store pending token:', error);
    }
  }

  async clearPendingToken() {
    try {
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      await AsyncStorage.removeItem('pendingFCMToken');
      await AsyncStorage.removeItem('pendingFCMTokenTime');
    } catch (error) {
      logger.error('Failed to clear pending token:', error);
    }
  }

  async retryPendingToken(apiService) {
    try {
      const AsyncStorage = (await import('@react-native-async-storage/async-storage')).default;
      const pendingToken = await AsyncStorage.getItem('pendingFCMToken');
      const pendingTime = await AsyncStorage.getItem('pendingFCMTokenTime');
      
      if (!pendingToken) {
        return false;
      }
      
      // Check if token is not too old (7 days)
      const tokenAge = Date.now() - parseInt(pendingTime || '0');
      if (tokenAge > 7 * 24 * 60 * 60 * 1000) {
        logger.log('⚠️ FCM: Pending token too old, clearing');
        await this.clearPendingToken();
        return false;
      }
      
      logger.log('🔄 FCM: Retrying pending token from previous session');
      this.fcmToken = pendingToken;
      return await this.sendTokenToServer(apiService);
    } catch (error) {
      logger.error('Failed to retry pending token:', error);
      return false;
    }
  }

  async subscribeToShopkeeperTopics(shopkeeperId) {
    try {
      await messaging().subscribeToTopic(`shopkeeper_${shopkeeperId}`);
      await messaging().subscribeToTopic('all_shopkeepers');
      logger.log(`✅ FCM: Subscribed to shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error('❌ FCM: Failed to subscribe to topics:', error);
    }
  }

  async unsubscribeFromShopkeeperTopics(shopkeeperId) {
    try {
      await messaging().unsubscribeFromTopic(`shopkeeper_${shopkeeperId}`);
      await messaging().unsubscribeFromTopic('all_shopkeepers');
      logger.log(`✅ FCM: Unsubscribed from shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error('❌ FCM: Failed to unsubscribe from topics:', error);
    }
  }

  cleanup() {
    if (this.unsubscribeTokenRefresh) {
      this.unsubscribeTokenRefresh();
    }
  }
}

export default new FirebaseNotificationService();
