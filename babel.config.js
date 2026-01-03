module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    plugins: [
      process.env.NODE_ENV === 'production' && [
        '@babel/plugin-transform-remove-console',
        { exclude: ['error', 'warn'] }
      ]
    ].filter(Boolean),
  };
};
