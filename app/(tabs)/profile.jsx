import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from '@react-navigation/native';
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Modal,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    useColorScheme,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import SimpleLocationCapture from '../../components/SimpleLocationCapture';
import api from '../../services/api';
import logger from '../../utils/logger';

// Optimized components to prevent unnecessary re-renders
const ProfileHeader = React.memo(({ isDark, zinc }) => (
  <View style={styles.header}>
    <Text style={[styles.headerTitle, { textAlign: "center", color: isDark ? zinc[100] : zinc[900] }]}>
      Account Settings
    </Text>
    <Text style={[styles.headerSubtitle, { color: isDark ? zinc[400] : zinc[500] }]}>
      Manage your profile and business information
    </Text>
  </View>
));
ProfileHeader.displayName = 'ProfileHeader';

const AvatarSection = React.memo(({ userData, isDark, zinc, onPickImage, avatarError, resolveAvatarSource, hashStringToColor, getInitials }) => (
  <View style={[styles.profileCard, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
    <View style={styles.avatarSection}>
      <TouchableOpacity onPress={onPickImage} style={styles.avatarContainer} activeOpacity={0.7}>
        <Image
          source={resolveAvatarSource(userData)}
          style={styles.avatar}
          onError={() => {}}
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
));
AvatarSection.displayName = 'AvatarSection';

const PersonalInfoSection = React.memo(({ userData, setUser, isDark, zinc }) => (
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
));
PersonalInfoSection.displayName = 'PersonalInfoSection';

const BusinessInfoSection = React.memo(({ userData, setUser, currentScale, scales, onScalePress, isDark, zinc }) => (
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

    <View style={styles.inputGroup}>
      <Text style={[styles.inputLabel, { color: isDark ? zinc[300] : zinc[700] }]}>Shop Scale</Text>
      <ScaleCard 
        currentScale={currentScale}
        scales={scales}
        onPress={onScalePress}
        isDark={isDark}
        zinc={zinc}
      />
    </View>
  </View>
));
BusinessInfoSection.displayName = 'BusinessInfoSection';

const PaymentInfoSection = React.memo(({ userData, setUser, onPickUpiQr, isDark, zinc }) => (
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
      <TouchableOpacity onPress={onPickUpiQr} style={[styles.qrUpload, { 
        backgroundColor: isDark ? zinc[700] : zinc[50],
        borderColor: isDark ? zinc[600] : zinc[200]
      }]} activeOpacity={0.7}>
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
));
PaymentInfoSection.displayName = 'PaymentInfoSection';

const ActionButtons = React.memo(({ saving, onSave, onLogout, onSetLocation }) => (
  <View style={styles.actionButtons}>
    <TouchableOpacity
      style={[styles.locationButton]}
      onPress={onSetLocation}
      activeOpacity={0.7}
    >
      <Ionicons name="location-outline" size={20} color="#4caf50" />
      <Text style={styles.locationButtonText}>Set Shop Location</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={[styles.saveButton, { opacity: saving ? 0.7 : 1 }]}
      onPress={onSave}
      disabled={saving}
      activeOpacity={0.7}
    >
      {saving ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={styles.saveButtonText}>Save Changes</Text>
      )}
    </TouchableOpacity>

    <TouchableOpacity
      style={styles.logoutButton}
      onPress={onLogout}
      activeOpacity={0.7}
    >
      <Text style={styles.logoutButtonText}>Logout</Text>
    </TouchableOpacity>
  </View>
));
ActionButtons.displayName = 'ActionButtons';

const ScaleCard = React.memo(({ currentScale, scales, onPress, isDark, zinc }) => (
  <TouchableOpacity 
    style={[{
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 16,
      borderRadius: 8,
      borderWidth: 1,
      backgroundColor: isDark ? zinc[700] : zinc[50],
      borderColor: isDark ? zinc[600] : zinc[200]
    }]} 
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
      <Text style={{ fontSize: 32, marginRight: 16 }}>
        {currentScale ? scales.find(s => s.id === currentScale)?.icon : '🏪'}
      </Text>
      <View style={{ flex: 1 }}>
        <Text style={[{ fontSize: 16, fontWeight: '600', marginBottom: 4 }, { color: isDark ? zinc[100] : zinc[900] }]}>
          {currentScale ? scales.find(s => s.id === currentScale)?.title : 'Select Shop Scale'}
        </Text>
        <Text style={[{ fontSize: 14 }, { color: isDark ? zinc[400] : zinc[600] }]}>
          {currentScale ? scales.find(s => s.id === currentScale)?.description : 'Choose your business size'}
        </Text>
      </View>
    </View>
    <Ionicons name="chevron-forward" size={20} color={isDark ? zinc[400] : zinc[500]} />
  </TouchableOpacity>
));
ScaleCard.displayName = 'ScaleCard';

const Profile = () => {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  const zinc = useMemo(() => ({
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
  }), []);

  const BACKEND_URL =
    Constants.expoConfig.extra.BACKEND_URL || process.env.BACKEND_URL;

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasImagePermission, setHasImagePermission] = useState(false);
  const [avatarError] = useState(false);
  const [showScaleModal, setShowScaleModal] = useState(false);
  const [selectedScale, setSelectedScale] = useState(null);
  const [currentScale, setCurrentScale] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(false);
  // eslint-disable-next-line no-unused-vars
  const [_shopLocation, setShopLocation] = useState(null);

  // Scale options - memoized for performance
  const scales = useMemo(() => [
    {
      id: 'small',
      title: 'Small Scale Shop',
      description: 'Local neighborhood store with basic features',
      icon: '🏪'
    },
    {
      id: 'medium', 
      title: 'Medium Scale Shop',
      description: 'Growing business with advanced features',
      icon: '🏬'
    },
    {
      id: 'large',
      title: 'Large Scale Shop', 
      description: 'Enterprise level with premium features',
      icon: '🏢'
    }
  ], []);

  // Helpers: derive initials and color from name/email for fallback avatar
  const getInitials = useCallback((nameOrEmail) => {
    if (!nameOrEmail) return "";
    const parts = String(nameOrEmail).trim().split(/\s+/);
    if (parts.length === 1) {
      const first = parts[0];
      return first.charAt(0).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }, []);

  const hashStringToColor = useCallback((str) => {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return "#" + "00000".substring(0, 6 - c.length) + c;
  }, []);

  const getGeneratedAvatarUri = useCallback((name, email) => {
    const display = name && name.trim().length > 0 ? name : (email || "User");
    const bg = hashStringToColor(email || display).replace('#','');
    // Use ui-avatars service to generate a simple avatar with initials
    const uri = `https://ui-avatars.com/api/?name=${encodeURIComponent(display)}&background=${bg}&color=ffffff&size=256&rounded=true`;
    return uri;
  }, [hashStringToColor]);

  const resolveAvatarSource = useCallback((userObj) => {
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
  }, [getGeneratedAvatarUri]);

  // Scale selection functions
  const handleScaleUpdate = useCallback(async () => {
    if (!selectedScale) {
      Alert.alert('Selection Required', 'Please select a shop scale.');
      return;
    }

    setSaving(true);
    try {
      const token = await SecureStore.getItemAsync('shopkeeperToken');
      const shopkeeperId = await AsyncStorage.getItem('userId');
      
      if (!token || !shopkeeperId) {
        Alert.alert('Error', 'Authentication error. Please login again.');
        return;
      }

      const response = await api.updateShopScale(shopkeeperId, selectedScale);
      
      if (response.success) {
        await AsyncStorage.setItem('shopScale', selectedScale);
        setCurrentScale(selectedScale);
        setShowScaleModal(false);
        setSelectedScale(null);
        
        Alert.alert(
          'Scale Updated!', 
          `Your shop scale has been updated to ${scales.find(s => s.id === selectedScale)?.title}.`
        );
      } else {
        throw new Error(response.message || 'Failed to update shop scale');
      }
    } catch (error) {
      logger.error('Scale update error:', error);
      
      // Check if it's a session expiry error
      if (error.message && error.message.includes('Session expired')) {
        Alert.alert(
          'Session Expired',
          'Your session has expired. Please login again.',
          [
            {
              text: 'Login Again',
              onPress: async () => {
                await AsyncStorage.removeItem('token');
                await AsyncStorage.removeItem('userId');
                router.replace('/signin');
              }
            }
          ]
        );
      } else {
        Alert.alert('Error', error.message || 'Failed to update shop scale. Please try again.');
      }
    } finally {
      setSaving(false);
    }
  }, [selectedScale, scales, router]);

  const loadCurrentScale = useCallback(async () => {
    try {
      const storedScale = await AsyncStorage.getItem('shopScale');
      if (storedScale) {
        setCurrentScale(storedScale);
      }
    } catch (error) {
      logger.error('Error loading scale:', error);
    }
  }, []);

  // Add token validation function
  const validateSession = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync('shopkeeperToken');
      const userId = await AsyncStorage.getItem('userId');
      
      if (!token || !userId) {
        router.replace('/signin');
        return false;
      }
      
      return true;
    } catch (error) {
      logger.error('Session validation error:', error);
      router.replace('/signin');
      return false;
    }
  }, [router]);

  // live location features removed for shopkeeper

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

  // Pick Image (avatar) - memoized for performance
  const handlePickImage = useCallback(async () => {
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
      // Pick avatar error
    }
  }, [hasImagePermission]);

  // Pick UPI QR image - memoized for performance
  const handlePickUpiQr = useCallback(async () => {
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
      // Pick upi qr error
    }
  }, [hasImagePermission]);

  // Save Profile - memoized for performance
  const handleSave = useCallback(async () => {
    setSaving(true);
    try {
      const userId = await AsyncStorage.getItem("userId");
      const token = await SecureStore.getItemAsync("shopkeeperToken");
      if (!userId) throw new Error("User ID not found");
      if (!token) throw new Error("Authentication token not found");
      // If there are no local files to upload, prefer a simple JSON PUT to avoid multipart issues
      const hasLocalAvatar = user?.avatar && !String(user.avatar).startsWith("http") && !String(user.avatar).startsWith("data:");
      const hasLocalUpiQr = user?.upi_qr && !String(user.upi_qr).startsWith("http") && !String(user.upi_qr).startsWith("data:");

      let res;
      const url = `${BACKEND_URL}/api/shopkeeper/profile/${userId}`;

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
            throw multipartErr; // rethrow original multipart error to be handled below
          }
        }
      }

      if (!res.ok) {
        const text = await res.text().catch(() => null);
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
      // Provide actionable troubleshooting tips for network failures
      if (err && String(err).toLowerCase().includes('network request failed')) {
        Alert.alert(
          'Network Error',
          'Network request failed.\n\n• Verify `BACKEND_URL` in app config is correct and reachable from the device/emulator.\n• On Android emulator use 10.0.2.2 for host machine localhost.\n• If uploading images, try saving without changing the photo to isolate multipart upload issues.'
        );
      } else {
        Alert.alert('Error', err.message || 'Failed to update profile');
      }
    } finally {
      setSaving(false);
    }
  }, [BACKEND_URL, user]);

  // Fetch Profile - memoized for performance
  const fetchProfile = useCallback(async () => {
      try {
        setLoading(true);
        const userId = await AsyncStorage.getItem("userId");
        const token = await SecureStore.getItemAsync("shopkeeperToken");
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
    }, [BACKEND_URL, router]);

  useEffect(() => {
    const initializeProfile = async () => {
      const isValidSession = await validateSession();
      if (isValidSession) {
        fetchProfile();
        loadCurrentScale();
      }
    };
    
    initializeProfile();
  }, [fetchProfile, loadCurrentScale, validateSession]);

  // Prepare userData before any conditional returns
  const userData = useMemo(() => user || {
    name: "",
    email: "",
    avatar: "https://randomuser.me/api/portraits/men/32.jpg",
    phone: "",
    address: "",
    upi_id: "",
    upi_qr: "",
  }, [user]);

  // Create sections data for FlatList to optimize performance
  const sections = useMemo(() => [
    { id: 'header', type: 'header' },
    { id: 'avatar', type: 'avatar' },
    { id: 'personal', type: 'personal' },
    { id: 'business', type: 'business' },
    { id: 'payment', type: 'payment' },
    { id: 'actions', type: 'actions' }
  ], []);

  const handleLogout = useCallback(async () => {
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
              router.replace("/signin");
            }
          }
        }
      ]
    );
  }, [router]);

  const renderSection = useCallback(({ item }) => {
    switch (item.type) {
      case 'header':
        return <ProfileHeader isDark={isDark} zinc={zinc} />;
      case 'avatar':
        return (
          <AvatarSection 
            userData={userData}
            isDark={isDark}
            zinc={zinc}
            onPickImage={handlePickImage}
            avatarError={avatarError}
            resolveAvatarSource={resolveAvatarSource}
            hashStringToColor={hashStringToColor}
            getInitials={getInitials}
          />
        );
      case 'personal':
        return (
          <PersonalInfoSection 
            userData={userData}
            setUser={setUser}
            isDark={isDark}
            zinc={zinc}
          />
        );
      case 'business':
        return (
          <BusinessInfoSection 
            userData={userData}
            setUser={setUser}
            currentScale={currentScale}
            scales={scales}
            onScalePress={() => setShowScaleModal(true)}
            isDark={isDark}
            zinc={zinc}
          />
        );
      case 'payment':
        return (
          <PaymentInfoSection 
            userData={userData}
            setUser={setUser}
            onPickUpiQr={handlePickUpiQr}
            isDark={isDark}
            zinc={zinc}
          />
        );
      case 'actions':
        return (
          <ActionButtons 
            saving={saving}
            onSave={handleSave}
            onLogout={handleLogout}
            onSetLocation={() => setShowLocationModal(true)}
          />
        );
      default:
        return null;
    }
  }, [userData, setUser, isDark, zinc, currentScale, scales, saving, handlePickImage, handlePickUpiQr, handleSave, handleLogout, avatarError, resolveAvatarSource, hashStringToColor, getInitials]);

  const keyExtractor = useCallback((item) => item.id, []);

  const getItemLayout = useCallback((data, index) => ({
    length: 200, // Approximate height of each section
    offset: 200 * index,
    index,
  }), []);

  // Check session when tab is focused
  useFocusEffect(
    useCallback(() => {
      validateSession();
    }, [validateSession])
  );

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

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: isDark ? zinc[900] : zinc[50] }]}>
      <FlatList
        data={sections}
        renderItem={renderSection}
        keyExtractor={keyExtractor}
        getItemLayout={getItemLayout}
        removeClippedSubviews={true}
        maxToRenderPerBatch={3}
        windowSize={5}
        initialNumToRender={3}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      />

      {/* Scale Selection Modal */}
      <Modal
        visible={showScaleModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowScaleModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: isDark ? zinc[800] : '#fff' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: isDark ? zinc[100] : zinc[900] }]}>
                Select Shop Scale
              </Text>
              <TouchableOpacity onPress={() => setShowScaleModal(false)}>
                <Ionicons name="close" size={24} color={isDark ? zinc[400] : zinc[600]} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalSubtitle, { color: isDark ? zinc[400] : zinc[600] }]}>
              Choose the scale that best fits your business size.
            </Text>

            <View style={styles.scaleOptions}>
              {scales.map((scale) => (
                <TouchableOpacity
                  key={scale.id}
                  style={[
                    styles.scaleOption,
                    { 
                      backgroundColor: selectedScale === scale.id 
                        ? '#007AFF' 
                        : (isDark ? zinc[700] : '#fff'),
                      borderColor: selectedScale === scale.id 
                        ? '#007AFF' 
                        : (isDark ? zinc[600] : zinc[200])
                    }
                  ]}
                  onPress={() => setSelectedScale(scale.id)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.scaleOptionIcon}>{scale.icon}</Text>
                  <View style={styles.scaleOptionContent}>
                    <Text style={[
                      styles.scaleOptionTitle,
                      { 
                        color: selectedScale === scale.id 
                          ? '#fff' 
                          : (isDark ? zinc[100] : zinc[900])
                      }
                    ]}>
                      {scale.title}
                    </Text>
                    <Text style={[
                      styles.scaleOptionDescription,
                      { 
                        color: selectedScale === scale.id 
                          ? '#fff' 
                          : (isDark ? zinc[400] : zinc[600])
                      }
                    ]}>
                      {scale.description}
                    </Text>
                  </View>
                  {selectedScale === scale.id && (
                    <Ionicons name="checkmark-circle" size={24} color="#fff" />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.cancelButton, { 
                  borderColor: isDark ? zinc[600] : zinc[300],
                  backgroundColor: isDark ? zinc[700] : '#fff'
                }]}
                onPress={() => {
                  setShowScaleModal(false);
                  setSelectedScale(null);
                }}
              >
                <Text style={[styles.cancelButtonText, { color: isDark ? zinc[300] : zinc[600] }]}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.updateButton,
                  !selectedScale && styles.disabledButton
                ]}
                onPress={handleScaleUpdate}
                disabled={!selectedScale || saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={[
                    styles.updateButtonText,
                    !selectedScale && styles.disabledButtonText
                  ]}>
                    Update Scale
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Location Capture Modal */}
      <SimpleLocationCapture
        showModal={showLocationModal}
        onLocationCaptured={(location) => {
          setShopLocation(location);
          setShowLocationModal(false);
        }}
      />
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
  // Scale Selection Styles
  scaleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
  },
  scaleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  scaleIcon: {
    fontSize: 32,
    marginRight: 16,
  },
  scaleDetails: {
    flex: 1,
  },
  scaleTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  scaleDescription: {
    fontSize: 14,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  modalSubtitle: {
    fontSize: 14,
    marginBottom: 20,
  },
  scaleOptions: {
    marginBottom: 20,
  },
  scaleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    marginBottom: 12,
  },
  scaleOptionIcon: {
    fontSize: 24,
    marginRight: 12,
  },
  scaleOptionContent: {
    flex: 1,
  },
  scaleOptionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  scaleOptionDescription: {
    fontSize: 14,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  cancelButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
  },
  updateButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#007AFF',
    marginLeft: 8,
    alignItems: 'center',
  },
  updateButtonText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
  disabledButton: {
    backgroundColor: '#ccc',
  },
  disabledButtonText: {
    color: '#999',
  },
});

export default Profile;
