export default {
  expo: {
    name: "shopkeeper",
    slug: "nexkirana",
    owner: "mb06",
    version: "1.0.0",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "shopkeeper",
    userInterfaceStyle: "automatic",
    newArchEnabled: true,
    assetBundlePatterns: ["**/*"],
    ios: {
      supportsTablet: true,
      bundleIdentifier: "com.nexkirana",
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false
      }
    },
    android: {
      package: "com.nexkirana",
      permissions: [
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.RECORD_AUDIO"
      ],
      adaptiveIcon: {
        foregroundImage: "./assets/images/icon.png",
        backgroundColor: "#18181b"
      },
      edgeToEdgeEnabled: true,
      googleServicesFile: "./google-services.json"
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/icon.png"
    },
    plugins: [
      "expo-router",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/lighticon.png",
          dark: {
            image: "./assets/images/icon.png",
            backgroundColor: "#000000"
          },
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#18181b"
        }
      ],
      [
        "expo-image-picker",
        {
          photosPermission: "The app accesses your photos to let you share them with your friends."
        }
      ],
      "expo-secure-store",
      "expo-web-browser",
      [
        "expo-notifications",
        {
          icon: "./assets/images/icon.png",
          color: "#ffffff"
        }
      ],
      [
        "@react-native-firebase/app",
        {
          android: {
            googleServicesFile: "./google-services.json"
          }
        }
      ],
      "@react-native-firebase/messaging",
      "./plugins/withAndroidManifestFix.js"
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || "https://nexbackend.onrender.com",
      DEV_BACKEND_URL: process.env.EXPO_PUBLIC_DEV_BACKEND_URL || "http://localhost:5000",
      NODE_ENV: process.env.NODE_ENV || "production",
      API_TIMEOUT: 30000,
      MAX_RETRY_ATTEMPTS: 3,
      router: {},
      eas: {
        projectId: "e4dd6e64-1d52-422e-b46a-1af3c8f42675"
      }
    }
  }
};