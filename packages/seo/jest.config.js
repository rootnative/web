// The native tests. The web tests in `src/__tests__/web/` run in Vitest, in a browser, once on
// each web runtime: see `vitest.config.mts`.
/** @type {import('jest').Config} */
module.exports = {
  preset: '@react-native/jest-preset',
  // Only `src`: `tsc -b` writes a `.d.ts` of each test to `.tsbuild/__tests__/`, and Jest takes
  // each file under a `__tests__` folder as a test.
  roots: ['<rootDir>/src'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  // pnpm keeps each package in `node_modules/.pnpm/<name>@<version>/node_modules/<name>`, so the
  // pattern lets `.pnpm` through and then tests the inner folder.
  transformIgnorePatterns: [
    'node_modules/(?!(\\.pnpm|(jest-)?react-native|@react-native(-community)?|expo-router)/)',
  ],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/src/__tests__/web/'],
}
