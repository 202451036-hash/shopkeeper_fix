import messaging from '@react-native-firebase/messaging';
import logger from '../utils/logger';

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
        return false;
      }

      logger.log('✅ FCM: Permission granted');

      // Get FCM token
      this.fcmToken = await messaging().getToken();
      logger.log('📱 FCM Token:', this.fcmToken);

      // Set up token refresh listener
      this.setupTokenRefreshListener();

      // Set up foreground message handler
      messaging().onMessage(async remoteMessage => {
        logger.log('📬 FCM: Foreground message received:', remoteMessage);
        
        // You can show a local notification here if needed
        // For now, just log it
      });

      // Handle notification opened app (background/quit state)
      messaging().onNotificationOpenedApp(remoteMessage => {
        logger.log('👆 FCM: Notification opened app:', remoteMessage);
      });

      // Check if app was opened from a notification (quit state)
      const initialNotification = await messaging().getInitialNotification();
      if (initialNotification) {
        logger.log('🚀 FCM: App opened from notification:', initialNotification);
      }

      return true;
    } catch (error) {
      logger.error('❌ FCM: Initialization error:', error);
      return false;
    }
  }

  setupTokenRefreshListener() {
    // Listen for token refresh
    this.unsubscribeTokenRefresh = messaging().onTokenRefresh(async token => {
      logger.log('🔄 FCM: Token refreshed:', token);
      this.fcmToken = token;
      
      // Send updated token to server
      // This will be called by notificationIntegration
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
      await apiService.updateExpoPushToken(this.fcmToken);
      logger.log('✅ FCM: Token sent to server');
      return true;
    } catch (error) {
      logger.error('❌ FCM: Failed to send token to server:', error);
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
