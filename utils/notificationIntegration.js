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
        
        if (!token) {
          logger.error('❌ Failed to get FCM token');
          return false;
        }
        
        logger.log('🔑 FCM Token obtained:', token.substring(0, 20) + '...');
        
        // Send FCM token to server
        const tokenSent = await firebaseNotifications.sendTokenToServer(shopkeeperApi);
        if (tokenSent) {
          logger.log('✅ FCM token sent to backend successfully');
        } else {
          logger.error('❌ Failed to send FCM token to backend');
          logger.log('⚠️ Notifications may not work until token is saved');
          // Don't fail initialization - token might be sent later
        }
        
        this.isInitialized = true;
        logger.log('✅ Firebase notification integration complete');
        return true;
      } else {
        logger.error('❌ Shopkeeper Firebase notifications failed to initialize');
        logger.log('💡 Possible reasons:');
        logger.log('  - Notification permission denied');
        logger.log('  - Firebase configuration missing');
        logger.log('  - google-services.json not found or invalid');
        return false;
      }
    } catch (error) {
      logger.error('❌ Shopkeeper notification integration error:', error);
      logger.error('Error details:', error.message);
      logger.error('Stack trace:', error.stack);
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
