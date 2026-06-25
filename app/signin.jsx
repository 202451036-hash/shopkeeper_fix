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
    <SafeAreaView style={{ flex: 1, backgroundColor: isDark ? "#101014" : "#f4f6f9" }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            paddingHorizontal: width * 0.05,
            paddingVertical: width * 0.08,
            alignItems: "center"
          }}
        >
          {/* Top Text Group */}
          <View style={{ alignItems: "center", marginBottom: 30 }}>
            <Text
              style={{
                fontSize: 26,
                fontWeight: "800",
                color: isDark ? "#fff" : "#000",
                marginBottom: 10,
                letterSpacing: -0.5,
              }}
            >
              ShopKeeper
            </Text>
            <Text
              style={{
                fontSize: 22,
                fontWeight: "700",
                color: isDark ? "#fff" : "#000",
                marginBottom: 6,
              }}
            >
              Welcome Back
            </Text>
            <Text
              style={{
                fontSize: 15,
                color: isDark ? "#a1a1aa" : "#4b5563",
              }}
            >
              Sign in to continue
            </Text>
          </View>

          {/* White Card Layout */}
          <View
            style={{
              backgroundColor: isDark ? "#1c1c1e" : "#ffffff",
              borderRadius: 12,
              padding: 24,
              width: "100%",
              maxWidth: 400,
              shadowColor: "#000",
              shadowOpacity: isDark ? 0.3 : 0.05,
              shadowRadius: 15,
              shadowOffset: { width: 0, height: 4 },
              elevation: 4,
              borderWidth: isDark ? 1 : 1,
              borderColor: isDark ? "#2c2c2e" : "#eaeaea"
            }}
          >
            {/* Email Field */}
            <View style={{ marginBottom: 16 }}>
              <Text style={{ fontSize: 11, fontFamily: "monospace", fontWeight: "700", color: isDark ? "#d1d5db" : "#374151", letterSpacing: 1.5, marginBottom: 8, textTransform: "uppercase" }}>
                Email Address
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: isDark ? "#2c2c2e" : "#f8fafc", borderRadius: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: isDark ? "#3f3f46" : "#e2e8f0" }}>
                <Ionicons name="mail-outline" size={20} color={isDark ? "#9ca3af" : "#4b5563"} style={{ marginRight: 10 }} />
                <TextInput
                  placeholder="shop@keeper.com"
                  placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                  value={email}
                  onChangeText={setEmail}
                  style={{ flex: 1, paddingVertical: 14, fontSize: 16, color: isDark ? "#fff" : "#000" }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
            </View>

            {/* Password Field */}
            <View style={{ marginBottom: 24 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginBottom: 8, alignItems: "center" }}>
                <Text style={{ fontSize: 11, fontFamily: "monospace", fontWeight: "700", color: isDark ? "#d1d5db" : "#374151", letterSpacing: 1.5, textTransform: "uppercase" }}>
                  Password
                </Text>
                <Text style={{ fontSize: 12, fontFamily: "monospace", fontWeight: "600", color: isDark ? "#64748b" : "#475569" }}>
                  Forgot Password?
                </Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: isDark ? "#2c2c2e" : "#f8fafc", borderRadius: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: isDark ? "#3f3f46" : "#e2e8f0" }}>
                <Ionicons name="lock-closed-outline" size={20} color={isDark ? "#9ca3af" : "#4b5563"} style={{ marginRight: 10 }} />
                <TextInput
                  placeholder="••••••••"
                  placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                  value={password}
                  onChangeText={setPassword}
                  style={{ flex: 1, paddingVertical: 14, fontSize: 16, color: isDark ? "#fff" : "#000", letterSpacing: password ? 3 : 0 }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 4 }}>
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={isDark ? "#9ca3af" : "#4b5563"} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Sign In Button */}
            <TouchableOpacity
              style={{
                backgroundColor: isDark ? "#00A6CB" : "#000000",
                borderRadius: 8,
                paddingVertical: 16,
                alignItems: "center",
                marginBottom: 24,
                opacity: loading ? 0.7 : 1,
              }}
              onPress={handleSignIn}
              disabled={loading}
              activeOpacity={0.8}
            >
              <Text style={{ color: "#fff", fontWeight: "700", fontSize: 16 }}>
                {loading ? "Signing In..." : "Sign In"}
              </Text>
            </TouchableOpacity>

            {/* Divider */}
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 20 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: isDark ? "#3f3f46" : "#e5e7eb" }} />
              <Text style={{ marginHorizontal: 12, fontSize: 12, color: isDark ? "#9ca3af" : "#6b7280", letterSpacing: 0.5, textTransform: "uppercase" }}>
                Or Continue With
              </Text>
              <View style={{ flex: 1, height: 1, backgroundColor: isDark ? "#3f3f46" : "#e5e7eb" }} />
            </View>

            {/* Social Buttons */}
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "transparent",
                  borderWidth: 1,
                  borderColor: isDark ? "#3f3f46" : "#d1d5db",
                  borderRadius: 8,
                  paddingVertical: 12,
                  marginRight: 8,
                }}
              >
                <Ionicons name="logo-google" size={18} color={isDark ? "#fff" : "#4285F4"} style={{ marginRight: 8 }} />
                <Text style={{ fontSize: 14, color: isDark ? "#fff" : "#374151", fontWeight: "500" }}>Google</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: "transparent",
                  borderWidth: 1,
                  borderColor: isDark ? "#3f3f46" : "#d1d5db",
                  borderRadius: 8,
                  paddingVertical: 12,
                  marginLeft: 8,
                }}
              >
                <Ionicons name="apps" size={18} color={isDark ? "#fff" : "#475569"} style={{ marginRight: 8 }} />
                <Text style={{ fontSize: 14, color: isDark ? "#fff" : "#374151", fontWeight: "500" }}>Apple</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Footer Outside Card */}
          <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 30 }}>
            <Text style={{ color: isDark ? "#a1a1aa" : "#4b5563", fontSize: 14 }}>
              Don't have an account?{" "}
            </Text>
            <TouchableOpacity onPress={() => router.push("/signup")} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={{ fontWeight: "700", color: isDark ? "#fff" : "#000", fontSize: 14 }}>
                Sign Up
              </Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>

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