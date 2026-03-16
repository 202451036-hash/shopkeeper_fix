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
        
        // Try to retry any pending token from previous session first
        const pendingRetried = await firebaseNotifications.retryPendingToken(shopkeeperApi);
        if (pendingRetried) {
          logger.log('✅ Pending token from previous session sent successfully');
        }
        
        // Send FCM token to server (non-blocking)
        // Don't await - let it retry in background if it fails
        firebaseNotifications.sendTokenToServer(shopkeeperApi).then(tokenSent => {
          if (tokenSent) {
            logger.log('✅ FCM token sent to backend successfully');
          } else {
            logger.log('⚠️ FCM token will be retried automatically');
          }
        }).catch(error => {
          logger.error('❌ FCM token send error:', error.message);
          logger.log('⚠️ Token saved for retry - notifications will work once connection is restored');
        });
        
        this.isInitialized = true;
        logger.log('✅ Firebase notification integration complete');
        logger.log('✅ Notifications initialized successfully');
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

  async retryTokenSync() {
    try {
      logger.log('🔄 Manually retrying FCM token sync...');
      const token = await firebaseNotifications.getFCMToken();
      
      if (!token) {
        logger.error('❌ No FCM token available');
        return false;
      }
      
      const success = await firebaseNotifications.sendTokenToServer(shopkeeperApi);
      if (success) {
        logger.log('✅ FCM token sync successful');
      } else {
        logger.log('⚠️ FCM token sync failed, will retry automatically');
      }
      
      return success;
    } catch (error) {
      logger.error('❌ Manual token sync error:', error);
      return false;
    }
  }

  cleanup() {
    firebaseNotifications.cleanup();
  }
}

export default new ShopkeeperNotificationIntegration();
