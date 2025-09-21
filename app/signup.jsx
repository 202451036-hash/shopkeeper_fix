import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Location from "expo-location";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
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
import { SafeAreaView } from "react-native-safe-area-context";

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

  const BACKEND_URL = Constants.expoConfig.extra.BACKEND_URL;

  // Fetch user's location on mount
useEffect(() => {
  (async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Location Permission Required", 
          "Location permission is required to set your shop location. You can still sign up and set your location manually.",
          [
            { text: "Continue", style: "default" },
            { text: "Grant Permission", style: "default", onPress: () => {
              // Try to request permission again
              Location.requestForegroundPermissionsAsync().then(({ status }) => {
                if (status === "granted") {
                  // Retry location fetch
                  Location.getCurrentPositionAsync({}).then((loc) => {
                    const { latitude, longitude } = loc.coords;
                    setLocation({ latitude, longitude });
                  }).catch(console.error);
                }
              });
            }}
          ]
        );
        return;
      }

      const loc = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = loc.coords;

      // Reverse geocode to get human-readable address
      const geocode = await Location.reverseGeocodeAsync({ latitude, longitude });
      let humanAddress = "";
      if (geocode.length > 0) {
        const place = geocode[0];
        humanAddress = `${place.name || ""} ${place.street || ""}, ${place.city || ""}, ${place.region || ""}, ${place.postalCode || ""}, ${place.country || ""}`;
      }

      setLocation({ latitude, longitude });
      setAddress(humanAddress); // Set the address field automatically
    } catch (error) {
      console.error("Location error:", error);
      Alert.alert(
        "Location Error", 
        "Unable to fetch your location automatically. Please enter your address manually.",
        [{ text: "OK", style: "default" }]
      );
    }
  })();
}, []);

  const handleSignUp = async () => {
    if (!name || !email || !phone || !shopName || !address || !password) {
      Alert.alert("Please fill all fields");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/shopkeeper/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          phone,
          address,
          shop_name: shopName,
          latitude: location?.latitude,
          longitude: location?.longitude,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        await AsyncStorage.setItem("token", String(data.token));
        if (data.user && data.user.id) {
          await AsyncStorage.setItem("userId", String(data.user.id));
          await AsyncStorage.setItem("shopId", String(data.user.id));
        }
        Alert.alert("Success", "Account created!");
        router.replace("/(tabs)/orders");
      } else {
        Alert.alert("Signup Failed", data.message || "Try again");
      }
    } catch (error) {
      console.error(error);
      Alert.alert(error.message || "Something went wrong");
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
              marginTop: 80,
              fontSize: width * 0.1,
              fontWeight: "800",
              color: colors.heading,
              textAlign: "center",
              marginBottom: width * 0.05,
              letterSpacing: -1,
            }}
          >
            Welcome
          </Text>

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

          {/* Location Status */}
          <Text
            style={{
              textAlign: "center",
              color: colors.subtext,
              marginBottom: 16,
            }}
          >
            {location
              ? `Location captured ✅ (${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)})`
              : "Fetching your location... ⏳"}
          </Text>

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
                fontSize: width * 0.052,
                letterSpacing: 0.5,
              }}
            >
              {loading ? "Signing Up..." : "Sign Up"}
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
    </SafeAreaView>
  );
}
