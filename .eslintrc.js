// https://docs.expo.dev/guides/using-eslint/
module.exports = {
  extends: 'expo',
  env: {
    browser: true,
    node: true,
    es2021: true,
    jest: true,
  },
  globals: {
    logger: 'readonly',
  },
  rules: {
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    'react/prop-types': 'off',
    'react/react-in-jsx-scope': 'off',
  },
  ignorePatterns: ['/dist/*', 'node_modules/*', '.expo/*', 'build/*'],
};
