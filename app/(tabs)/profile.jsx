import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, Image, SafeAreaView, Text, TextInput, TouchableOpacity, useColorScheme, View } from 'react-native';
const Profile = () => {
  const { width } = Dimensions.get('window');
  const router = useRouter();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';
  const colors = {
    background: isDark ? '#18181b' : '#f8fafc',
    card: isDark ? '#23232a' : '#fff',
    text: isDark ? '#f3f4f6' : '#1e293b',
    subtext: isDark ? '#a1a1aa' : '#64748b',
    border: isDark ? '#27272a' : '#e5e7eb',
    accent: isDark ? '#38bdf8' : '#2563eb',
    button: isDark ? '#38bdf8' : '#2563eb',
    buttonText: isDark ? '#18181b' : '#fff',
    shadow: isDark ? '#000' : '#cbd5e1',
  };
  const BACKEND_URL =
    Constants.expoConfig.extra.BACKEND_URL ||
    process.env.BACKEND_URL 

  // Profile state
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  // Handle photo upload
  const handlePickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert('Permission required', 'Permission to access camera roll is required!');
      return;
    }
    const pickerResult = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: false,
    });
    if (!pickerResult.canceled && pickerResult.assets && pickerResult.assets.length > 0) {
      setUser({ ...user, avatar: pickerResult.assets[0].uri });
    }
  };

  // Save profile changes
const handleSave = async () => {
  setSaving(true);
  try {
    const userId = await AsyncStorage.getItem('userId');
    if (!userId) throw new Error('User ID not found');

    const formData = new FormData();
    formData.append('name', user.name);
    formData.append('phone', user.phone);
    formData.append('address', user.address);

    // Only append image if it's a new local file (not a remote URL)
    if (user.avatar && !user.avatar.startsWith('http')) {
      const filename = user.avatar.split('/').pop();
      const match = /\.(\w+)$/.exec(filename ?? '');
      const type = match ? `image/${match[1]}` : `image`;
      formData.append('img', {
        uri: user.avatar,
        name: filename,
        type,
      });
    }

    const res = await fetch(`${BACKEND_URL}/api/shopkeeper/profile/${userId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      body: formData,
    });

    if (!res.ok) throw new Error('Failed to update profile');
    Alert.alert('Success', 'Profile updated successfully!');
  } catch (err) {
    Alert.alert('Error', err.message || 'Failed to update profile');
  } finally {
    setSaving(false);
  }
};
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError(null);
        // Get userId from AsyncStorage (must be set at login/signup)
        const userId = await AsyncStorage.getItem('userId');
        console.log('Fetched userId from AsyncStorage:', userId);
        if (!userId) {
          router.replace('/signin');
          return;
        }
  // State for save button loading
        const res = await fetch(`${BACKEND_URL}/api/shopkeeper/profile/${userId}`);
        if (!res.ok) throw new Error('Network response was not ok');
        const data = await res.json();
        console.log('Fetched profile data:', data);
        const userData = data.user || {};
        if (!userData.email) {
          throw new Error('Profile missing email. Data: ' + JSON.stringify(data));
        }
        // Set defaults for missing fields
        setUser({
          ...userData,
          name: userData.name ||  '-',
          email: userData.email || '-',
          avatar: userData.img || 'https://randomuser.me/api/portraits/men/32.jpg',
          phone: userData.phone || '-',
          address: userData.address || '123 Main St, City',
        });
        setLoading(false);
      } catch (error) {
        Alert.alert('Error', error.message, 'Failed to load profile');
        setError('Failed to load profile');
        setLoading(false);
      }
    };
    fetchProfile();
  }, [BACKEND_URL, router]);






  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={{ color: colors.text, marginTop: 16 }}>Loading profile...</Text>
      </SafeAreaView>
    );
  }
  if (error) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <Text style={{ color: colors.text }}>{error}</Text>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, alignItems: 'center', paddingTop: width * 0.08, paddingHorizontal: width * 0.06 }}>
        {/* Avatar with edit button */}
        <TouchableOpacity onPress={handlePickImage} activeOpacity={0.8} style={{ alignSelf: 'center' }}>
          <Image
            source={{ uri: user.avatar || 'https://randomuser.me/api/portraits/men/32.jpg' }}
            style={{ width: width * 0.28, height: width * 0.28, borderRadius: width * 0.14, marginTop:40, marginBottom: width * 0.03, borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.card }}
          />
          <View style={{
            position: 'absolute',
            bottom: 10,
            right: 10,
            backgroundColor: colors.accent,
            borderRadius: 20,
            padding: 6,
            borderWidth: 2,
            borderColor: colors.background,
          }}>
            <Text style={{ color: colors.buttonText, fontWeight: 'bold', fontSize: 16 }}>✎</Text>
          </View>
        </TouchableOpacity>
        {/* Name */}
        <TextInput
          value={user.name}
          onChangeText={name => setUser({ ...user, name })}
          style={{ fontSize: width * 0.07, fontWeight: '700', color: colors.text, marginBottom: 6, letterSpacing: -0.5, textAlign: 'center' }}
          placeholder="Name"
          placeholderTextColor={colors.subtext}
        />
        {/* Email */}
        <TextInput
          value={user.email}
          onChangeText={email => setUser({ ...user, email })}
          style={{ fontSize: width * 0.045, color: colors.subtext, marginBottom: width * 0.06, textAlign: 'center' }}
          placeholder="Email"
          placeholderTextColor={colors.subtext}
          editable={false}
        />

        {/* Profile Card */}
        <View style={{
          width: '100%',
          backgroundColor: colors.card,
          borderRadius: 18,
          padding: width * 0.06,
          boxShadow: isDark
            ? '0 2px 8px 0 rgba(0,0,0,0.08)'
            : '0 2px 8px 0 rgba(203,213,225,0.08)',
          marginBottom: width * 0.06
        }}>
          <Text style={{ color: colors.text, fontWeight: '600', fontSize: width * 0.05, marginBottom: 10 }}>Account Details</Text>
          <View style={{ borderTopWidth: 1, borderColor: colors.border, marginVertical: 10 }} />
          <Text style={{ color: colors.subtext, fontSize: width * 0.04, marginBottom: 6 }}>Phone:</Text>
          <TextInput
            value={user.phone}
            onChangeText={phone => setUser({ ...user, phone })}
            style={{ color: colors.text, fontSize: width * 0.04, marginBottom: 6 }}
            placeholder="Phone"
            placeholderTextColor={colors.subtext}
          />

          <Text style={{ color: colors.subtext, fontSize: width * 0.04 }}>Address:</Text>
          <TextInput
            value={user.address}
            onChangeText={address => setUser({ ...user, address })}
            style={{ color: colors.text, fontSize: width * 0.04 }}
            placeholder="Address"
            placeholderTextColor={colors.subtext}
          />
        </View>

        {/* Save Button */}
        <TouchableOpacity
          style={{
            marginTop: 10,
            backgroundColor: colors.button,
            borderRadius: 14,
            paddingVertical: 14,
            paddingHorizontal: 40,
            alignItems: 'center',
            opacity: saving ? 0.7 : 1,
          }}
          activeOpacity={0.85}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.buttonText} />
          ) : (
            <Text style={{ color: colors.buttonText, fontWeight: '700', fontSize: width * 0.045 }}>Save</Text>
          )}
        </TouchableOpacity>

        {/* Logout Button */}
        <TouchableOpacity
          style={{
            marginTop: width * 0.03,
            backgroundColor: isDark ? '#ef4444' : '#dc2626',
            borderRadius: 14,
            paddingVertical: 14,
            paddingHorizontal: 40,
            alignItems: 'center',
            boxShadow: isDark
              ? '0 2px 8px 0 rgba(0,0,0,0.10)'
              : '0 2px 8px 0 rgba(203,213,225,0.10)'
          }}
          activeOpacity={0.85}
          onPress={() => router.replace('/signin')}
        >
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: width * 0.045 }}>Logout</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

export default Profile;