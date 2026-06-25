export default {
  expo: {
    name: "Shopkeeper",
    slug: "shopkeeper",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "automatic",
    scheme: "shopkeeper",
    jsEngine: "hermes",
    runtimeVersion: {
      policy: "appVersion"
    },
    newArchEnabled: false,
    icon: "./assets/images/icon.png",
    splash: {
      image: "./assets/images/icon.png",
      resizeMode: "contain",
      backgroundColor: "#ffffff"
    },
    platforms: ["ios", "android"],
    assetBundlePatterns: ["**/*"],
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/icon.png"
    },
    android: {
      package: "com.nexkirana.shopkeeper",
      googleServicesFile: "./google-services.json",
      permissions: [
        "INTERNET",
        "POST_NOTIFICATIONS",
        "CAMERA"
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
      "expo-font",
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
        "expo-barcode-scanner",
        {
          "cameraPermission": "Allow Shopkeeper to access camera for scanning product barcodes"
        }
      ],
      [
        "expo-build-properties",
        {
          "android": {
            "compileSdkVersion": 34,
            "targetSdkVersion": 34,
            "minSdkVersion": 25,
            "ndkVersion": "26.1.10909125"
          },
          "ios": {
            "deploymentTarget": "15.1"
          }
        }
      ]
    ],
    experiments: {
      typedRoutes: true
    },
    extra: {
      BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL || "https://nexbackend.onrender.com",
      DEV_BACKEND_URL: process.env.EXPO_PUBLIC_DEV_BACKEND_URL || "https://nexbackend.onrender.com",
      NODE_ENV: process.env.NODE_ENV || "production",
      API_TIMEOUT: process.env.API_TIMEOUT ? parseInt(process.env.API_TIMEOUT) : undefined,
      MAX_RETRY_ATTEMPTS: process.env.MAX_RETRY_ATTEMPTS ? parseInt(process.env.MAX_RETRY_ATTEMPTS) : undefined,
      eas: {
        projectId: "580660fc-f4be-4e11-9775-147bd66a8dce"
      }
    }
  }
};
