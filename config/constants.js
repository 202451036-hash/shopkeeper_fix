import Constants from 'expo-constants';

// Backend URL configuration with fallbacks
const getBackendURL = () => {
  // Priority: expo config > env variable > default
  return Constants.expoConfig?.extra?.BACKEND_URL || 
         process.env.EXPO_PUBLIC_BACKEND_URL || 
         'https://nexbackend.onrender.com';
};

export const BACKEND_URL = getBackendURL();

// API endpoints
export const API_ENDPOINTS = {
  SHOPKEEPER_SIGNIN: '/api/shopkeeper/signin',
  SHOPKEEPER_SIGNUP: '/api/shopkeeper/signup',
  GOOGLE_AUTH_VERIFY: '/api/auth/google/verify',
  GOOGLE_AUTH_URL: '/api/auth/google/url',
  ORDERS: '/api/shopkeeper/orders',
  PRODUCTS: '/api/shopkeeper/products',
  PROFILE: '/api/shopkeeper/profile',
};

// App configuration
export const APP_CONFIG = {
  APP_NAME: 'Shopkeeper',
  VERSION: '1.0.0',
  ENVIRONMENT: Constants.expoConfig?.extra?.NODE_ENV || 'production',
};

export default {
  BACKEND_URL,
  API_ENDPOINTS,
  APP_CONFIG,
};