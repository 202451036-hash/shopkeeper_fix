import shopkeeperApi from '../services/api';
import firebaseNotifications from '../services/firebaseNotifications';
import logger from './logger';

class ShopkeeperNotificationIntegration {
  constructor() {
    this.isInitialized = false;
  }

  async initialize() {
    if (this.isInitialized) {
      logger.log('ℹ️ Notifications already initialized');
      return true;
    }

    try {
      logger.log('🔄 Initializing shopkeeper Firebase notifications...');
      
      // Initialize Firebase notifications (FCM)
      const success = await firebaseNotifications.initialize();
      
      if (success) {
        logger.log('✅ Shopkeeper Firebase notifications initialized');
        
        // Get the FCM token
        const token = await firebaseNotifications.getFCMToken();
        logger.log('🔑 FCM Token:', token);
        
        // Send FCM token to server
        const tokenSent = await firebaseNotifications.sendTokenToServer(shopkeeperApi);
        if (tokenSent) {
          logger.log('✅ FCM token sent to backend');
        } else {
          logger.log('⚠️ Failed to send FCM token to backend');
        }
        
        this.isInitialized = true;
        logger.log('✅ Firebase notification integration complete');
        return true;
      } else {
        logger.log('⚠️ Shopkeeper Firebase notifications failed to initialize');
        logger.log('💡 Make sure Firebase is properly configured');
        return false;
      }
    } catch (error) {
      logger.error('❌ Shopkeeper notification integration error:', error);
      return false;
    }
  }

  async subscribeToShopkeeperTopics(shopkeeperId) {
    try {
      await firebaseNotifications.subscribeToShopkeeperTopics(shopkeeperId);
      logger.log(`✅ Subscribed to shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error('❌ Failed to subscribe to shopkeeper topics:', error);
    }
  }

  async unsubscribeFromShopkeeperTopics(shopkeeperId) {
    try {
      await firebaseNotifications.unsubscribeFromShopkeeperTopics(shopkeeperId);
      logger.log(`✅ Unsubscribed from shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      logger.error('❌ Failed to unsubscribe from shopkeeper topics:', error);
    }
  }

  async getFCMToken() {
    return await firebaseNotifications.getFCMToken();
  }

  cleanup() {
    firebaseNotifications.cleanup();
  }
}

export default new ShopkeeperNotificationIntegration();
