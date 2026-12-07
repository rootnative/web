import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

import { rootnative } from '@rootnative/web/vite'
import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig, type TestProjectInlineConfiguration } from 'vitest/config'

const require = createRequire(import.meta.url)

// expo-router 58 restricts its `exports` map, and `vendor/` isn't in it. The setup file reaches
// the vendored react-helmet-async through this alias.
const vendoredHelmet = join(
  dirname(require.resolve('expo-router/package.json')),
  'vendor/react-helmet-async/lib/index.esm.js',
)

// The web tests run two times, once on each runtime, as the runtime switch of the docs does.
// The package imports only `react-native`, so an app on either runtime can use it.
const project = (
  name: string,
  config: Omit<TestProjectInlineConfiguration, 'test'>,
): TestProjectInlineConfiguration => ({
  ...config,
  resolve: {
    ...config.resolve,
    alias: { ...config.resolve?.alias, 'expo-router-vendored-helmet': vendoredHelmet },
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom/client',
      '@testing-library/react',
      'expo-router > react-fast-compare',
    ],
    // The setup file replaces both with a mock. The real ones need React Native.
    exclude: ['expo-router', 'expo-image'],
  },
  test: {
    name,
    include: ['src/__tests__/web/**/*.test.tsx'],
    setupFiles: ['vitest.setup.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
})

export default defineConfig({
  test: {
    projects: [
      project('rootnative', { plugins: [react(), rootnative()] }),
      project('react-native-web', {
        plugins: [react()],
        resolve: { alias: { 'react-native': 'react-native-web' } },
        define: { __DEV__: 'true' },
      }),
    ],
  },
})
