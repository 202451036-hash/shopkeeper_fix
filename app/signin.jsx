import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Dimensions,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from "react-native";
// import * as SecureStore from "expo-secure-store"; // No longer used
import { SafeAreaView } from "react-native-safe-area-context";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { width } = Dimensions.get("window");
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const colors = {
    background: isDark ? "#101014" : "#f8fafc",
    card: isDark ? "#23232a" : "#fff",
    text: isDark ? "#f3f4f6" : "#1e293b",
    heading: isDark ? "#fff" : "#000",
    border: isDark ? "#27272a" : "#e5e7eb",
    placeholder: isDark ? "#e3e4e6" : "#272829",
    subtext: isDark ? "#a1a1aa" : "#64748b",
    accent: isDark ? "#fff" : "#000",
    button: isDark ? "#00A6CB" : "#000",
    buttonText: isDark ? "#18181b" : "#fff",
    footer: isDark ? "#18181b" : "#f1f5f9",
    shadow: isDark ? "#000" : "#cbd5e1",
  };

  const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

  const handleSignIn = async () => {
    if (!email || !password) {
      Alert.alert("Error", "Please fill all fields");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/shopkeeper/signin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert("Success", "Login successful!");
        console.log("User:", data);

        await AsyncStorage.setItem("token", String(data.token));
        if (data.user && data.user.id) {
          await AsyncStorage.setItem("userId", String(data.user.id));
          await AsyncStorage.setItem("shopId", String(data.user.id));
        }

        router.replace("/(tabs)/orders");
      } else {
        Alert.alert("Login Failed", data.message || "Invalid credentials");
      }
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            paddingHorizontal: width * 0.06,
            paddingVertical: width * 0.08,
          }}
        >
          {/* Inline Title */}
          <Text
            style={{
              fontSize: width * 0.1,
              fontWeight: "800",
              color: colors.heading,
              textAlign: "center",
              marginBottom: width * 0.06,
              letterSpacing: -1,
            }}
          >
            Welcome Back
          </Text>

          {/* Heading */}
          <Text
            style={{
              fontSize: width * 0.07,
              fontWeight: "700",
              color: colors.text,
              textAlign: "center",
              marginBottom: width * 0.08,
              letterSpacing: -0.5,
            }}
          >
            Sign In
          </Text>

          {/* Input Fields */}
          <TextInput
            placeholder="Email"
            placeholderTextColor={colors.placeholder}
            value={email}
            onChangeText={setEmail}
            style={{
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderWidth: 1.5,
              borderRadius: 18,
              paddingHorizontal: 18,
              paddingVertical: 16,
              marginBottom: 14,
              fontSize: width * 0.048,
              color: colors.text,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.18 : 0.08,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 2,
            }}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <View style={{ position: "relative" }}>
            <TextInput
              placeholder="Password"
              placeholderTextColor={colors.placeholder}
              value={password}
              onChangeText={setPassword}
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1.5,
                borderRadius: 18,
                paddingHorizontal: 18,
                paddingVertical: 16,
                marginBottom: 20,
                fontSize: width * 0.048,
                color: colors.text,
                shadowColor: colors.shadow,
                shadowOpacity: isDark ? 0.18 : 0.08,
                shadowRadius: 8,
                shadowOffset: { width: 0, height: 2 },
                elevation: 2,
                paddingRight: 45,
              }}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={{
                position: "absolute",
                right: 15,
                top: "35%",
              }}
              onPress={() => setShowPassword(!showPassword)}
            >
              <Ionicons
                name={showPassword ? "eye-off" : "eye"}
                size={22}
                color={colors.subtext}
              />
            </TouchableOpacity>
          </View>

          {/* Sign In Button */}
          <TouchableOpacity
            style={{
              paddingVertical: 16,
              borderRadius: 18,
              backgroundColor: colors.button,
              alignItems: "center",
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.22 : 0.12,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 3,
              opacity: loading ? 0.7 : 1,
            }}
            onPress={handleSignIn}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text
              style={{
                color: colors.buttonText,
                textAlign: "center",
                fontWeight: "700",
                fontSize: width * 0.052,
                letterSpacing: 0.5,
              }}
            >
              {loading ? "Signing In..." : "Sign In"}
            </Text>
          </TouchableOpacity>

          {/* Redirect to Sign Up */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              marginTop: 20,
            }}
          >
            <Text
              style={{
                color: colors.subtext,
                fontSize: width * 0.045,
              }}
            >
              {"Don't have an account? "}
            </Text>
            <Text
              style={{
                fontWeight: "700",
                color: colors.accent,
                textDecorationLine: "underline",
                fontSize: width * 0.045,
              }}
              onPress={() => router.push("/signup")}
            >
              Sign Up
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Inline Footer */}
      <View
        style={{
          paddingVertical: 18,
          backgroundColor: colors.footer,
          borderTopWidth: 1,
          borderColor: colors.border,
        }}
      >
        <Text
          style={{
            textAlign: "center",
            color: colors.subtext,
            fontSize: width * 0.035,
            letterSpacing: 0.2,
          }}
        >
          {`© ${new Date().getFullYear()} NexKirana. All rights reserved.`}
        </Text>
      </View>
    </SafeAreaView>
  );
}
