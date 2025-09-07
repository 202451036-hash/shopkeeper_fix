
import { router } from "expo-router";
import React from "react";
import {
  Dimensions,
  SafeAreaView,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";
import './globals.css';
export default function WelcomeScreen() {
  const { width } = Dimensions.get("window");
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = {
    background: isDark ? '#101014' : '#f8fafc',
    card: isDark ? '#23232a' : '#fff',
    text: isDark ? '#f3f4f6' : '#1e293b',
    heading: isDark ? '#60a5fa' : '#2563eb',
    border: isDark ? '#27272a' : '#e5e7eb',
    subtext: isDark ? '#a1a1aa' : '#64748b',
    accent: isDark ? '#38bdf8' : '#2563eb',
    button: isDark ? '#38bdf8' : '#2563eb',
    buttonText: isDark ? '#18181b' : '#fff',
    shadow: isDark ? '#000' : '#cbd5e1',
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: width * 0.06 }}>
        {/* Logo / Hero Title */}
        <Text style={{
          width: width * 0.7,
          height: width * 0.7,
          marginBottom: 8,
          marginTop: width * 0.12,
          color: colors.heading,
          fontSize: width * 0.13,
          fontWeight: 'bold',
          textAlign: 'center',
          letterSpacing: -1,
        }}>
          NexKirana 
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
            onPress={() => router.push("/signup")}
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
            onPress={() => router.push("/signin")}
            activeOpacity={0.85}
          >
            <Text style={{ color: colors.button, textAlign: 'center', fontWeight: '700', fontSize: width * 0.052, letterSpacing: 0.5 }}>
              Sign In
            </Text>
          </TouchableOpacity>
        </View>

        {/* Footer */}
        <Text style={{ color: colors.subtext, fontSize: width * 0.035, marginTop: width * 0.08, textAlign: 'center', letterSpacing: 0.2 }}>
          © {new Date().getFullYear()} NexKirana. All rights reserved.
        </Text>
      </View>
    </SafeAreaView>
  );
}
