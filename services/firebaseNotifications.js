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

      // Set up foreground message handler - DISPLAY NOTIFICATION
      messaging().onMessage(async remoteMessage => {
        logger.log('📬 FCM: Foreground message received:', remoteMessage);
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

  async sendTokenToServer(apiService) {
    if (!this.fcmToken) {
      logger.log('⚠️ FCM: No token available to send');
      return false;
    }

    try {
      // The API should have a method to update the expo_push_token
      // (backend handles both Expo and FCM tokens in the same field)
      const result = await apiService.updateExpoPushToken(this.fcmToken);
      logger.log('✅ FCM: Token sent to server successfully');
      logger.log('Server response:', result);
      return true;
    } catch (error) {
      logger.error('❌ FCM: Failed to send token to server:', error);
      logger.error('Error details:', error.message);
      // Don't fail silently - try alternative method
      try {
        logger.log('Trying alternative method: savePushToken');
        await apiService.savePushToken(this.fcmToken);
        logger.log('✅ FCM: Token sent via alternative method');
        return true;
      } catch (altError) {
        logger.error('❌ FCM: Alternative method also failed:', altError);
        return false;
      }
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
