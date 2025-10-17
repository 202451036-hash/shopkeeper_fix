import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

const Profile = () => {
  const { width } = Dimensions.get("window");
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const colors = {
    background: isDark ? "#09090b" : "#f8fafc",
    card: isDark ? "#23232a" : "#fff",
    text: isDark ? "#f3f4f6" : "#1e293b",
    subtext: isDark ? "#a1a1aa" : "#64748b",
    border: isDark ? "#3f3f46" : "#e5e7eb",
    accent: isDark ? "#fff" : "#000",
    button: isDark ? "#fff" : "#000",
    buttonText: isDark ? "#18181b" : "#fff",
  };

  const BACKEND_URL =
    Constants.expoConfig.extra.BACKEND_URL || process.env.BACKEND_URL;

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasImagePermission, setHasImagePermission] = useState(false);

  // Request permissions on mount
  useEffect(() => {
    (async () => {
      try {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        setHasImagePermission(status === "granted");
      } catch (err) {
        console.warn("Image permission error:", err);
      }
    })();
  }, []);

  // Pick Image (avatar)
  const handlePickImage = async () => {
    if (!hasImagePermission) {
      Alert.alert("Permission required", "Permission to access photos is required");
      return;
    }
    try {
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      const canceled = pickerResult.hasOwnProperty("cancelled")
        ? pickerResult.cancelled
        : pickerResult.hasOwnProperty("canceled")
        ? pickerResult.canceled
        : false;
      const uri = pickerResult.uri || (pickerResult.assets && pickerResult.assets[0] && pickerResult.assets[0].uri);
      if (!canceled && uri) {
        setUser((prev) => ({ ...prev, avatar: uri }));
      }
    } catch (err) {
      console.error("Pick avatar error:", err);
    }
  };

  // Pick UPI QR image
  const handlePickUpiQr = async () => {
    if (!hasImagePermission) {
      Alert.alert("Permission required", "Permission to access photos is required");
      return;
    }
    try {
      const pickerResult = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });
      const canceled = pickerResult.hasOwnProperty("cancelled")
        ? pickerResult.cancelled
        : pickerResult.hasOwnProperty("canceled")
        ? pickerResult.canceled
        : false;
      const uri = pickerResult.uri || (pickerResult.assets && pickerResult.assets[0] && pickerResult.assets[0].uri);
      if (!canceled && uri) {
        setUser((prev) => ({ ...prev, upi_qr: uri }));
      }
    } catch (err) {
      console.error("Pick upi qr error:", err);
    }
  };

  // Save Profile
  const handleSave = async () => {
    setSaving(true);
    try {
      const userId = await AsyncStorage.getItem("userId");
      const token = await AsyncStorage.getItem("token");
      if (!userId) throw new Error("User ID not found");
      if (!token) throw new Error("Authentication token not found");

      const formData = new FormData();
      formData.append("name", user?.name ?? "");
      formData.append("phone", user?.phone ?? "");
      formData.append("address", user?.address ?? "");
      // UPI ID (if present)
      if (user?.upi_id !== undefined) formData.append("upi_id", user.upi_id || "");
      // latitude & longitude if available
      if (user?.latitude) formData.append("latitude", String(user.latitude));
      if (user?.longitude) formData.append("longitude", String(user.longitude));
      // expo_push_token if present on user object
      if (user?.expo_push_token) formData.append("expo_push_token", user.expo_push_token);

      if (user?.avatar && !user.avatar.startsWith("http")) {
        const filename = user.avatar.split("/").pop();
        const match = /\.(\w+)$/.exec(filename ?? "");
        const type = match ? `image/${match[1]}` : `image`;
        formData.append("img", {
          uri: user.avatar,
          name: filename,
          type,
        });
      }

      if (user?.upi_qr && !String(user.upi_qr).startsWith("http")) {
        const filename = user.upi_qr.split("/").pop();
        const match = /\.(\w+)$/.exec(filename ?? "");
        const type = match ? `image/${match[1]}` : `image`;
        formData.append("upi_qr", {
          uri: user.upi_qr,
          name: filename,
          type,
        });
      }

      // Important: Do NOT set Content-Type header for multipart in React Native
      const res = await fetch(`${BACKEND_URL}/api/shopkeeper/profile/${userId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => null);
        console.error("Profile update failed:", res.status, text);
        throw new Error("Failed to update profile");
      }

      const data = await res.json().catch(() => null);
      Alert.alert("Success", "Profile updated successfully!");
      // refresh local user from API response if returned
      if (data && data.user) {
        const u = data.user;
        setUser({
          ...u,
          name: u.name || "",
          email: u.email || "",
          avatar: u.img || u.avatar || user?.avatar || "https://randomuser.me/api/portraits/men/32.jpg",
          phone: u.phone || "",
          address: u.address || "",
          upi_id: u.upi_id || "",
          upi_qr: u.upi_qr || user?.upi_qr || "",
          latitude: u.latitude || user?.latitude,
          longitude: u.longitude || user?.longitude,
          expo_push_token: u.expo_push_token || user?.expo_push_token,
        });
      }
    } catch (err) {
      console.error("Save profile error:", err);
      Alert.alert("Error", err.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  // Fetch Profile
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const userId = await AsyncStorage.getItem("userId");
        const token = await AsyncStorage.getItem("token");
        if (!userId || !token) {
          router.replace("/signin");
          return;
        }

        const res = await fetch(
          `${BACKEND_URL}/api/shopkeeper/profile/${userId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        if (!res.ok) throw new Error("Failed to fetch profile");

        const data = await res.json();
        console.log("Profile API Response:", data); // Debug log
        const userData = data.user || data || {}; // Handle different response structures
        setUser({
          ...userData,
          name: userData.name || "",
          email: userData.email || "",
          avatar:
            userData.img || userData.avatar || "https://randomuser.me/api/portraits/men/32.jpg",
          phone: userData.phone || "",
          address: userData.address || "",
          upi_id: userData.upi_id || "",
          upi_qr: userData.upi_qr || "",
          latitude: userData.latitude || null,
          longitude: userData.longitude || null,
          expo_push_token: userData.expo_push_token || null,
        });
      } catch (err) {
        console.error("Profile fetch error:", err);
        Alert.alert("Error", err.message || "Failed to load profile");
        // Set default user data if API fails
        setUser({
          name: "",
          email: "",
          avatar: "https://randomuser.me/api/portraits/men/32.jpg",
          phone: "",
          address: "",
          upi_id: "",
          upi_qr: "",
        });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [BACKEND_URL, router]);

  // Optionally allow user to update location quickly
  const handleUpdateLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission required", "Location permission is required to set coordinates");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = loc.coords;
      setUser((prev) => ({ ...prev, latitude, longitude }));
      Alert.alert("Location set", `Lat: ${latitude.toFixed(4)}, Lon: ${longitude.toFixed(4)}`);
    } catch (err) {
      console.error("Set location error:", err);
      Alert.alert("Error", "Unable to fetch location");
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={{ color: colors.text, marginTop: 16 }}>
          Loading profile...
        </Text>
      </SafeAreaView>
    );
  }

  const userData = user || {
    name: "",
    email: "",
    avatar: "https://randomuser.me/api/portraits/men/32.jpg",
    phone: "",
    address: "",
    upi_id: "",
    upi_qr: "",
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          flex: 1,
          alignItems: "center",
          paddingTop: width * 0.08,
          paddingHorizontal: width * 0.06,
        }}
      >
        {/* Avatar with edit overlay */}
        <TouchableOpacity
          onPress={handlePickImage}
          activeOpacity={0.8}
          style={{ alignSelf: "center" }}
        >
          <Image
            source={{ uri: userData.avatar }}
            style={{
              width: width * 0.28,
              height: width * 0.28,
              borderRadius: width * 0.14,
              marginTop: 40,
              marginBottom: width * 0.03,
              borderWidth: 3,
              borderColor: colors.accent,
              backgroundColor: colors.card,
            }}
          />
          <View
            style={{
              position: "absolute",
              bottom: 10,
              right: 10,
              backgroundColor: colors.accent,
              borderRadius: 20,
              padding: 6,
              borderWidth: 2,
              borderColor: colors.background,
            }}
          >
            <Text
              style={{
                color: colors.buttonText,
                fontWeight: "bold",
                fontSize: 16,
              }}
            >
              ✎
            </Text>
          </View>
        </TouchableOpacity>

        {/* Editable Fields */}
        <TextInput
          value={userData.name}
          onChangeText={(name) => setUser({ ...userData, name })}
          placeholder="Full Name"
          placeholderTextColor={colors.subtext}
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 12,
            width: "100%",
            marginBottom: 12,
            fontSize: width * 0.045,
            color: colors.text,
            backgroundColor: colors.card,
          }}
        />

        <TextInput
          value={userData.email}
          editable={false}
          placeholder="Email"
          placeholderTextColor={colors.subtext}
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 12,
            width: "100%",
            marginBottom: 12,
            fontSize: width * 0.045,
            color: colors.subtext,
            backgroundColor: isDark ? "#2a2a2e" : "#f1f5f9",
          }}
        />

        <TextInput
          value={userData.phone}
          onChangeText={(phone) => setUser({ ...userData, phone })}
          placeholder="Phone Number"
          placeholderTextColor={colors.subtext}
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 12,
            width: "100%",
            marginBottom: 12,
            fontSize: width * 0.045,
            color: colors.text,
            backgroundColor: colors.card,
          }}
        />

        <TextInput
          value={userData.address}
          onChangeText={(address) => setUser({ ...userData, address })}
          placeholder="Address"
          placeholderTextColor={colors.subtext}
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 12,
            width: "100%",
            marginBottom: 12,
            fontSize: width * 0.045,
            color: colors.text,
            backgroundColor: colors.card,
          }}
          multiline
        />

        {/* UPI ID */}
        <TextInput
          value={userData.upi_id}
          onChangeText={(upi_id) => setUser({ ...userData, upi_id })}
          placeholder="UPI ID (optional)"
          placeholderTextColor={colors.subtext}
          style={{
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 14,
            padding: 12,
            width: "100%",
            marginBottom: 12,
            fontSize: width * 0.045,
            color: colors.text,
            backgroundColor: colors.card,
          }}
        />

        {/* UPI QR picker + preview */}
        <View style={{ width: "100%", marginBottom: 12, alignItems: "center" }}>
          <TouchableOpacity onPress={handlePickUpiQr} style={{ width: "100%", alignItems: "center" }}>
            <View style={{ flexDirection: "row", width: "100%", gap: 12, alignItems: "center" }}>
              <View style={{ flex: 1, padding: 12, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.subtext }}>UPI QR</Text>
              </View>
              {userData.upi_qr ? (
                <Image source={{ uri: userData.upi_qr }} style={{ width: 56, height: 56, borderRadius: 8 }} />
              ) : null}
            </View>
          </TouchableOpacity>
        </View>

        {/* Optional: Update coordinates quickly */}
        <TouchableOpacity
          onPress={handleUpdateLocation}
          style={{
            marginBottom: 12,
            alignSelf: "flex-start",
            paddingVertical: 8,
            paddingHorizontal: 12,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.card,
          }}
        >
          <Text style={{ color: colors.subtext }}>Use current location</Text>
        </TouchableOpacity>

        {/* Save Button */}
        <TouchableOpacity
          style={{
            marginTop: 10,
            backgroundColor: colors.button,
            borderRadius: 14,
            paddingVertical: 14,
            paddingHorizontal: 40,
            alignItems: "center",
            opacity: saving ? 0.7 : 1,
            width: "100%",
          }}
          activeOpacity={0.85}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.buttonText} />
          ) : (
            <Text
              style={{
                color: colors.buttonText,
                fontWeight: "700",
                fontSize: width * 0.045,
              }}
            >
              Save Changes
            </Text>
          )}
        </TouchableOpacity>

        {/* Logout Button */}
        <TouchableOpacity
          style={{
            marginTop: width * 0.04,
            backgroundColor: "#b91c1c",
            borderRadius: 14,
            paddingVertical: 14,
            paddingHorizontal: 40,
            alignItems: "center",
            width: "100%",
          }}
          activeOpacity={0.85}
          onPress={async () => {
            try {
              await AsyncStorage.removeItem("token");
              await AsyncStorage.removeItem("userId");
              await AsyncStorage.removeItem("shopId");
              router.replace("/signin");
            } catch (error) {
              console.error("Logout error:", error);
              router.replace("/signin");
            }
          }}
        >
          <Text
            style={{
              color: "#fff",
              fontWeight: "700",
              fontSize: width * 0.045,
            }}
          >
            Logout
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

export default Profile;
