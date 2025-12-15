import { Stack } from "expo-router";
import { useEffect } from "react";
import environmentVerification from "../utils/environmentVerification";
import logger from "../utils/logger";
import notificationIntegration from "../utils/notificationIntegration";

export default function RootLayout() {
  // Verify environment configuration on app startup
  useEffect(() => {
    const result = environmentVerification.verifyAll();
    
    if (!result.success) {
      logger.error('Environment configuration errors detected. App may not function correctly.');
    }

    // Initialize push notifications
    notificationIntegration.initialize().then(success => {
      if (success) {
        logger.log('Push notifications initialized successfully');
      }
    });

    // Cleanup on unmount
    return () => {
      notificationIntegration.cleanup();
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
