import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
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

  // Pick Image
  const handlePickImage = async () => {
    const permissionResult =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert(
        "Permission required",
        "Permission to access camera roll is required!"
      );
      return;
    }

    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!pickerResult.canceled && pickerResult.assets?.length > 0) {
      setUser({ ...userData, avatar: pickerResult.assets[0].uri });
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
      formData.append("name", userData.name);
      formData.append("phone", userData.phone);
      formData.append("address", userData.address);

      if (userData.avatar && !userData.avatar.startsWith("http")) {
        const filename = userData.avatar.split("/").pop();
        const match = /\.(\w+)$/.exec(filename ?? "");
        const type = match ? `image/${match[1]}` : `image`;
        formData.append("img", {
          uri: userData.avatar,
          name: filename,
          type,
        });
      }

      const res = await fetch(
        `${BACKEND_URL}/api/shopkeeper/profile/${userId}`,
        {
          method: "PUT",
          headers: { 
            "Content-Type": "multipart/form-data",
            "Authorization": `Bearer ${token}`
          },
          body: formData,
        }
      );

      if (!res.ok) throw new Error("Failed to update profile");
      Alert.alert("Success", "Profile updated successfully!");
    } catch (err) {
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
              "Authorization": `Bearer ${token}`
            }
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
        });
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [BACKEND_URL, router]);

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

  // Ensure user object exists with default values
  const userData = user || {
    name: "",
    email: "",
    avatar: "https://randomuser.me/api/portraits/men/32.jpg",
    phone: "",
    address: "",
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
            marginBottom: 20,
            fontSize: width * 0.045,
            color: colors.text,
            backgroundColor: colors.card,
          }}
          multiline
        />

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
