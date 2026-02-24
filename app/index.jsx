
// File top (entry)
import 'react-native-gesture-handler';
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import {
    Dimensions,
    Image,
    SafeAreaView,
    Text,
    TouchableOpacity,
    useColorScheme,
    View,
} from "react-native";
import logger from "../utils/logger";

console.log('🚀 [index.jsx] FILE LOADED - Top level');

// Removed CSS import because default Metro config doesn't support CSS files.
// import './globals.css';
export default function WelcomeScreen() {
  console.log('🚀 [index.jsx] WelcomeScreen function called');
  
  const { width } = Dimensions.get("window");
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  
  console.log('📱 [index.jsx] Screen dimensions:', { width });
  console.log('🎨 [index.jsx] Color scheme:', colorScheme);
  
  logger.info('=== WelcomeScreen rendered ===');
  logger.debug('Screen width:', width);
  logger.debug('Color scheme:', colorScheme);
  
  const colors = {
    background: isDark ? '#101014' : '#f8fafc',
    card: isDark ? '#23232a' : '#fff',
    text: isDark ? '#f3f4f6' : '#1e293b',
    heading: isDark ? '#fff' : '#000',
    border: isDark ? '#27272a' : '#e5e7eb',
    subtext: isDark ? '#a1a1aa' : '#64748b',
    accent: isDark ? '#38bdf8' : '#2563eb',
    button: isDark ? '#00A6CB' : '#000',
    buttonText: isDark ? '#18181b' : '#fff',
    shadow: isDark ? '#000' : '#cbd5e1',
  };


    // Auto-redirect if already logged in
  useEffect(() => {
    console.log('🔐 [index.jsx] useEffect - Checking auth token...');
    (async () => {
      try {
        logger.info('Checking for existing auth token...');
        const token = await SecureStore.getItemAsync("shopkeeperToken");
        if (token) {
          console.log('✅ [index.jsx] Token found, redirecting to orders...');
          logger.log('✓ Token found, redirecting to orders...');
          router.replace("/(tabs)/orders");
        } else {
          console.log('ℹ️ [index.jsx] No token found, showing welcome screen');
          logger.info('No token found, showing welcome screen');
        }
      } catch (error) {
        console.error('❌ [index.jsx] Error checking auth token:', error);
        logger.error('Error checking auth token:', error);
      }
    })();
  }, []);

  console.log('🎨 [index.jsx] Rendering WelcomeScreen UI');
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: width * 0.06 }}>
               <View style={{ alignItems: 'center', marginTop: width * 0.10, marginBottom: 8 }}>
          <Image
            source={isDark ? require("../assets/images/icon.png") : require("../assets/images/lighticon.png")}
            style={{ width: width * 0.32, height: width * 0.32, resizeMode: 'contain', marginBottom: 8, borderRadius: 50 }}
          />
        </View>

        {/* Logo / Hero Title */}
        <Text style={{
          color: colors.heading,
          fontSize: width * 0.13,
          fontWeight: 'bold',
          textAlign: 'center',
          letterSpacing: -1,
        }}>
          ShopKeeper
        </Text>

        {/* CTA Buttons */}
        <View style={{ width: '100%', marginTop: width * 0.08 }}>
          <TouchableOpacity
            style={{
              backgroundColor: colors.button,
              paddingVertical: width * 0.045,
              marginTop: width * 0.12,
              borderRadius: 18,
              width: '100%',
              alignItems: 'center',
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.22 : 0.12,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 3,
            }}
            onPress={() => {
              console.log('🔘 [index.jsx] Get Started button pressed');
              logger.info('Get Started button pressed');
              router.push("/signup");
            }}
            activeOpacity={0.85}
          >
            <Text style={{ color: colors.buttonText, textAlign: 'center', fontWeight: '700', fontSize: width * 0.052, letterSpacing: 0.5 }}>
              Get Started
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={{
              borderColor: colors.button,
              borderWidth: 2,
              paddingVertical: width * 0.045,
              marginTop: width * 0.06,
              borderRadius: 18,
              width: '100%',
              alignItems: 'center',
            }}
            onPress={() => {
              console.log('🔘 [index.jsx] Sign In button pressed');
              logger.info('Sign In button pressed');
              router.push("/signin");
            }}
            activeOpacity={0.85}
          >
            <Text style={{ color: colors.button, textAlign: 'center', fontWeight: '700', fontSize: width * 0.052, letterSpacing: 0.5 }}>
              Sign In
            </Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <Text style={{ color: colors.subtext, fontSize: width * 0.035, marginTop: width * 0.12, textAlign: 'center', letterSpacing: 0.2 }}>
          © {new Date().getFullYear()} NexKirana. All rights reserved.
        </Text>
      </View>
    </SafeAreaView>
  );
}
