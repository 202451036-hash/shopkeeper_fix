export default {
  expo: {
    name: "shopkeeper",
    slug: "shopkeeper",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "automatic",
    scheme: "shopkeeper",
    jsEngine: "hermes",
    platforms: ["ios", "android"],
    assetBundlePatterns: ["**/*"],
    ios: {
      supportsTablet: true
    },
    android: {
      adaptiveIcon: {
        backgroundColor: "#ffffff"
      }
    },
    extra: {
      BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL,
      DEV_BACKEND_URL: process.env.EXPO_PUBLIC_DEV_BACKEND_URL,
      NODE_ENV: process.env.NODE_ENV,
      API_TIMEOUT: process.env.API_TIMEOUT ? parseInt(process.env.API_TIMEOUT) : undefined,
      MAX_RETRY_ATTEMPTS: process.env.MAX_RETRY_ATTEMPTS ? parseInt(process.env.MAX_RETRY_ATTEMPTS) : undefined,
    }
  }
};
