export default {
  expo: {
    name: "Shopkeeper",
    slug: "shopkeeper",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "automatic",
    scheme: "shopkeeper",
    jsEngine: "hermes",
    icon: "./assets/images/icon.png",
    splash: {
      image: "./assets/images/icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    platforms: ["ios", "android"],
    assetBundlePatterns: ["**/*"],
    android: {
      package: "com.nexkirana.shopkeeper",
      googleServicesFile: "./google-services.json",
      permissions: [
        "INTERNET",
        "POST_NOTIFICATIONS"
      ],
      adaptiveIcon: {
        foregroundImage: "./assets/images/icon.png",
        backgroundColor: "#ffffff"
      }
    },
    ios: {
      supportsTablet: true,
      googleServicesFile: "./GoogleService-Info.plist"
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#ffffff"
        }
      ],
      "@react-native-firebase/app",
      "@react-native-firebase/messaging",
      [
        "expo-build-properties",
        {
          "android": {
            "compileSdkVersion": 35,
            "targetSdkVersion": 34,
            "minSdkVersion": 24,
            "ndkVersion": "28.2.13676358"
          },
          "ios": {
            "deploymentTarget": "15.1"
          }
        }
      ]
    ],
    extra: {
      BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || "https://nexbackend.onrender.com",
      DEV_BACKEND_URL: process.env.EXPO_PUBLIC_DEV_BACKEND_URL || "https://nexbackend.onrender.com",
      NODE_ENV: process.env.NODE_ENV || "production",
      API_TIMEOUT: process.env.API_TIMEOUT ? parseInt(process.env.API_TIMEOUT) : undefined,
      MAX_RETRY_ATTEMPTS: process.env.MAX_RETRY_ATTEMPTS ? parseInt(process.env.MAX_RETRY_ATTEMPTS) : undefined,
      eas: {
        projectId: "4943102c-90e2-488d-a30c-772fd1f10d53"
      }
    }
  }
};
