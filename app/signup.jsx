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
  const [agreedToTerms, setAgreedToTerms] = useState(false);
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
    if (!name || !email || !shopName || !password) {
      showAlert("Missing Information", "Please fill in all fields", "warning");
      return;
    }
    if (!agreedToTerms) {
      showAlert("Terms & Conditions", "You must agree to the Terms & Conditions and Privacy Policy to continue.", "warning");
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
        form.append("phone", "0000000000");
        form.append("address", "Not provided");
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
          phone: "0000000000",
          address: "Not provided",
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
            paddingVertical: width * 0.06,
          }}
        >
          {/* Top Logo */}
          <Text
            style={{
              fontSize: 22,
              fontWeight: "800",
              color: isDark ? "#fff" : "#000",
              textAlign: "center",
              marginBottom: 40,
              letterSpacing: -0.5,
            }}
          >
            ShopKeeper
          </Text>

          {/* Header Text */}
          <View style={{ marginBottom: 24 }}>
            <Text
              style={{
                fontSize: 28,
                fontWeight: "700",
                color: isDark ? "#fff" : "#000",
                marginBottom: 8,
              }}
            >
              Create Account
            </Text>
            <Text
              style={{
                fontSize: 16,
                color: isDark ? "#a1a1aa" : "#4b5563",
              }}
            >
              Start managing your store today
            </Text>
          </View>

          {/* Form Stack Card */}
          <View
            style={{
              backgroundColor: isDark ? "#1c1c1e" : "#ffffff",
              borderRadius: 12,
              borderWidth: 1,
              borderColor: isDark ? "#2c2c2e" : "#eaeaea",
              overflow: "hidden",
              marginBottom: 20,
              shadowColor: "#000",
              shadowOpacity: isDark ? 0.2 : 0.03,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 2 },
              elevation: 2,
            }}
          >
            {[
              { label: "Full Name", placeholder: "John Doe", value: name, setter: setName },
              { label: "Shop Name", placeholder: "Artisan Goods Co.", value: shopName, setter: setShopName },
              { label: "Email Address", placeholder: "admin@shopkeeper.com", value: email, setter: setEmail, keyboard: "email-address", autoCapitalize: "none" },
            ].map((field, idx) => (
              <View
                key={idx}
                style={{
                  paddingHorizontal: 20,
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderBottomColor: isDark ? "#2c2c2e" : "#f0f0f0",
                }}
              >
                <Text style={{ fontSize: 11, fontFamily: "monospace", fontWeight: "700", color: isDark ? "#d1d5db" : "#374151", marginBottom: 4, letterSpacing: 1.5, textTransform: "uppercase" }}>
                  {field.label}
                </Text>
                <TextInput
                  placeholder={field.placeholder}
                  placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                  value={field.value}
                  onChangeText={field.setter}
                  style={{ fontSize: 16, color: isDark ? "#fff" : "#000", paddingVertical: 4, minHeight: field.multiline ? 40 : 'auto' }}
                  keyboardType={field.keyboard || "default"}
                  autoCapitalize={field.autoCapitalize || "words"}
                  multiline={field.multiline || false}
                />
              </View>
            ))}

            {/* Password Field */}
            <View
              style={{
                paddingHorizontal: 20,
                paddingVertical: 14,
                flexDirection: "row",
                alignItems: "center",
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontFamily: "monospace", fontWeight: "700", color: isDark ? "#d1d5db" : "#374151", marginBottom: 4, letterSpacing: 1.5, textTransform: "uppercase" }}>
                  Password
                </Text>
                <TextInput
                  placeholder="••••••••"
                  placeholderTextColor={isDark ? "#6b7280" : "#9ca3af"}
                  value={password}
                  onChangeText={setPassword}
                  style={{ fontSize: 16, color: isDark ? "#fff" : "#000", paddingVertical: 4, letterSpacing: password ? 3 : 0 }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
              </View>
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={{ padding: 4 }}>
                <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={22} color={isDark ? "#9ca3af" : "#4b5563"} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Checkbox Terms */}
          <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 24, paddingHorizontal: 4 }}>
            <TouchableOpacity 
              onPress={() => setAgreedToTerms(!agreedToTerms)}
              style={{
                width: 20,
                height: 20,
                borderRadius: 4,
                borderWidth: 1.5,
                borderColor: agreedToTerms ? (isDark ? "#fff" : "#000") : (isDark ? "#4b5563" : "#d1d5db"),
                backgroundColor: agreedToTerms ? (isDark ? "#fff" : "#000") : "transparent",
                justifyContent: "center",
                alignItems: "center",
                marginRight: 10,
              }}
            >
              {agreedToTerms && <Ionicons name="checkmark" size={14} color={isDark ? "#000" : "#fff"} />}
            </TouchableOpacity>
            <Text style={{ flex: 1, fontSize: 14, color: isDark ? "#d1d5db" : "#374151" }}>
              I agree to the <Text style={{ fontWeight: "700" }}>Terms & Conditions</Text> and <Text style={{ fontWeight: "700" }}>Privacy Policy</Text>.
            </Text>
          </View>

          {/* Create Account Button */}
          <TouchableOpacity
            style={{
              backgroundColor: isDark ? "#00A6CB" : "#000000",
              borderRadius: 8,
              paddingVertical: 16,
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              marginBottom: 30,
              opacity: loading ? 0.7 : 1,
            }}
            onPress={handleSignUp}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={{ color: "#fff", fontWeight: "700", fontSize: 18, marginRight: 8 }}>
              {loading ? "Creating Account..." : "Create Account"}
            </Text>
            {!loading && <Ionicons name="arrow-forward" size={20} color="#fff" />}
          </TouchableOpacity>

          {/* Sign In Redirect */}
          <View style={{ flexDirection: "row", justifyContent: "center", marginBottom: 40 }}>
            <Text style={{ color: isDark ? "#a1a1aa" : "#4b5563", fontSize: 15 }}>
              Already have an account?{" "}
            </Text>
            <TouchableOpacity onPress={() => router.push("/signin")} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={{ fontWeight: "800", color: isDark ? "#fff" : "#000", fontSize: 15 }}>
                Sign In
              </Text>
            </TouchableOpacity>
          </View>

          {/* Decorative Bottom Icons */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-around",
              alignItems: "center",
              backgroundColor: isDark ? "#1c1c1e" : "#f3f4f6",
              borderRadius: 16,
              paddingVertical: 20,
              paddingHorizontal: 10,
              marginBottom: 20,
            }}
          >
            <Ionicons name="cube-outline" size={32} color={isDark ? "#3f3f46" : "#9ca3af"} />
            <Ionicons name="calculator-outline" size={32} color={isDark ? "#3f3f46" : "#9ca3af"} />
            <Ionicons name="analytics-outline" size={32} color={isDark ? "#3f3f46" : "#9ca3af"} />
            <Ionicons name="cube-outline" size={32} color={isDark ? "#3f3f46" : "#9ca3af"} />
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
        message="Creating your account..." 
      />
    </SafeAreaView>
  );
}