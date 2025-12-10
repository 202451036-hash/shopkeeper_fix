import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Alert, Linking, Platform } from 'react-native';
import logger from '../utils/logger';

class LocationService {
  constructor() {
    this.currentLocation = null;
    this.registeredLocation = null;
    this.isLocationVerified = false;
    this.locationAccuracy = 50; // 50 meters tolerance
  }

  // Request location permissions
  async requestLocationPermission() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status !== 'granted') {
        Alert.alert(
          'Location Permission Required',
          'GPS location is mandatory for shopkeeper operations. Please enable location access in settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => {
              if (Platform.OS === 'ios') {
                Linking.openURL('app-settings:');
              } else {
                Linking.openSettings();
              }
            }}
          ]
        );
        return false;
      }
      
      return true;
    } catch (error) {
      logger.error('Location permission error:', error);
      return false;
    }
  }

  // Get current GPS location with high accuracy
  async getCurrentLocation() {
    try {
      const hasPermission = await this.requestLocationPermission();
      if (!hasPermission) {
        throw new Error('Location permission denied');
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
        timeout: 15000,
        maximumAge: 0
      });

      this.currentLocation = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        accuracy: location.coords.accuracy,
        timestamp: new Date().toISOString()
      };

      return this.currentLocation;
    } catch (error) {
      logger.error('GPS location error:', error);
      throw new Error('Unable to get GPS location. Please ensure GPS is enabled and try again.');
    }
  }

  // Calculate distance between two coordinates (Haversine formula)
  calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  }

  // Store registered location after first-time setup
  async storeRegisteredLocation(location) {
    try {
      const locationData = {
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        registeredAt: new Date().toISOString(),
        address: location.address || null
      };

      await AsyncStorage.setItem('shopkeeper_registered_location', JSON.stringify(locationData));
      this.registeredLocation = locationData;
      
      return locationData;
    } catch (error) {
      logger.error('Error storing location:', error);
      throw new Error('Failed to save location data');
    }
  }

  // Get stored registered location
  async getRegisteredLocation() {
    try {
      const storedLocation = await AsyncStorage.getItem('shopkeeper_registered_location');
      
      if (storedLocation) {
        this.registeredLocation = JSON.parse(storedLocation);
        return this.registeredLocation;
      }
      
      return null;
    } catch (error) {
      logger.error('Error retrieving location:', error);
      return null;
    }
  }

  // Verify if current location matches registered location
  async verifyLocation() {
    try {
      const currentLoc = await this.getCurrentLocation();
      const registeredLoc = await this.getRegisteredLocation();

      if (!registeredLoc) {
        // First time setup - register current location
        const locationWithAddress = await this.getLocationAddress(currentLoc);
        await this.storeRegisteredLocation(locationWithAddress);
        this.isLocationVerified = true;
        
        return {
          verified: true,
          isFirstTime: true,
          message: 'Location registered successfully',
          location: locationWithAddress
        };
      }

      // Calculate distance from registered location
      const distance = this.calculateDistance(
        currentLoc.latitude,
        currentLoc.longitude,
        registeredLoc.latitude,
        registeredLoc.longitude
      );

      if (distance <= this.locationAccuracy) {
        this.isLocationVerified = true;
        return {
          verified: true,
          isFirstTime: false,
          message: 'Location verified successfully',
          distance: Math.round(distance),
          location: currentLoc
        };
      } else {
        this.isLocationVerified = false;
        return {
          verified: false,
          isFirstTime: false,
          message: `You are ${Math.round(distance)}m away from your registered shop location`,
          distance: Math.round(distance),
          registeredLocation: registeredLoc,
          currentLocation: currentLoc
        };
      }
    } catch (error) {
      logger.error('Location verification error:', error);
      throw error;
    }
  }

  // Get address from coordinates
  async getLocationAddress(location) {
    try {
      const reverseGeocode = await Location.reverseGeocodeAsync({
        latitude: location.latitude,
        longitude: location.longitude
      });

      if (reverseGeocode.length > 0) {
        const address = reverseGeocode[0];
        return {
          ...location,
          address: `${address.name || ''} ${address.street || ''}, ${address.city || ''}, ${address.region || ''} ${address.postalCode || ''}`.trim()
        };
      }

      return location;
    } catch (error) {
      logger.error('Reverse geocoding error:', error);
      return location;
    }
  }

  // Force location re-registration (for location change)
  async changeRegisteredLocation() {
    try {
      Alert.alert(
        'Change Shop Location',
        'This will update your registered shop location. Are you sure you want to continue?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Yes, Update Location',
            onPress: async () => {
              try {
                const currentLoc = await this.getCurrentLocation();
                const locationWithAddress = await this.getLocationAddress(currentLoc);
                await this.storeRegisteredLocation(locationWithAddress);
                
                Alert.alert(
                  'Location Updated',
                  'Your shop location has been updated successfully.',
                  [{ text: 'OK' }]
                );
                
                return locationWithAddress;
              } catch (error) {
                Alert.alert('Error', 'Failed to update location. Please try again.');
                throw error;
              }
            }
          }
        ]
      );
    } catch (error) {
      logger.error('Change location error:', error);
      throw error;
    }
  }

  // Clear stored location (for testing/reset)
  async clearStoredLocation() {
    try {
      await AsyncStorage.removeItem('shopkeeper_registered_location');
      this.registeredLocation = null;
      this.isLocationVerified = false;
    } catch (error) {
      logger.error('Error clearing location:', error);
    }
  }

  // Get location verification status
  getVerificationStatus() {
    return {
      isVerified: this.isLocationVerified,
      currentLocation: this.currentLocation,
      registeredLocation: this.registeredLocation
    };
  }

  // Continuous location monitoring (optional)
  async startLocationMonitoring(callback) {
    try {
      const hasPermission = await this.requestLocationPermission();
      if (!hasPermission) return null;

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 30000, // Check every 30 seconds
          distanceInterval: 10, // Or when moved 10 meters
        },
        (location) => {
          this.currentLocation = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            accuracy: location.coords.accuracy,
            timestamp: new Date().toISOString()
          };
          
          if (callback) {
            callback(this.currentLocation);
          }
        }
      );

      return subscription;
    } catch (error) {
      logger.error('Location monitoring error:', error);
      return null;
    }
  }
}

export default new LocationService();