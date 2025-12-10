import messaging from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import logger from '../utils/logger';

class ShopkeeperFirebaseNotificationService {
  constructor() {
    this.isInitialized = false;
    this.fcmToken = null;
  }

  async initialize() {
    if (this.isInitialized) return;

    try {
      // Request permission for notifications
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        logger.log('Firebase notification permission denied');
        return false;
      }

      // Get FCM token
      this.fcmToken = await messaging().getToken();
      logger.log('Shopkeeper FCM Token:', this.fcmToken);

      // Configure Expo notifications
      await Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });

      // Handle background messages
      messaging().setBackgroundMessageHandler(async remoteMessage => {
        logger.log('Shopkeeper message handled in the background!', remoteMessage);
      });

      // Handle foreground messages
      messaging().onMessage(async remoteMessage => {
        logger.log('A new FCM message arrived for shopkeeper!', remoteMessage);
        
        // Show local notification when app is in foreground
        await Notifications.scheduleNotificationAsync({
          content: {
            title: remoteMessage.notification?.title || 'New Order',
            body: remoteMessage.notification?.body || 'You have a new order',
            data: remoteMessage.data || {},
          },
          trigger: null, // Show immediately
        });
      });

      // Handle notification opened app
      messaging().onNotificationOpenedApp(remoteMessage => {
        logger.log('Notification caused shopkeeper app to open from background state:', remoteMessage);
      });

      // Check whether an initial notification is available
      messaging()
        .getInitialNotification()
        .then(remoteMessage => {
          if (remoteMessage) {
            logger.log('Notification caused shopkeeper app to open from quit state:', remoteMessage);
          }
        });

      this.isInitialized = true;
      return true;
    } catch (error) {
      logger.error('Shopkeeper Firebase notification initialization failed:', error);
      return false;
    }
  }

  async getFCMToken() {
    if (!this.fcmToken) {
      this.fcmToken = await messaging().getToken();
    }
    return this.fcmToken;
  }

  async sendTokenToServer(apiService) {
    try {
      const token = await this.getFCMToken();
      if (token && apiService) {
        await apiService.savePushToken(token);
        logger.log('Shopkeeper FCM token sent to server successfully');
      }
    } catch (error) {
      logger.error('Failed to send shopkeeper FCM token to server:', error);
    }
  }

  // Subscribe to shopkeeper-specific topics
  async subscribeToShopkeeperTopics(shopkeeperId) {
    try {
      await messaging().subscribeToTopic('shopkeepers');
      await messaging().subscribeToTopic(`shopkeeper_${shopkeeperId}`);
      logger.log(`Subscribed to shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error(`Failed to subscribe to shopkeeper topics:`, error);
    }
  }

  // Unsubscribe from shopkeeper topics
  async unsubscribeFromShopkeeperTopics(shopkeeperId) {
    try {
      await messaging().unsubscribeFromTopic('shopkeepers');
      await messaging().unsubscribeFromTopic(`shopkeeper_${shopkeeperId}`);
      logger.log(`Unsubscribed from shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error(`Failed to unsubscribe from shopkeeper topics:`, error);
    }
  }
}

export default new ShopkeeperFirebaseNotificationService();