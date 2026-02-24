import { Stack } from "expo-router";
import { useEffect } from "react";

console.log('🚀 [_layout.jsx] FILE LOADED - Top level');

export default function RootLayout() {
  console.log('🚀 [_layout.jsx] RootLayout function called');
  
  useEffect(() => {
    console.log('🚀 [_layout.jsx] useEffect - App mounted');
  }, []);

  console.log('🎨 [_layout.jsx] Rendering Stack component');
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
