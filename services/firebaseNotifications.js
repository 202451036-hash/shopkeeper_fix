import messaging from '@react-native-firebase/messaging';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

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
        console.log('Firebase notification permission denied');
        return false;
      }

      // Get FCM token
      this.fcmToken = await messaging().getToken();
      console.log('Shopkeeper FCM Token:', this.fcmToken);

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
        console.log('Shopkeeper message handled in the background!', remoteMessage);
      });

      // Handle foreground messages
      messaging().onMessage(async remoteMessage => {
        console.log('A new FCM message arrived for shopkeeper!', remoteMessage);
        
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
        console.log('Notification caused shopkeeper app to open from background state:', remoteMessage);
      });

      // Check whether an initial notification is available
      messaging()
        .getInitialNotification()
        .then(remoteMessage => {
          if (remoteMessage) {
            console.log('Notification caused shopkeeper app to open from quit state:', remoteMessage);
          }
        });

      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('Shopkeeper Firebase notification initialization failed:', error);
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
        console.log('Shopkeeper FCM token sent to server successfully');
      }
    } catch (error) {
      console.error('Failed to send shopkeeper FCM token to server:', error);
    }
  }

  // Subscribe to shopkeeper-specific topics
  async subscribeToShopkeeperTopics(shopkeeperId) {
    try {
      await messaging().subscribeToTopic('shopkeepers');
      await messaging().subscribeToTopic(`shopkeeper_${shopkeeperId}`);
      console.log(`Subscribed to shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      console.error(`Failed to subscribe to shopkeeper topics:`, error);
    }
  }

  // Unsubscribe from shopkeeper topics
  async unsubscribeFromShopkeeperTopics(shopkeeperId) {
    try {
      await messaging().unsubscribeFromTopic('shopkeepers');
      await messaging().unsubscribeFromTopic(`shopkeeper_${shopkeeperId}`);
      console.log(`Unsubscribed from shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      console.error(`Failed to unsubscribe from shopkeeper topics:`, error);
    }
  }
}

export default new ShopkeeperFirebaseNotificationService();