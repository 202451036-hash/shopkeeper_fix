import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
    Dimensions,
    Image,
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

export default function SignUp() {
  const { width } = Dimensions.get("window");
  const [showPassword, setShowPassword] = useState(false);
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

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [shopName, setShopName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState(null);
  const [avatar, setAvatar] = useState("");
  const [hasImagePermission, setHasImagePermission] = useState(false);
  const [alert, setAlert] = useState({ visible: false, title: '', message: '', type: 'info', buttons: [] });

  // Get backend URL with fallback
  const BACKEND_URL = Constants.expoConfig?.extra?.BACKEND_URL || 
                      process.env.EXPO_PUBLIC_BACKEND_URL || 
                      'https://nexbackend.onrender.com';

  const showAlert = (title, message, type = 'info', buttons = [{ text: 'OK', style: 'primary' }]) => {
    setAlert({ visible: true, title, message, type, buttons });
  };

  const closeAlert = () => {
    setAlert({ visible: false, title: '', message: '', type: 'info', buttons: [] });
  };

  const handleGoogleSignUp = () => {
    showAlert("Coming Soon", "Google Sign Up is currently being implemented.", "info");
  };

  // Fetch user's location on mount
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          showAlert(
            "Location Permission Required",
            "Location permission is required to set your shop location. You can still sign up and set your location manually.",
            "warning",
            [
              { text: "Continue", style: "primary" },
              {
                text: "Grant Permission",
                onPress: () => {
                  Location.requestForegroundPermissionsAsync().then(
                    ({ status }) => {
                      if (status === "granted") {
                        Location.getCurrentPositionAsync({})
                          .then((loc) => {
                            const { latitude, longitude } = loc.coords;
                            setLocation({ latitude, longitude });
                          })
                          .catch(() => {});
                      }
                    }
                  );
                },
              },
            ]
          );
          return;
        }

        const loc = await Location.getCurrentPositionAsync({});
        const { latitude, longitude } = loc.coords;

        // Reverse geocode to get human-readable address
        const geocode = await Location.reverseGeocodeAsync({
          latitude,
          longitude,
        });
        let humanAddress = "";
        if (geocode.length > 0) {
          const place = geocode[0];
          // Build clean address string by filtering out empty values
          const addressParts = [
            place.name,
            place.street,
            place.city,
            place.region,
            place.postalCode,
            place.country,
          ].filter((part) => part && part.trim().length > 0);

          humanAddress = addressParts.join(", ");
        }

        setLocation({ latitude, longitude });
        setAddress(humanAddress); // Set the live human-readable address automatically
      } catch (error) {
        showAlert(
          "Location Error",
          "Unable to fetch your location automatically. Please enter your address manually.",
          "warning"
        );
      }
    })();
  }, []);

  // Request image permission on mount
  useEffect(() => {
    (async () => {
      try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setHasImagePermission(status === "granted");
      } catch (err) {
        // Image permission error
      }
    })();
  }, []);

  const pickImageForSignup = async () => {
    if (!hasImagePermission) {
      showAlert("Permission Required", "Please allow photo library access in settings", "warning");
      return;
    }
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });
      const canceled = res.canceled || res.cancelled;
      
      if (!canceled) {
        const uri = res.uri || (res.assets && res.assets[0] && res.assets[0].uri);
        if (uri) setAvatar(uri);
      }
    } catch (err) {
      // Pick image error
    }
  };

  const handleSignUp = async () => {
    if (!name || !email || !phone || !shopName || !address || !password) {
      showAlert("Missing Information", "Please fill in all fields", "warning");
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      showAlert("Invalid Email", "Please enter a valid email address", "error");
      return;
    }

    // Validate password strength
    if (password.length < 6) {
      showAlert("Weak Password", "Password must be at least 6 characters long", "warning");
      return;
    }

    setLoading(true);
    try {
      logger.log("Signup attempt - Backend URL:", BACKEND_URL);
      const signupUrl = `${BACKEND_URL}/api/shopkeeper/signup`;
      
      const hasImage = avatar && !avatar.startsWith("http");
      let response;
      
      if (hasImage) {
        // Use FormData for image upload
        const form = new FormData();
        form.append("name", name.trim());
        form.append("email", email.trim().toLowerCase());
        form.append("password", password.trim());
        form.append("phone", phone.trim());
        form.append("address", address.trim());
        form.append("shop_name", shopName.trim());
        
        if (location?.latitude) form.append("latitude", String(location.latitude));
        if (location?.longitude) form.append("longitude", String(location.longitude));
        
        const filename = avatar.split("/").pop();
        const match = /\.(\w+)$/.exec(filename ?? "");
        const type = match ? `image/${match[1]}` : `image`;
        form.append("img", { uri: avatar, name: filename, type });
        
        response = await fetch(signupUrl, {
          method: "POST",
          body: form,
        });
      } else {
        // Use JSON when no image - more reliable
        const payload = {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password: password.trim(),
          phone: phone.trim(),
          address: address.trim(),
          shop_name: shopName.trim(),
          latitude: location?.latitude || null,
          longitude: location?.longitude || null,
        };
        
        response = await fetch(signupUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = await response.json();
      logger.log("Signup response status:", response.status);
      logger.log("Signup response data:", JSON.stringify(data));

      if (response.ok && data?.token) {
        // Store token securely using SecureStore
        await SecureStore.setItemAsync("shopkeeperToken", String(data.token));
        // Store non-sensitive user IDs in AsyncStorage
        if (data.user?.id) {
          await AsyncStorage.setItem("shopkeeperId", String(data.user.id));
          await AsyncStorage.setItem("userId", String(data.user.id));
          await AsyncStorage.setItem("shopId", String(data.user.id));
        }
        
        showAlert("Account Created!", "Welcome to NexKirana! Now let's set up your shop scale to get started.", "success", [
          { 
            text: "Continue Setup", 
            style: 'primary',
            onPress: () => router.replace("/scale-selection")
          }
        ]);
      } else {
        const errorMessage = data?.message || "Failed to create account";
        showAlert("Signup Failed", errorMessage, "error");
      }
    } catch (error) {
      logger.error("Signup error:", error);
      
      if (error.message === "Network request failed") {
        showAlert(
          "Connection Error", 
          "Unable to connect to server. Please check your internet connection and try again.", 
          "error",
          [
            { text: "Retry", style: 'primary', onPress: handleSignUp },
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
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View
          style={{
            justifyContent: "center",
            paddingHorizontal: width * 0.06,
            paddingVertical: width * 0.08,
          }}
        >
          {/* Title */}
          <Text
            style={{
              marginTop: 40,
              fontSize: width * 0.09,
              fontWeight: "800",
              color: colors.heading,
              textAlign: "center",
              marginBottom: width * 0.04,
              letterSpacing: -0.8,
            }}
          >
            Welcome
          </Text>

          {/* Avatar picker + preview */}
          <View style={{ alignItems: "center", marginBottom: 8 }}>
            <TouchableOpacity onPress={pickImageForSignup} style={{ alignItems: "center" }}>
              <View
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                  overflow: "hidden",
                  backgroundColor: colors.card,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 6,
                  borderWidth: 1,
                  borderColor: colors.border,
                  shadowColor: colors.shadow,
                  shadowOpacity: isDark ? 0.22 : 0.08,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 2 },
                }}
              >
                {avatar ? (
                  <Image source={{ uri: avatar }} style={{ width: 100, height: 100 }} />
                ) : (
                  <Ionicons name="camera" size={36} color={colors.subtext} />
                )}
              </View>
            </TouchableOpacity>
            <Text style={{ color: colors.subtext, fontSize: width * 0.034, marginTop: 4 }}>
              upload a profile photo
            </Text>
          </View>

          {/* Heading */}
          <Text
            style={{
              fontSize: Math.min(Math.max(width * 0.06, 20), 28),
              fontWeight: "700",
              color: colors.text,
              textAlign: "center",
              marginBottom: width * 0.05,
              letterSpacing: -0.5,
            }}
          >
            Create Account
          </Text>

          {/* Input Fields */}
          {[
            { placeholder: "Full Name", value: name, setter: setName },
            { placeholder: "Email Address", value: email, setter: setEmail, keyboard: "email-address" },
            { placeholder: "Phone Number", value: phone, setter: setPhone, keyboard: "phone-pad" },
            { placeholder: "Shop Name", value: shopName, setter: setShopName },
            { placeholder: "Address", value: address, setter: setAddress, multiline: true },
          ].map((field, idx) => (
            <TextInput
              key={idx}
              placeholder={field.placeholder}
              placeholderTextColor={colors.placeholder}
              value={field.value}
              onChangeText={field.setter}
              keyboardType={field.keyboard || "default"}
              multiline={field.multiline || false}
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
            />
          ))}

          {/* Password Field */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderWidth: 1.5,
              borderRadius: 18,
              paddingHorizontal: 12,
              marginBottom: 20,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.18 : 0.08,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 2,
            }}
          >
            <TextInput
              placeholder="Password"
              placeholderTextColor={colors.placeholder}
              value={password}
              onChangeText={setPassword}
              style={{
                flex: 1,
                paddingVertical: 16,
                fontSize: width * 0.048,
                color: colors.text,
              }}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
              <Ionicons
                name={showPassword ? "eye-off" : "eye"}
                size={22}
                color={colors.subtext}
              />
            </TouchableOpacity>
          </View>

          {/* Sign Up Button */}
          <TouchableOpacity
            style={{
              paddingVertical: 16,
              borderRadius: 18,
              backgroundColor: colors.button,
              marginBottom: 0,
              alignItems: "center",
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.22 : 0.12,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 2 },
              elevation: 3,
              opacity: loading ? 0.7 : 1,
              width: "100%",
            }}
            onPress={handleSignUp}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Text
              style={{
                color: colors.buttonText,
                textAlign: "center",
                fontWeight: "700",
                fontSize: width * 0.05,
                letterSpacing: 0.5,
              }}
            >
              {loading ? "Signing Up..." : "Sign Up"}
            </Text>
          </TouchableOpacity>

          {/* OR Divider and Google Sign Up */}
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
              width: "100%",
            }}
            onPress={handleGoogleSignUp}
            activeOpacity={0.85}
          >
            <Ionicons name="logo-google" size={22} color={colors.text} style={{ marginRight: 10 }} />
            <Text
              style={{
                color: colors.text,
                textAlign: "center",
                fontWeight: "700",
                fontSize: width * 0.05,
                letterSpacing: 0.5,
              }}
            >
              Sign up with Google
            </Text>
          </TouchableOpacity>

          {/* Sign In Redirect */}
          <TouchableOpacity onPress={() => router.push("/signin")} activeOpacity={0.7}>
            <Text
              style={{
                color: colors.subtext,
                textAlign: "center",
                marginTop: 20,
                fontSize: width * 0.045,
              }}
            >
              Already have an account?{" "}
              <Text
                style={{
                  fontWeight: "700",
                  color: colors.accent,
                  textDecorationLine: "underline",
                }}
              >
                Sign In
              </Text>
            </Text>
          </TouchableOpacity>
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
          © {new Date().getFullYear()} NexKirana. All rights reserved.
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
        message="Creating your account..." 
      />
    </SafeAreaView>
  );
}