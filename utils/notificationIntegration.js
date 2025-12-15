import shopkeeperApi from '../services/api';
import firebaseNotifications from '../services/firebaseNotifications';
import logger from './logger';

class ShopkeeperNotificationIntegration {
  constructor() {
    this.isInitialized = false;
  }

  async initialize() {
    if (this.isInitialized) return true;

    try {
      // Initialize Firebase notifications
      const success = await firebaseNotifications.initialize();
      
      if (success) {
        logger.log('✅ Shopkeeper Firebase notifications initialized');
        
        // Send FCM token to server
        await firebaseNotifications.sendTokenToServer(shopkeeperApi);
        
        this.isInitialized = true;
        return true;
      } else {
        logger.log('⚠️ Shopkeeper Firebase notifications failed to initialize');
        return false;
      }
    } catch (error) {
      logger.error('Shopkeeper notification integration error:', error);
      return false;
    }
  }

  async subscribeToShopkeeperTopics(shopkeeperId) {
    try {
      await firebaseNotifications.subscribeToShopkeeperTopics(shopkeeperId);
      logger.log(`Subscribed to shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error('Failed to subscribe to shopkeeper topics:', error);
    }
  }

  async unsubscribeFromShopkeeperTopics(shopkeeperId) {
    try {
      await firebaseNotifications.unsubscribeFromShopkeeperTopics(shopkeeperId);
      logger.log(`Unsubscribed from shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error('Failed to unsubscribe from shopkeeper topics:', error);
    }
  }

  async getFCMToken() {
    return await firebaseNotifications.getFCMToken();
  }

  cleanup() {
    // FCM doesn't need explicit cleanup
  }
}

export default new ShopkeeperNotificationIntegration();