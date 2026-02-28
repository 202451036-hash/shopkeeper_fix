module.exports = function (api) {
  api.cache(true);
  
  const shouldRemoveConsole = process.env.REMOVE_CONSOLE === 'true';
  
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
