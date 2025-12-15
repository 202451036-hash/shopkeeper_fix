import shopkeeperApi from '../services/api';
import expoNotifications from '../services/expoNotifications';
import logger from './logger';

class ShopkeeperNotificationIntegration {
  constructor() {
    this.isInitialized = false;
    this.notificationListener = null;
    this.responseListener = null;
  }

  async initialize() {
    if (this.isInitialized) return true;

    try {
      // Initialize Expo notifications
      const success = await expoNotifications.initialize();
      
      if (success) {
        logger.log('✅ Shopkeeper Expo notifications initialized');
        
        // Send Expo push token to server
        await expoNotifications.sendTokenToServer(shopkeeperApi);
        
        // Set up notification listeners
        this.notificationListener = expoNotifications.addNotificationReceivedListener(
          notification => {
            logger.log('📬 Notification received:', notification);
          }
        );

        this.responseListener = expoNotifications.addNotificationResponseReceivedListener(
          response => {
            logger.log('👆 Notification tapped:', response);
          }
        );
        
        this.isInitialized = true;
        return true;
      } else {
        logger.log('⚠️ Shopkeeper notifications failed to initialize');
        return false;
      }
    } catch (error) {
      logger.error('Shopkeeper notification integration error:', error);
      return false;
    }
  }

  async getExpoPushToken() {
    return await expoNotifications.getExpoPushToken();
  }

  cleanup() {
    if (this.notificationListener) {
      this.notificationListener.remove();
    }
    if (this.responseListener) {
      this.responseListener.remove();
    }
    expoNotifications.cleanup();
  }
}

export default new ShopkeeperNotificationIntegration();
