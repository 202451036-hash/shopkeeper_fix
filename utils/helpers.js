import { Alert } from 'react-native';

// Error handling
export const handleApiError = (error, showAlert = true) => {
  console.error('API Error:', error);
  
  let message = 'Something went wrong. Please try again.';
  
  if (error.message) {
    message = error.message;
  } else if (error.response?.data?.message) {
    message = error.response.data.message;
  }
  
  if (showAlert) {
    Alert.alert('Error', message);
  }
  
  return message;
};

// Success handling
export const handleApiSuccess = (response, showAlert = false) => {
  if (showAlert && response.message) {
    Alert.alert('Success', response.message);
  }
  return response;
};

// Format currency
export const formatCurrency = (amount) => {
  return `₹${Number(amount).toFixed(2)}`;
};

// Format date
export const formatDate = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Validate email
export const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validate phone
export const validatePhone = (phone) => {
  const phoneRegex = /^[6-9]\d{9}$/;
  return phoneRegex.test(phone);
};

// Order status colors
export const getOrderStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'pending':
      return '#f59e0b';
    case 'processing':
      return '#3b82f6';
    case 'delivered':
      return '#10b981';
    case 'cancelled':
      return '#ef4444';
    default:
      return '#6b7280';
  }
};

// Order status text
export const getOrderStatusText = (status) => {
  switch (status?.toLowerCase()) {
    case 'pending':
      return 'Pending';
    case 'processing':
      return 'Processing';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
    default:
      return 'Unknown';
  }
};

// Payment status colors
export const getPaymentStatusColor = (status) => {
  switch (status?.toLowerCase()) {
    case 'active':
      return '#10b981';
    case 'due_soon':
      return '#f59e0b';
    case 'overdue':
      return '#ef4444';
    case 'blocked':
      return '#dc2626';
    default:
      return '#6b7280';
  }
};

// Calculate earnings rate
export const calculateEarningRate = (orderAmount) => {
  if (orderAmount <= 100) return { amount: 5, rate: "₹5 (≤₹100)" };
  if (orderAmount <= 300) return { amount: 8, rate: "₹8 (₹100-₹300)" };
  return { amount: 15, rate: "₹15 (>₹300)" };
};

// Image picker helper
export const pickImage = async (options = {}) => {
  const { launchImageLibraryAsync, MediaTypeOptions, requestMediaLibraryPermissionsAsync } = await import('expo-image-picker');
  
  // Request permission
  const { status } = await requestMediaLibraryPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert('Permission needed', 'Please grant camera roll permissions to upload images.');
    return null;
  }

  // Launch image picker
  const result = await launchImageLibraryAsync({
    mediaTypes: MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [4, 3],
    quality: 0.8,
    ...options,
  });

  if (!result.canceled) {
    return result.assets[0];
  }
  
  return null;
};

// Create FormData for file upload
export const createFormData = (data, files = {}) => {
  const formData = new FormData();
  
  // Add regular fields
  Object.keys(data).forEach(key => {
    if (data[key] !== null && data[key] !== undefined) {
      formData.append(key, data[key]);
    }
  });
  
  // Add files
  Object.keys(files).forEach(fieldName => {
    const fileUri = files[fieldName];
    if (fileUri) {
      const filename = fileUri.split('/').pop();
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image';
      
      formData.append(fieldName, {
        uri: fileUri,
        name: filename,
        type,
      });
    }
  });
  
  return formData;
};

// Debounce function
export const debounce = (func, wait) => {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
};

// Generate unique ID
export const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// Storage helpers
export const storage = {
  async set(key, value) {
    try {
      const { setItemAsync } = await import('expo-secure-store');
      await setItemAsync(key, JSON.stringify(value));
    } catch (error) {
      console.error('Storage set error:', error);
    }
  },
  
  async get(key) {
    try {
      const { getItemAsync } = await import('expo-secure-store');
      const value = await getItemAsync(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      console.error('Storage get error:', error);
      return null;
    }
  },
  
  async remove(key) {
    try {
      const { deleteItemAsync } = await import('expo-secure-store');
      await deleteItemAsync(key);
    } catch (error) {
      console.error('Storage remove error:', error);
    }
  },
};

// Network status
export const checkNetworkStatus = async () => {
  try {
    const { getNetworkStateAsync } = await import('expo-network');
    const networkState = await getNetworkStateAsync();
    return networkState.isConnected;
  } catch (error) {
    console.error('Network check error:', error);
    return true; // Assume connected if check fails
  }
};