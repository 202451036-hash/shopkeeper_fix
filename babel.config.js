module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    plugins: [
      // Removed incompatible react-native-worklets plugin
      "react-native-reanimated/plugin",
    ],

  };
};