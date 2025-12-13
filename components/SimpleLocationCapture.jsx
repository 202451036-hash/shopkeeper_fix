import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { openSettings } from 'expo-linking';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View
} from 'react-native';
import api from '../services/api';

const SimpleLocationCapture = ({ onLocationCaptured, showModal = true, onClose }) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(showModal);
  const [hasStoredLocation, setHasStoredLocation] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Getting your location...");

  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = getStyles(isDark);

  const checkStoredLocation = useCallback(async () => {
    try {
      const storedLocation = await AsyncStorage.getItem('shop_location');
      if (storedLocation) {
        const location = JSON.parse(storedLocation);
        setCurrentLocation(location);
        setHasStoredLocation(true);
        setShowLocationModal(false);
        if (onLocationCaptured) {
          onLocationCaptured(location);
        }
      }
    } catch (_error) {
      // Error checking stored location
    }
  }, [onLocationCaptured]);

  useEffect(() => {
    checkStoredLocation();
  }, []);

  useEffect(() => {
    setShowLocationModal(showModal);
  }, [showModal]);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();

      if (status !== 'granted') {
        Alert.alert(
          'Location Permission Required',
          'Please enable location access to set your shop location for customers.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => openSettings() }
          ]
        );
        return false;
      }

      return true;
    } catch (_error) {
      return false;
    }
  };

  const captureCurrentLocation = async () => {
    try {
      setIsCapturing(true);
      setStatusMessage("Requesting permissions...");

      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        return;
      }

      setStatusMessage("Finding your location...");
      // Use High accuracy instead of BestForNavigation for faster results
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        timeout: 10000, // Reduced timeout
        maximumAge: 1000 // Accept slightly cached location (1s)
      });

      const locationData = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy,
        timestamp: new Date().toISOString()
      };

      // Get address from coordinates
      try {
        setStatusMessage("Getting address...");
        const reverseGeocode = await Location.reverseGeocodeAsync({
          latitude: locationData.latitude,
          longitude: locationData.longitude
        });

        if (reverseGeocode.length > 0) {
          const address = reverseGeocode[0];
          locationData.address = `${address.name || ''} ${address.street || ''}, ${address.city || ''}, ${address.region || ''} ${address.postalCode || ''}`.trim();
        }
      } catch (_geocodeError) {
        // Continue without address
      }

      // Store location locally
      setStatusMessage("Saving...");
      await AsyncStorage.setItem('shop_location', JSON.stringify(locationData));

      // Update backend
      await updateBackendLocation(locationData);

      setCurrentLocation(locationData);
      setHasStoredLocation(true);
      setShowLocationModal(false);

      Alert.alert(
        'Location Saved',
        'Your shop location has been saved successfully. Customers will now see your accurate location.',
        [{ text: 'OK' }]
      );

      if (onLocationCaptured) {
        onLocationCaptured(locationData);
      }

    } catch (error) {
      Alert.alert(
        'Location Error',
        error.message || 'Unable to get your location. Please ensure GPS is enabled and try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsCapturing(false);
      setStatusMessage("Getting your location...");
    }
  };

  const updateBackendLocation = async (locationData) => {
    try {
      // Try multiple storage keys for user ID (different parts of app may use different keys)
      let userId = await AsyncStorage.getItem('userId');
      if (!userId) {
        const userData = JSON.parse(await AsyncStorage.getItem('shopkeeperUser') || '{}');
        userId = userData.id;
      }
      
      if (userId) {
        await api.updateLocation(userId, locationData);
        console.log('Location synced to backend:', locationData.latitude, locationData.longitude);
      } else {
        console.warn('No user ID found, location not synced to backend');
      }
    } catch (error) {
      console.error('Backend location update failed:', error);
      // We want to alert the user if the backend fails, so they know it wasn't synced
      throw new Error('Failed to sync location to server. ' + (error.message || ''));
    }
  };



  if (!showLocationModal && hasStoredLocation) {
    return null;
  }

  return (
    <Modal
      visible={showLocationModal}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        setShowLocationModal(false);
        if (onClose) onClose();
      }}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Shop Location Setup</Text>
          <Text style={styles.headerSubtitle}>Help customers find your shop</Text>
        </View>

        <View style={styles.content}>
          <View style={styles.iconContainer}>
            <Ionicons name="location-outline" size={80} color="#4caf50" />
          </View>

          <Text style={styles.title}>
            {hasStoredLocation ? 'Update Shop Location' : 'Set Your Shop Location'}
          </Text>

          <Text style={styles.description}>
            We&apos;ll use GPS to get your exact shop location so customers can find you easily and get accurate delivery estimates.
          </Text>

          {currentLocation && (
            <View style={styles.locationInfo}>
              <Text style={styles.locationLabel}>Current Location:</Text>
              {currentLocation.address && (
                <Text style={styles.locationAddress}>📍 {currentLocation.address}</Text>
              )}
              <Text style={styles.locationCoords}>
                {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
              </Text>
              <Text style={styles.locationAccuracy}>
                Accuracy: ±{Math.round(currentLocation.accuracy || 0)}m
              </Text>
            </View>
          )}

          <View style={styles.buttonContainer}>
            {isCapturing ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#4caf50" />
                <Text style={styles.loadingText}>{statusMessage}</Text>
              </View>
            ) : (
              <>
                <TouchableOpacity
                  style={[styles.button, styles.primaryButton]}
                  onPress={captureCurrentLocation}
                >
                  <Ionicons name="location" size={20} color="#fff" />
                  <Text style={styles.buttonText}>
                    {hasStoredLocation ? 'Update Location' : 'Capture Location'}
                  </Text>
                </TouchableOpacity>

                {hasStoredLocation && (
                  <TouchableOpacity
                    style={[styles.button, styles.secondaryButton]}
                    onPress={() => {
                      setShowLocationModal(false);
                      if (onClose) onClose();
                    }}
                  >
                    <Ionicons name="checkmark" size={20} color="#4caf50" />
                    <Text style={[styles.buttonText, { color: '#4caf50' }]}>
                      Use Current Location
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            🔒 Your location is only used to help customers find your shop
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const getStyles = (isDark) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: isDark ? '#121212' : '#f5f5f5',
  },
  header: {
    padding: 20,
    paddingTop: 60,
    backgroundColor: isDark ? '#1e1e1e' : '#fff',
    borderBottomWidth: 1,
    borderBottomColor: isDark ? '#333' : '#eee',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: isDark ? '#fff' : '#333',
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: 14,
    color: isDark ? '#ccc' : '#666',
    textAlign: 'center',
    marginTop: 4,
  },
  content: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: isDark ? '#fff' : '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: isDark ? '#ccc' : '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 30,
  },
  locationInfo: {
    backgroundColor: isDark ? '#1e1e1e' : '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: isDark ? '#333' : '#eee',
  },
  locationLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: isDark ? '#fff' : '#333',
    marginBottom: 8,
  },
  locationAddress: {
    fontSize: 14,
    color: isDark ? '#4caf50' : '#2e7d32',
    marginBottom: 4,
  },
  locationCoords: {
    fontSize: 12,
    color: isDark ? '#ccc' : '#666',
    fontFamily: 'monospace',
    marginBottom: 4,
  },
  locationAccuracy: {
    fontSize: 12,
    color: isDark ? '#999' : '#888',
  },
  buttonContainer: {
    gap: 12,
  },
  loadingContainer: {
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    fontSize: 16,
    color: isDark ? '#ccc' : '#666',
    marginTop: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  primaryButton: {
    backgroundColor: '#4caf50',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#4caf50',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  footer: {
    padding: 20,
    backgroundColor: isDark ? '#1e1e1e' : '#fff',
    borderTopWidth: 1,
    borderTopColor: isDark ? '#333' : '#eee',
  },
  footerText: {
    fontSize: 12,
    color: isDark ? '#999' : '#888',
    textAlign: 'center',
  },
});

export default SimpleLocationCapture;