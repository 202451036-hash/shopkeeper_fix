export default {
  expo: {
    name: "shopkeeper",
    slug: "shopkeeper-local",
    scheme: "nexkirana",
    version: "1.0.0",
    newArchEnabled: true,
    userInterfaceStyle: "automatic",
    assetBundlePatterns: [
      "**/*"
    ],
    android: {
      package: "com.nexkirana"
    },
    ios: {
      bundleIdentifier: "com.nexkirana"
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/icon.png"
    },
    experiments: {
      typedRoutes: true
    },
    // Inside the `extra` object
    extra: {
      // EAS Project Configuration
      eas: {
        projectId: "553a2836-6609-4dbd-9b21-effc96af50b1"
      },

      // Environment-based backend URLs
      BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || "https://nexbackend.onrender.com",
      DEV_BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || "https://nexbackend.onrender.com",

      // Environment info
      NODE_ENV: process.env.NODE_ENV || "production",

      // Security settings
      API_TIMEOUT: 30000,
      MAX_RETRY_ATTEMPTS: 3,

      router: {}
    }
  }
};