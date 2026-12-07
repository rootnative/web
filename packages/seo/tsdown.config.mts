import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/schema/index.ts',
    'src/react/index.ts',
    'src/expo-router/index.ts',
    'src/expo-image/index.ts',
    'src/dom/index.ts',
    'src/node/index.ts',
    'src/node/bin.ts',
  ],
  // A module that two entries import goes into one shared chunk, so `SeoContext` exists once
  // across the `react`, `expo-router`, and `dom` entries. A second copy breaks the provider.
  format: 'esm',
  // The `node` platform keeps `process.env.NODE_ENV` in the output, for the bundler of the app.
  platform: 'node',
  // The syntax level of the earlier output. An older engine of a consumer app still parses it.
  target: 'es2019',
  // The package ships `dist` with no `src`, so a source map would point at no file.
  sourcemap: false,
  dts: { sourcemap: false },
  clean: true,
})
