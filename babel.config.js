module.exports = function (api) {
  api.cache(true);
  
  // Console removal is DISABLED by default to preserve debugging capabilities
  // To enable console removal for production builds, set REMOVE_CONSOLE=true
  // Example: REMOVE_CONSOLE=true expo build:android
  // TEMPORARILY DISABLED DUE TO MODULE RESOLUTION ISSUES
  const shouldRemoveConsole = false; // process.env.REMOVE_CONSOLE === 'true';
  
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    plugins: [
      shouldRemoveConsole && [
        'babel-plugin-transform-remove-console',
        { exclude: ['error', 'warn'] }
      ]
    ].filter(Boolean),
  };
};
