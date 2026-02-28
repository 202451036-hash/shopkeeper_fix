const expoConfig = require("eslint-config-expo");

module.exports = [
  ...(Array.isArray(expoConfig) ? expoConfig : [expoConfig]),
  {
    ignores: ["dist/*"],
  },
];
