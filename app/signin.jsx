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
        console.log('📦 Shopkeeper signin response:', { 
          hasToken: !!data.token, 
          hasUser: !!data.user, 
          userId: data.user?.id 
        });
        
        // Store token securely using SecureStore
        await SecureStore.setItemAsync("shopkeeperToken", String(data.token));
        console.log('✅ Token stored successfully');
        
        // Extract and validate userId with explicit null checks
        const userId = data?.user?.id;
        
        // Validate userId is not null/undefined and is a number
        if (userId !== null && userId !== undefined && !isNaN(Number(userId))) {
          const numericUserId = Number(userId);
          const userIdStr = String(numericUserId);
          console.log('📝 Storing userId from response:', userIdStr, '(type:', typeof numericUserId, ')');
          
          // Store in both SecureStore and AsyncStorage with consistent key "userId"
          await SecureStore.setItemAsync("userId", userIdStr);
          await AsyncStorage.setItem("userId", userIdStr);
          
          // Also store as shopId for backward compatibility (same value)
          await AsyncStorage.setItem("shopId", userIdStr);
          
          console.log('✅ UserId stored successfully in both locations');
          
          // Verify storage by reading back
          const verifySecure = await SecureStore.getItemAsync("userId");
          const verifyAsync = await AsyncStorage.getItem("userId");
          console.log('🔍 Storage verification - SecureStore:', verifySecure, 'AsyncStorage:', verifyAsync);
          
          // Check storage consistency
          if (verifySecure !== userIdStr || verifyAsync !== userIdStr) {
            console.error('❌ Storage verification failed! SecureStore:', verifySecure, 'AsyncStorage:', verifyAsync);
            showAlert(
              "Storage Error",
              "Failed to store user data. Please try signing in again.",
              "error"
            );
            return;
          }
          
          console.log('✅ Storage verification passed');
          
          // Connect socket with the userId after storage verification
          console.log('🔌 Connecting socket service...');
          try {
            const socketService = require('../services/socket').default;
            await socketService.connect();
            console.log('✅ Socket connection initiated successfully');
          } catch (socketError) {
            console.error('❌ Socket connection failed:', socketError);
            // Don't block navigation on socket error, but log it
            logger.error('Socket connection error after signin:', socketError);
          }
        } else {
          console.error('❌ Invalid userId in response:', userId);
          showAlert(
            "Authentication Error",
            "Unable to retrieve user information. Please try again.",
            "error"
          );
          return;
        }

        // Check subscription status BEFORE allowing access
        try {
          const subResponse = await fetch(`${BACKEND_URL}/api/shopkeeper/subscription-status`, {
            headers: { 
              'Authorization': `Bearer ${data.token}`,
              'Content-Type': 'application/json'
            }
          });
          const subData = await subResponse.json();
          
          if (subData.success && subData.data) {
            const status = subData.data.subscription_status;
            const canAccess = subData.data.can_access !== false;
            
            // Block suspended accounts
            if (status === 'suspended' || !canAccess) {
              await SecureStore.deleteItemAsync("shopkeeperToken"); // Clear token
              await AsyncStorage.removeItem("userId");
              await AsyncStorage.removeItem("shopId");
              showAlert(
                "🚫 Account Suspended",
                "Your account has been suspended. Please contact admin to restore access.",
                "error"
              );
              return;
            }
            
            // Warn grace period accounts but allow access
            if (status === 'grace_period') {
              const graceDays = subData.data.graceDaysRemaining || 0;
              
              // Initialize push notifications after successful login
              try {
                const notifSuccess = await notificationIntegration.initialize();
                if (notifSuccess) {
                  logger.log('Push notifications initialized after login');
                }
              } catch (notifError) {
                logger.error('Failed to initialize notifications after login:', notifError);
              }
              
              showAlert(
                "⚠️ Payment Overdue",
                `Your payment is overdue. You have ${graceDays} day(s) remaining before suspension. Please make payment soon.`,
                "warning",
                [
                  { 
                    text: "OK", 
                    style: 'primary',
                    onPress: () => router.replace("/(tabs)/orders")
                  }
                ]
              );
              return;
            }
          }
        } catch (subError) {
          logger.error("Subscription check error:", subError);
          // Allow login if check fails (don't block on network error)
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
              marginBottom: 20,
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