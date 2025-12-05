import firebaseNotifications from '../services/firebaseNotifications';
import shopkeeperApi from '../services/api';

class ShopkeeperNotificationIntegration {
  constructor() {
    this.isInitialized = false;
  }

  async initialize() {
    if (this.isInitialized) return;

    try {
      // Initialize Firebase notifications
      const firebaseSuccess = await firebaseNotifications.initialize();
      
      if (firebaseSuccess) {
        console.log('✅ Shopkeeper Firebase notifications initialized');
        
        // Send FCM token to server
        await firebaseNotifications.sendTokenToServer(shopkeeperApi);
        
        // Subscribe to shopkeeper topics
        await firebaseNotifications.subscribeToTopic('shopkeepers');
        
        this.isInitialized = true;
        return true;
      } else {
        console.log('⚠️ Shopkeeper Firebase notifications failed to initialize');
        return false;
      }
    } catch (error) {
      console.error('Shopkeeper notification integration error:', error);
      return false;
    }
  }

  async subscribeToShopkeeperTopics(shopkeeperId) {
    try {
      await firebaseNotifications.subscribeToShopkeeperTopics(shopkeeperId);
      console.log(`Subscribed to shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      console.error('Failed to subscribe to shopkeeper topics:', error);
    }
  }

  async unsubscribeFromShopkeeperTopics(shopkeeperId) {
    try {
      await firebaseNotifications.unsubscribeFromShopkeeperTopics(shopkeeperId);
      console.log(`Unsubscribed from shopkeeper topics for ID: ${shopkeeperId}`);
    } catch (error) {
      console.error('Failed to unsubscribe from shopkeeper topics:', error);
    }
  }

  async getFCMToken() {
    return await firebaseNotifications.getFCMToken();
  }
}

export default new ShopkeeperNotificationIntegration();