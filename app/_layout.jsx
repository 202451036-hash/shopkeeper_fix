import { Stack } from "expo-router";
import { useEffect } from "react";
import environmentVerification from "../utils/environmentVerification";
import logger from "../utils/logger";
import notificationIntegration from "../utils/notificationIntegration";

export default function RootLayout() {
  // Verify Hermes is enabled
  useEffect(() => {
    if (typeof global.HermesInternal !== 'undefined') {
      logger.log('✓ Hermes JavaScript engine is enabled');
    } else {
      logger.warn('⚠ Hermes is NOT enabled - using JSC instead');
    }
  }, []);

  // Verify environment configuration on app startup
  useEffect(() => {
    const initializeApp = async () => {
      try {
        const result = environmentVerification.verifyAll();
        
        if (!result.success) {
          logger.error('Environment configuration errors detected. App may not function correctly.');
        }

        // Initialize push notifications with error handling
        try {
          const success = await notificationIntegration.initialize();
          if (success) {
            logger.log('Push notifications initialized successfully');
          }
        } catch (notifError) {
          // Handle keep-awake and other notification errors gracefully
          logger.error('Notification initialization error (non-critical):', notifError.message);
        }
      } catch (error) {
        logger.error('App initialization error:', error);
      }
    };

    initializeApp();

    // Cleanup on unmount
    return () => {
      try {
        notificationIntegration.cleanup();
      } catch (cleanupError) {
        logger.error('Cleanup error (non-critical):', cleanupError.message);
      }
    };
  }, []);

  return (
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="signin" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="scale-selection" />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
  );
}
