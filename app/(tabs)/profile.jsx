import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

const Profile = () => {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const zinc = {
    50: '#fafafa',
    100: '#f4f4f5',
    200: '#e4e4e7',
    300: '#d4d4d8',
    400: '#a1a1aa',
    500: '#71717a',
    600: '#52525b',
    700: '#3f3f46',
    800: '#27272a',
    900: '#18181b',
  };

  const BACKEND_URL =
    Constants.expoConfig.extra.BACKEND_URL || process.env.BACKEND_URL;

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasImagePermission, setHasImagePermission] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  // Helpers: derive initials and color from name/email for fallback avatar
  const getInitials = (nameOrEmail) => {
    if (!nameOrEmail) return "";
    const parts = String(nameOrEmail).trim().split(/\s+/);
    if (parts.length === 1) {
      const first = parts[0];
      return first.charAt(0).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  };

  const hashStringToColor = (str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return "#" + "00000".substring(0, 6 - c.length) + c;
  };

  const getGeneratedAvatarUri = (name, email) => {
    const display = name && name.trim().length > 0 ? name : (email || "User");
    const bg = hashStringToColor(email || display).replace('#','');
    // Use ui-avatars service to generate a simple avatar with initials
    const uri = `https://ui-avatars.com/api/?name=${encodeURIComponent(display)}&background=${bg}&color=ffffff&size=256&rounded=true`;
    return uri;
  };

  const resolveAvatarSource = (userObj) => {
    if (!userObj) return { uri: getGeneratedAvatarUri('', '') };
    const a = userObj.avatar || userObj.img || '';
    if (!a || a.trim() === '' || a.includes('randomuser.me')) {
      return { uri: getGeneratedAvatarUri(userObj.name, userObj.email) };
    }
    // If it's a remote URL or a data URI or file URI, use it directly
    if (a.startsWith('http') || a.startsWith('data:') || a.startsWith('file:')) {
      return { uri: a };
    }
    // otherwise fall back to generated avatar
    return { uri: getGeneratedAvatarUri(userObj.name, userObj.email) };
  };

  // live location features removed for shopkeeper

  // Request image permission on mount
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
        ? pickerResult.canceled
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
      const canceled = pickerResult.hasOwnProperty("canceled")
        ? pickerResult.canceled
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
      // If there are no local files to upload, prefer a simple JSON PUT to avoid multipart issues
      const hasLocalAvatar = user?.avatar && !String(user.avatar).startsWith("http") && !String(user.avatar).startsWith("data:");
      const hasLocalUpiQr = user?.upi_qr && !String(user.upi_qr).startsWith("http") && !String(user.upi_qr).startsWith("data:");

      let res;
      const url = `${BACKEND_URL}/api/shopkeeper/profile/${userId}`;
      console.log("Saving profile to", url, "hasLocalAvatar:", hasLocalAvatar, "hasLocalUpiQr:", hasLocalUpiQr);

      if (!hasLocalAvatar && !hasLocalUpiQr) {
        // Send JSON body (simpler, fewer platform issues)
        const payload = {
          name: user?.name ?? "",
          phone: user?.phone ?? "",
          address: user?.address ?? "",
          upi_id: user?.upi_id ?? "",
          latitude: user?.latitude ?? null,
          longitude: user?.longitude ?? null,
          expo_push_token: user?.expo_push_token ?? null,
        };

        res = await fetch(url, {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        });
      } else {
        // Fallback to multipart/form-data only when local files must be uploaded
        const formData = new FormData();
        formData.append("name", user?.name ?? "");
        formData.append("phone", user?.phone ?? "");
        formData.append("address", user?.address ?? "");
        if (user?.upi_id !== undefined) formData.append("upi_id", user.upi_id || "");
        if (user?.latitude !== undefined && user?.latitude !== null) formData.append("latitude", String(user.latitude));
        if (user?.longitude !== undefined && user?.longitude !== null) formData.append("longitude", String(user.longitude));
        if (user?.expo_push_token) formData.append("expo_push_token", user.expo_push_token);

        if (hasLocalAvatar) {
          const filename = String(user.avatar).split("/").pop();
          const match = /\.(\w+)$/.exec(filename ?? "");
          const type = match ? `image/${match[1]}` : `image`;
          formData.append("img", {
            uri: user.avatar,
            name: filename,
            type,
          });
        }

        if (hasLocalUpiQr) {
          const filename = String(user.upi_qr).split("/").pop();
          const match = /\.(\w+)$/.exec(filename ?? "");
          const type = match ? `image/${match[1]}` : `image`;
          formData.append("upi_qr", {
            uri: user.upi_qr,
            name: filename,
            type,
          });
        }

        // Attempt multipart upload; if it fails (network), retry JSON-only PUT as a fallback
        try {
          res = await fetch(url, {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            body: formData,
          });
        } catch (multipartErr) {
          console.warn("Multipart upload failed, attempting JSON fallback:", multipartErr);
          // attempt JSON fallback (images won't be uploaded) and notify user
          try {
            const payload = {
              name: user?.name ?? "",
              phone: user?.phone ?? "",
              address: user?.address ?? "",
              upi_id: user?.upi_id ?? "",
              latitude: user?.latitude ?? null,
              longitude: user?.longitude ?? null,
              expo_push_token: user?.expo_push_token ?? null,
            };
            res = await fetch(url, {
              method: "PUT",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(payload),
            });

            if (res && res.ok) {
              Alert.alert("Partial Success", "Profile saved but images were not uploaded due to a network error. Try again on a stable network or remove images and retry.");
            }
          } catch (jsonErr) {
            console.error("JSON fallback also failed:", jsonErr);
            throw multipartErr; // rethrow original multipart error to be handled below
          }
        }
      }

      if (!res.ok) {
        const text = await res.text().catch(() => null);
        console.error("Profile update failed:", res.status, text);
        throw new Error(`Failed to update profile: ${res.status} ${text || ''}`);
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
          avatar: u.img || u.avatar || user?.avatar || "",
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
      // Provide actionable troubleshooting tips for network failures
      if (err && String(err).toLowerCase().includes('network request failed')) {
        Alert.alert(
          'Network Error',
          'Network request failed.\n\n• Verify `BACKEND_URL` in app config is correct and reachable from the device/emulator.\n• On Android emulator use 10.0.2.2 for host machine localhost.\n• If uploading images, try saving without changing the photo to isolate multipart upload issues.\n\nSee console logs for more details.'
        );
      } else {
        Alert.alert('Error', err.message || 'Failed to update profile');
      }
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
            userData.img || userData.avatar || " https://randomuser.me/api/portraits/men/32.jpg",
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

  // live address controls removed — shopkeeper will set address manually

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, styles.centered, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}>
        <ActivityIndicator size="large" color="#059669" />
        <Text style={[styles.loadingText, { color: isDark ? zinc[100] : zinc[900] }]}>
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
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { textAlign: "center", color: isDark ? zinc[100] : zinc[900] }]}>
            Account Settings
          </Text>
          <Text style={[styles.headerSubtitle, { color: isDark ? zinc[400] : zinc[500] }]}>
            Manage your profile and business information
          </Text>
        </View>

        {/* Profile Card */}
        <View style={[styles.profileCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          {/* Avatar Section */}
          <View style={styles.avatarSection}>
            <TouchableOpacity onPress={handlePickImage} style={styles.avatarContainer}>
              {/* Use resolved avatar source (user image or generated initials avatar) */}
              <Image
                source={resolveAvatarSource(userData)}
                style={styles.avatar}
                onError={() => setAvatarError(true)}
              />
              {avatarError && (
                <View style={[styles.avatarFallback, { backgroundColor: hashStringToColor(userData.email || userData.name) }]}>
                  <Text style={styles.avatarFallbackText}>{getInitials(userData.name || userData.email)}</Text>
                </View>
              )}
              <View style={[styles.editBadge, { backgroundColor: '#059669' }]}>
                <Text style={styles.editIcon}>✎</Text>
              </View>
            </TouchableOpacity>
            <Text style={[styles.avatarLabel, { color: isDark ? zinc[300] : zinc[700] }]}>
              Profile Photo
            </Text>
          </View>
        </View>

        {/* Personal Information */}
        <View style={[styles.section, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
            Personal Information
          </Text>
          
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>Full Name</Text>
            <TextInput
              value={userData.name}
              onChangeText={(name) => setUser({ ...userData, name })}
              placeholder="Enter your full name"
              placeholderTextColor={isDark ? zinc[500] : zinc[400]}
              style={[styles.input, { 
                color: isDark ? zinc[100] : zinc[900],
                backgroundColor: isDark ? zinc[700] : zinc[50],
                borderColor: isDark ? zinc[600] : zinc[200]
              }]}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>Email Address</Text>
            <TextInput
              value={userData.email}
              editable={false}
              placeholder="Email address"
              placeholderTextColor={isDark ? zinc[500] : zinc[400]}
              style={[styles.input, styles.disabledInput, { 
                color: isDark ? zinc[400] : zinc[500],
                backgroundColor: isDark ? zinc[800] : zinc[100],
                borderColor: isDark ? zinc[700] : zinc[300]
              }]}
            />
            <Text style={[styles.inputHint, { color: isDark ? zinc[500] : zinc[400] }]}>
              Email cannot be changed
            </Text>
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>Phone Number</Text>
            <TextInput
              value={userData.phone}
              onChangeText={(phone) => setUser({ ...userData, phone })}
              placeholder="Enter your phone number"
              placeholderTextColor={isDark ? zinc[500] : zinc[400]}
              keyboardType="phone-pad"
              style={[styles.input, { 
                color: isDark ? zinc[100] : zinc[900],
                backgroundColor: isDark ? zinc[700] : zinc[50],
                borderColor: isDark ? zinc[600] : zinc[200]
              }]}
            />
          </View>
        </View>

        {/* Business Information */}
        <View style={[styles.section, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
            Business Information
          </Text>
          
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>Business Address</Text>
            <TextInput
              value={userData.address}
              onChangeText={(address) => setUser({ ...userData, address })}
              placeholder="Enter your business address"
              placeholderTextColor={isDark ? zinc[500] : zinc[400]}
              multiline
              numberOfLines={3}
              style={[styles.input, styles.textArea, { 
                color: isDark ? zinc[100] : zinc[900],
                backgroundColor: isDark ? zinc[700] : zinc[50],
                borderColor: isDark ? zinc[600] : zinc[200]
              }]}
            />
          </View>
        </View>

        {/* Payment Information */}
        <View style={[styles.section, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
          <Text style={[styles.sectionTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
            Payment Information
          </Text>
          
          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>UPI ID</Text>
            <TextInput
              value={userData.upi_id}
              onChangeText={(upi_id) => setUser({ ...userData, upi_id })}
              placeholder="yourname@upi (optional)"
              placeholderTextColor={isDark ? zinc[500] : zinc[400]}
              style={[styles.input, { 
                color: isDark ? zinc[100] : zinc[900],
                backgroundColor: isDark ? zinc[700] : zinc[50],
                borderColor: isDark ? zinc[600] : zinc[200]
              }]}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>UPI QR Code</Text>
            <TouchableOpacity onPress={handlePickUpiQr} style={[styles.qrUpload, { 
              backgroundColor: isDark ? zinc[700] : zinc[50],
              borderColor: isDark ? zinc[600] : zinc[200]
            }]}>
              {userData.upi_qr ? (
                <View style={styles.qrPreview}>
                  <Image source={{ uri: userData.upi_qr }} style={styles.qrImage} />
                  <Text style={[styles.qrText, { color: isDark ? zinc[300] : zinc[700] }]}>
                    Tap to change QR code
                  </Text>
                </View>
              ) : (
                <View style={styles.qrPlaceholder}>
                  <Text style={[styles.qrPlaceholderText, { color: isDark ? zinc[400] : zinc[500] }]}>
                    Tap to upload UPI QR code
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.saveButton, { opacity: saving ? 0.7 : 1 }]}
            onPress={handleSave}            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutButton}
            onPress={async () => {
              Alert.alert(
                "Confirm Logout",
                "Are you sure you want to logout?",
                [
                  { text: "Cancel", style: "cancel" },
                  { 
                    text: "Logout", 
                    style: "destructive",
                    onPress: async () => {
                      try {
                        await AsyncStorage.removeItem("token");
                        await AsyncStorage.removeItem("userId");
                        await AsyncStorage.removeItem("shopId");
                        router.replace("/signin");
                      } catch (error) {
                        console.error("Logout error:", error);
                        router.replace("/signin");
                      }
                    }
                  }
                ]
              );
            }}
          >
            <Text style={styles.logoutButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 16,
  },
  header: {
    marginBottom: 24,
    marginTop: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    fontWeight: '400',
  },
  profileCard: {
    borderRadius: 12,
    padding: 24,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  avatarSection: {
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#f3f4f6',
  },
  avatarFallback: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarFallbackText: {
    color: '#fff',
    fontSize: 32,
    fontWeight: '700',
  },
  editBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  editIcon: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  avatarLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  section: {
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontWeight: '400',
  },
  disabledInput: {
    opacity: 0.6,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  inputHint: {
    fontSize: 12,
    marginTop: 4,
    fontStyle: 'italic',
  },
  qrUpload: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
    minHeight: 100,
    justifyContent: 'center',
  },
  qrPreview: {
    alignItems: 'center',
  },
  qrImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginBottom: 8,
  },
  qrText: {
    fontSize: 14,
    fontWeight: '500',
  },
  qrPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrPlaceholderText: {
    fontSize: 14,
    fontWeight: '500',
  },
  actionButtons: {
    marginTop: 8,
    gap: 12,
  },
  saveButton: {
    backgroundColor: '#194ce5',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  logoutButton: {
    backgroundColor: '#dc2626',
    borderRadius: 8,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  logoutButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '500',
  },
});

export default Profile;
