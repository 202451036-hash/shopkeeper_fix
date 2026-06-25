import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import messaging from '@react-native-firebase/messaging';
import logger from "../utils/logger";
import { NotificationProvider } from "./context/NotificationContext";

// Register background handler for FCM
// This must be called at the top level, outside of React components
messaging().setBackgroundMessageHandler(async remoteMessage => {
  logger.log('📬 FCM: Background message received:', remoteMessage);
  // Background messages are automatically displayed by the system
  return Promise.resolve();
});

// Keep the splash screen visible while we set up
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [appIsReady, setAppIsReady] = useState(false);

  useEffect(() => {
    // Lightweight synchronous prep; avoid async side-effects here
    setAppIsReady(true);
  }, []);

  const onLayoutRootView = useCallback(async () => {
    if (appIsReady) {
      await SplashScreen.hideAsync();
    }
  }, [appIsReady]);

  if (!appIsReady) {
    return null;
  }

  return (
    <NotificationProvider>
      <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="signin" />
          <Stack.Screen name="signup" />
          <Stack.Screen name="scale-selection" />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
      </View>
    </NotificationProvider>
  );
}
