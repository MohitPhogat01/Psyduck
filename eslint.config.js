const { defineConfig } = require("eslint/config");
const expo = require("eslint-config-expo/flat");
module.exports = defineConfig([
  expo,
  {
    ignores: [
      "dist/**",
      "dist-native/**",
      "dist-ai/**",
      "dist-api-source/**",
      "test-results/**",
      "playwright-report/**",
      ".expo/**",
    ],
  },
]);
