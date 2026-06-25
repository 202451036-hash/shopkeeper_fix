import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  useColorScheme,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const MapPreview = ({ latitude, longitude, onLoadError }) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = getStyles(isDark);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Using OpenStreetMap static tiles (free, no API key required)
  const zoom = 16;
  const mapUrl = `https://staticmap.openstreetmap.de/staticmap.php?center=${latitude},${longitude}&zoom=${zoom}&size=400x200&markers=${latitude},${longitude},red`;

  const handleLoadError = () => {
    setError(true);
    setLoading(false);
    if (onLoadError) {
      onLoadError();
    }
  };

  if (!latitude || !longitude) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Location Preview</Text>
      
      {error ? (
        <View style={styles.fallbackContainer}>
          <Ionicons name="map-outline" size={40} color={isDark ? '#666' : '#999'} />
          <Text style={styles.fallbackTitle}>Map unavailable</Text>
          <Text style={styles.fallbackCoords}>
            📍 {latitude.toFixed(6)}, {longitude.toFixed(6)}
          </Text>
        </View>
      ) : (
        <View style={styles.mapContainer}>
          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color="#4caf50" />
            </View>
          )}
          <Image
            source={{ uri: mapUrl }}
            style={styles.mapImage}
            onLoad={() => setLoading(false)}
            onError={handleLoadError}
            resizeMode="cover"
          />
          <View style={styles.coordsOverlay}>
            <Text style={styles.coordsText}>
              {latitude.toFixed(6)}, {longitude.toFixed(6)}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
};

const getStyles = (isDark) => StyleSheet.create({
  container: {
    marginVertical: 12,
  },
  title: {
    fontSize: 14,
    fontWeight: '600',
    color: isDark ? '#ccc' : '#333',
    marginBottom: 8,
  },
  mapContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: isDark ? '#1e1e1e' : '#f5f5f5',
    height: 150,
    position: 'relative',
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: isDark ? '#1e1e1e' : '#f5f5f5',
  },
  coordsOverlay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    padding: 6,
    borderRadius: 6,
  },
  coordsText: {
    fontSize: 11,
    color: '#fff',
    fontFamily: 'monospace',
    textAlign: 'center',
  },
  fallbackContainer: {
    backgroundColor: isDark ? '#1e1e1e' : '#f5f5f5',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: isDark ? '#333' : '#ddd',
    borderStyle: 'dashed',
  },
  fallbackTitle: {
    fontSize: 14,
    color: isDark ? '#999' : '#666',
    marginTop: 8,
    marginBottom: 4,
  },
  fallbackCoords: {
    fontSize: 12,
    color: isDark ? '#4caf50' : '#2e7d32',
    fontFamily: 'monospace',
  },
});

export default MapPreview;
