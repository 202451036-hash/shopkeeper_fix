import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useState } from "react";
import {
    Dimensions,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    useColorScheme,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomAlert from "../components/CustomAlert";
import LoadingOverlay from "../components/LoadingOverlay";
import logger from "../utils/logger";
import notificationIntegration from "../utils/notificationIntegration";
import googleAuthService from "../services/googleAuth";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'info', buttons: [] });
  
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

  const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL;

  const showAlert = (title, message, type = 'info', buttons = [{ text: 'OK', style: 'primary' }]) => {
    setAlert({ visible: true, title, message, type, buttons });
  };

  const closeAlert = () => {
    setAlert({ visible: false, title: '', message: '', type: 'info', buttons: [] });
  };

  const handleGoogleSignIn = async () => {
    if (loading) return;
    
    setLoading(true);
    try {
      const result = await googleAuthService.signIn();
      
      if (result.success) {
        // Initialize push notifications after successful login
        try {
          const notifSuccess = await notificationIntegration.initialize();
          if (notifSuccess) {
            logger.log('Push notifications initialized after Google login');
          }
        } catch (notifError) {
          logger.error('Failed to initialize notifications after Google login:', notifError);
        }

        const message = result.isNewUser 
          ? "Welcome to Shopkeeper! Your account has been created."
          : "Welcome back!";
          
        showAlert("Success", message, "success", [
          {
            text: "Continue",
            style: "primary",
            onPress: () => router.replace("/(tabs)"),
          },
        ]);
      } else if (result.cancelled) {
        // User cancelled, no need to show error
        return;
      } else {
        showAlert(
          "Sign In Failed", 
          result.message || "Google sign-in failed. Please try again.", 
          "error"
        );
      }
    } catch (error) {
      logger.error("Google sign-in error:", error);
      showAlert(
        "Error",
        "An unexpected error occurred. Please try again.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignIn = async () => {
    if (!email?.trim() || !password?.trim()) {
      showAlert("Missing Information", "Please fill in all fields", "warning");
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      showAlert("Invalid Email", "Please enter a valid email address", "error");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/shopkeeper/signin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          email: email.trim().toLowerCase(), 
          password: password.trim() 
        }),
      });

      const data = await response.json();

      if (response.ok && data?.token) {
        // Store token securely using SecureStore
        await SecureStore.setItemAsync("shopkeeperToken", String(data.token));
        // Store non-sensitive user IDs in AsyncStorage
        if (data.user?.id) {
          await AsyncStorage.setItem("userId", String(data.user.id));
          await AsyncStorage.setItem("shopId", String(data.user.id));
        }

        // Initialize push notifications after successful login
        try {
          const notifSuccess = await notificationIntegration.initialize();
          if (notifSuccess) {
            logger.log('Push notifications initialized after login');
          }
        } catch (notifError) {
          logger.error('Failed to initialize notifications after login:', notifError);
        }

        showAlert("Welcome Back!", "Login successful", "success", [
          { 
            text: "Continue", 
            style: 'primary',
            onPress: () => router.replace("/(tabs)/orders")
          }
        ]);
      } else {
        // Handle different verification statuses
        if (data?.status === 'pending' || data?.verification_status === 'pending') {
          showAlert(
            "Account Pending", 
            "Your account is pending verification. Please wait for admin approval.", 
            "warning",
            [{ text: "OK" }]
          );
        } else if (data?.status === 'rejected' || data?.verification_status === 'rejected') {
          showAlert(
            "Account Denied", 
            "Your account has been denied. Please contact support for more information.", 
            "error",
            [
              { text: "Contact Support", style: 'primary' },
              { text: "OK" }
            ]
          );
        } else {
          const errorMessage = data?.message || "Invalid email or password";
          showAlert("Login Failed", errorMessage, "error");
        }
      }
    } catch (error) {
      logger.error("Login error:", error);
      
      if (error.message === "Network request failed") {
        showAlert(
          "Connection Error", 
          "Unable to connect to server. Please check your internet connection and try again.", 
          "error",
          [
            { text: "Retry", style: 'primary', onPress: handleSignIn },
            { text: "Cancel" }
          ]
        );
      } else {
        showAlert("Error", "Something went wrong. Please try again.", "error");
      }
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

          {/* OR Divider and Google Sign In */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 20 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
            <Text style={{ marginHorizontal: 10, color: colors.subtext, fontSize: width * 0.035 }}>OR</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
          </View>

          <TouchableOpacity
            style={{
              paddingVertical: 16,
              borderRadius: 18,
              backgroundColor: colors.card,
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "center",
              borderWidth: 1.5,
              borderColor: colors.border,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.15 : 0.05,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 2,
            }}
            onPress={handleGoogleSignIn}
            activeOpacity={0.85}
          >
            <Ionicons name="logo-google" size={22} color={colors.text} style={{ marginRight: 10 }} />
            <Text
              style={{
                color: colors.text,
                textAlign: "center",
                fontWeight: "700",
                fontSize: width * 0.052,
                letterSpacing: 0.5,
              }}
            >
              Sign in with Google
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

      {/* Footer */}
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

      {/* Custom Alert */}
      <CustomAlert
        visible={alert.visible}
        title={alert.title}
        message={alert.message}
        type={alert.type}
        buttons={alert.buttons}
        onClose={closeAlert}
      />

      {/* Loading Overlay */}
      <LoadingOverlay 
        visible={loading} 
        message="Signing you in..." 
      />
    </SafeAreaView>
  );
}