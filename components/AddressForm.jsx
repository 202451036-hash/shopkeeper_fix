import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/**
 * Parses reverse geocode result into address components
 */
export const parseReverseGeocodeResult = (geocodeData) => {
  if (!geocodeData) return {};
  
  return {
    buildingNumber: geocodeData.streetNumber || geocodeData.name || '',
    street: geocodeData.street || '',
    landmark: '',
    area: geocodeData.district || geocodeData.subregion || geocodeData.city || '',
    city: geocodeData.city || geocodeData.region || '',
    pincode: geocodeData.postalCode || '',
  };
};

/**
 * Formats address components into a single address string
 */
export const formatAddress = (components) => {
  const parts = [
    components.buildingNumber,
    components.street,
    components.landmark,
    components.area,
    components.city,
    components.pincode,
  ].filter(part => part && part.trim());
  
  return parts.join(', ');
};

/**
 * Validates address components
 */
export const validateAddress = (components) => {
  const errors = {};
  
  if (!components.street || !components.street.trim()) {
    errors.street = 'Street is required';
  }
  if (!components.area || !components.area.trim()) {
    errors.area = 'Area is required';
  }
  if (!components.city || !components.city.trim()) {
    errors.city = 'City is required';
  }
  if (components.pincode && components.pincode.trim()) {
    if (!/^\d{6}$/.test(components.pincode.trim())) {
      errors.pincode = 'Pincode must be 6 digits';
    }
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

const AddressForm = ({
  initialAddress,
  roughAddress,
  geocodeData,
  onAddressChange,
  onValidationChange,
}) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = getStyles(isDark);

  const [components, setComponents] = useState({
    buildingNumber: '',
    street: '',
    landmark: '',
    area: '',
    city: '',
    pincode: '',
  });
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  // Initialize with saved address or parsed geocode data
  useEffect(() => {
    if (initialAddress && Object.keys(initialAddress).length > 0) {
      setComponents(prev => ({ ...prev, ...initialAddress }));
    } else if (geocodeData) {
      const parsed = parseReverseGeocodeResult(geocodeData);
      setComponents(prev => ({ ...prev, ...parsed }));
    }
  }, [initialAddress, geocodeData]);

  // Validate and notify parent on component changes
  useEffect(() => {
    const validation = validateAddress(components);
    setErrors(validation.errors);
    
    if (onValidationChange) {
      onValidationChange(validation.isValid);
    }
    
    if (onAddressChange) {
      const formattedAddress = formatAddress(components);
      onAddressChange(formattedAddress, components);
    }
  }, [components, onAddressChange, onValidationChange]);

  const handleChange = useCallback((field, value) => {
    setComponents(prev => ({ ...prev, [field]: value }));
    setTouched(prev => ({ ...prev, [field]: true }));
  }, []);

  const handleUseGPSAddress = useCallback(() => {
    if (geocodeData) {
      const parsed = parseReverseGeocodeResult(geocodeData);
      setComponents(prev => ({ ...prev, ...parsed }));
    }
  }, [geocodeData]);

  const renderInput = (field, label, placeholder, required = false, keyboardType = 'default') => {
    const hasError = touched[field] && errors[field];
    
    return (
      <View style={styles.inputContainer}>
        <Text style={styles.label}>
          {label} {required && <Text style={styles.required}>*</Text>}
        </Text>
        <TextInput
          style={[styles.input, hasError && styles.inputError]}
          value={components[field]}
          onChangeText={(value) => handleChange(field, value)}
          placeholder={placeholder}
          placeholderTextColor={isDark ? '#666' : '#999'}
          keyboardType={keyboardType}
          onBlur={() => setTouched(prev => ({ ...prev, [field]: true }))}
        />
        {hasError && <Text style={styles.errorText}>{errors[field]}</Text>}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Shop Address</Text>
        {geocodeData && (
          <TouchableOpacity style={styles.gpsButton} onPress={handleUseGPSAddress}>
            <Ionicons name="location" size={16} color="#4caf50" />
            <Text style={styles.gpsButtonText}>Use GPS Address</Text>
          </TouchableOpacity>
        )}
      </View>

      {roughAddress && (
        <View style={styles.roughAddressContainer}>
          <Text style={styles.roughAddressLabel}>GPS Address:</Text>
          <Text style={styles.roughAddressText}>{roughAddress}</Text>
        </View>
      )}

      {renderInput('buildingNumber', 'Building/Shop Number', 'e.g., Shop 12, Building A')}
      {renderInput('street', 'Street Name', 'e.g., MG Road', true)}
      {renderInput('landmark', 'Landmark', 'e.g., Near City Mall')}
      {renderInput('area', 'Area/Locality', 'e.g., Koramangala', true)}
      {renderInput('city', 'City', 'e.g., Bangalore', true)}
      {renderInput('pincode', 'Pincode', 'e.g., 560001', false, 'numeric')}
    </View>
  );
};


const getStyles = (isDark) => StyleSheet.create({
  container: {
    marginTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: isDark ? '#fff' : '#333',
  },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
    backgroundColor: isDark ? '#1e3a1e' : '#e8f5e9',
    gap: 4,
  },
  gpsButtonText: {
    fontSize: 12,
    color: '#4caf50',
    fontWeight: '500',
  },
  roughAddressContainer: {
    backgroundColor: isDark ? '#1e1e1e' : '#f5f5f5',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
    borderLeftWidth: 3,
    borderLeftColor: '#4caf50',
  },
  roughAddressLabel: {
    fontSize: 12,
    color: isDark ? '#999' : '#666',
    marginBottom: 4,
  },
  roughAddressText: {
    fontSize: 14,
    color: isDark ? '#ccc' : '#333',
  },
  inputContainer: {
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: isDark ? '#ccc' : '#333',
    marginBottom: 6,
  },
  required: {
    color: '#dc2626',
  },
  input: {
    backgroundColor: isDark ? '#1e1e1e' : '#fff',
    borderWidth: 1,
    borderColor: isDark ? '#333' : '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: isDark ? '#fff' : '#333',
  },
  inputError: {
    borderColor: '#dc2626',
  },
  errorText: {
    fontSize: 12,
    color: '#dc2626',
    marginTop: 4,
  },
});

export default AddressForm;
