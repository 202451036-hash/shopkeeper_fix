import { GoogleSignin } from '@react-native-google-signin/google-signin';
import * as SecureStore from 'expo-secure-store';
import { BACKEND_URL } from '../config/constants';
import logger from '../utils/logger';

class GoogleAuthService {
  constructor() {
    this.isConfigured = false;
    this.configure();
  }

  configure() {
    try {
      GoogleSignin.configure({
        webClientId: '664815906028-2fkqn0bd9dqbk09g452v3n0nkq723a9r.apps.googleusercontent.com',
        offlineAccess: true,
        hostedDomain: '',
        forceCodeForRefreshToken: true,
      });
      this.isConfigured = true;
      logger.info('Google Sign-In configured successfully');
    } catch (error) {
      logger.error('Google Sign-In configuration failed:', error);
      this.isConfigured = false;
    }
  }

  async signIn() {
    try {
      if (!this.isConfigured) {
        throw new Error('Google Sign-In not configured');
      }

      // Check if device supports Google Play Services
      await GoogleSignin.hasPlayServices();

      // Sign in with Google
      const userInfo = await GoogleSignin.signIn();
      logger.info('Google sign-in successful:', userInfo.user.email);

      // Get ID token
      const tokens = await GoogleSignin.getTokens();
      const idToken = tokens.idToken;

      if (!idToken) {
        throw new Error('Failed to get Google ID token');
      }

      // Verify token with backend
      const response = await fetch(`${BACKEND_URL}/api/auth/google/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          idToken: idToken,
          userType: 'shopkeeper'
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Backend verification failed');
      }

      // Store authentication data
      if (data.token) {
        await SecureStore.setItemAsync('shopkeeperToken', data.token);
        if (data.shopkeeper?.id) {
          await SecureStore.setItemAsync('shopkeeperId', String(data.shopkeeper.id));
        }
        logger.info('Shopkeeper authenticated successfully via Google');
      }

      return {
        success: true,
        shopkeeper: data.shopkeeper,
        token: data.token,
        isNewUser: data.isNewUser || false
      };

    } catch (error) {
      logger.error('Google sign-in error:', error);
      
      // Handle specific error cases
      if (error.code === 'SIGN_IN_CANCELLED') {
        return { success: false, cancelled: true };
      } else if (error.code === 'IN_PROGRESS') {
        return { success: false, message: 'Sign-in already in progress' };
      } else if (error.code === 'PLAY_SERVICES_NOT_AVAILABLE') {
        return { success: false, message: 'Google Play Services not available' };
      }

      return { 
        success: false, 
        message: error.message || 'Google sign-in failed' 
      };
    }
  }

  async signOut() {
    try {
      await GoogleSignin.signOut();
      await SecureStore.deleteItemAsync('shopkeeperToken');
      await SecureStore.deleteItemAsync('shopkeeperId');
      logger.info('Google sign-out successful');
      return { success: true };
    } catch (error) {
      logger.error('Google sign-out error:', error);
      return { success: false, message: error.message };
    }
  }

  async isSignedIn() {
    try {
      return await GoogleSignin.isSignedIn();
    } catch (error) {
      logger.error('Google sign-in check error:', error);
      return false;
    }
  }

  async getCurrentUser() {
    try {
      return await GoogleSignin.getCurrentUser();
    } catch (error) {
      logger.error('Get current Google user error:', error);
      return null;
    }
  }
}

export default new GoogleAuthService();