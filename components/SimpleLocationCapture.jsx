import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  useColorScheme
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';

const SimpleLocationCapture = ({ onLocationCaptured, showModal = true }) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(showModal);
  const [hasStoredLocation, setHasStoredLocation] = useState(false);
  
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = getStyles(isDark);

  useEffect(() => {
    checkStoredLocation();
  }, []);

  const checkStoredLocation = async () => {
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
    } catch (error) {
      console.error('Error checking stored location:', error);
    }
  };

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert(
          'Location Permission Required',
          'Please enable location access to set your shop location for customers.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Location.openAppSettingsAsync() }
          ]
        );
        return false;
      }
      
      return true;
    } catch (error) {
      console.error('Location permission error:', error);
      return false;
    }
  };

  const captureCurrentLocation = async () => {
    try {
      setIsCapturing(true);
      
      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
        timeout: 15000,
        maximumAge: 0
      });

      const locationData = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy,
        timestamp: new Date().toISOString()
      };

      // Get address from coordinates
      try {
        const reverseGeocode = await Location.reverseGeocodeAsync({
          latitude: locationData.latitude,
          longitude: locationData.longitude
        });

        if (reverseGeocode.length > 0) {
          const address = reverseGeocode[0];
          locationData.address = `${address.name || ''} ${address.street || ''}, ${address.city || ''}, ${address.region || ''} ${address.postalCode || ''}`.trim();
        }
      } catch (geocodeError) {
        console.error('Geocoding error:', geocodeError);
        // Continue without address
      }

      // Store location locally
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
      console.error('Location capture error:', error);
      Alert.alert(
        'Location Error',
        'Unable to get your location. Please ensure GPS is enabled and try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const updateBackendLocation = async (locationData) => {
    try {
      const userData = JSON.parse(await AsyncStorage.getItem('shopkeeperUser') || '{}');
      if (userData.id) {
        await api.updateLocation(userData.id, locationData);
      }
    } catch (error) {
      console.error('Backend location update error:', error);
      // Don't block user if backend update fails
    }
  };

  const updateLocation = () => {
    Alert.alert(
      'Update Shop Location',
      'This will update your shop location to your current GPS position. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Update', onPress: captureCurrentLocation }
      ]
    );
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
        if (hasStoredLocation) {
          setShowLocationModal(false);
        }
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
            We'll use GPS to get your exact shop location so customers can find you easily and get accurate delivery estimates.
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
                <Text style={styles.loadingText}>Getting your location...</Text>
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
                    onPress={() => setShowLocationModal(false)}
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