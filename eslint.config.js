// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // The Edge Functions are Deno code, checked with `npm run check:functions`
    ignores: ['dist/*', 'supabase/functions/**'],
  },
]);