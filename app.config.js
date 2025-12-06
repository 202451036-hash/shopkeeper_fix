export default {
  expo: {
    name: "NexKirana Shopkeeper",
    slug: "nexkirana-shopkeeper",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/icon.png",
    userInterfaceStyle: "light",
    splash: {
      image: "./assets/splash.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    assetBundlePatterns: [
      "**/*"
    ],
    ios: {
      supportsTablet: true
    },
    android: {
      adaptiveIcon: {
        foregroundImage: "./assets/adaptive-icon.png",
        backgroundColor: "#ffffff"
      },
      package: "com.nexkirana.shopkeeper"
    },
    web: {
      favicon: "./assets/favicon.png"
    },
    extra: {
      // Environment-based backend URLs
      BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || "https://nexbackend.onrender.com",
      DEV_BACKEND_URL: process.env.EXPO_PUBLIC_DEV_BACKEND_URL || "http://localhost:5000",
      
      // Environment info
      NODE_ENV: process.env.NODE_ENV || "production",
      
      // Security settings
      API_TIMEOUT: 30000,
      MAX_RETRY_ATTEMPTS: 3,
      
      eas: {
        projectId: "f47ac10b-58cc-4372-a567-0e02b2c3d479"
      }
    },
    plugins: [
      "expo-secure-store",
      "expo-location",
      [
        "expo-notifications",
        {
          icon: "./assets/notification-icon.png",
          color: "#ffffff"
        }
      ]
    ]
  }
};