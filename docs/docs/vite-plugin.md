---
id: vite-plugin
title: Vite plugin
description: What rootnative() from @rootnative/web/vite changes in your Vite config and your code, and the config for a setup without it.
---

# Vite plugin

`rootnative()` from `@rootnative/web/vite` sets up Vite 8 for a React Native app. It has one option, [`worklets`](#worklets), for an app that uses Reanimated.

```ts title="vite.config.ts"
import { rootnative } from '@rootnative/web/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), rootnative()],
})
```

## What it does

| Part                  | What it does                                                                                                                                                                                                                                                  |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `react-native` alias  | Resolves the import name `react-native` to `@rootnative/web`. Only the exact name: a deep import such as `react-native/Libraries/Image` doesn't resolve.                                                                                                      |
| Assets registry alias | Resolves `@react-native/assets-registry/registry` to `@rootnative/web/assets-registry`. Libraries such as `react-native-svg` import that module on the web.                                                                                                   |
| Reanimated aliases    | Resolves the `react-native-web` module name, which Reanimated 4.8 imports, to this package. Resolves two `react-native-web` internal files, which Reanimated 4.7 reads its web style helpers from, to `@rootnative/web/style`. See [Compat exports](/compat). |
| `expo-font` alias     | Resolves `expo-font` to a module that throws, as a missing module does, so a project with Expo installed still builds. See [Expo modules](#expo-modules).                                                                                                     |
| Icon fonts            | Adds the font of each icon set of `@react-native-vector-icons` to the page, which the package loads only through Expo. See [Icon fonts](#icon-fonts).                                                                                                         |
| `.web` files          | Resolves `Button.web.tsx` before `Button.tsx` for an import of `./Button`, as Metro does for the web. Each extension gets a `.web` variant in front. Pre-bundled dependencies get the same list, so a library loads its `.web.js` files.                      |
| `__DEV__`             | Defines the React Native global: `true` on the dev server, `false` in a production build. It follows `NODE_ENV`, as React's development mode does. Pre-bundled dependencies get it too.                                                                       |
| `global`              | Defines React Native's name for the global object as `globalThis`. Reanimated and Worklets read it. Pre-bundled dependencies get it too.                                                                                                                      |
| `Platform.OS`         | Puts `'web'` in place of each `Platform.OS` read, so the minifier drops the code of the other platforms.                                                                                                                                                      |

Your own config wins. A `react-native` or `expo-font` alias, or a `__DEV__` or `global` define in your config, keeps its value. A `resolve.extensions` list of your own gets the `.web` variants in front.

TypeScript doesn't read the Vite config. For `.web` files, add `moduleSuffixes` to `tsconfig.json`, as [Installation](/installation#add-the-types) shows.

## `worklets`

Reanimated needs the Babel plugin of `react-native-worklets`. Without it, the first Reanimated hook throws. A library built on Reanimated, such as `@rootnative/inertia`, needs it too. Metro runs that plugin through the Babel preset of the app. Vite doesn't run Babel, so set the option:

```ts title="vite.config.ts"
export default defineConfig({
  plugins: [react(), rootnative({ worklets: true })],
})
```

Your app must have `react-native-worklets`, which Reanimated needs anyway, and `@babel/core`:

```bash npm2yarn
npm install --save-dev @babel/core
```

A package manager that installs peer dependencies, such as pnpm or npm, has `@babel/core` already, because it's a peer of `react-native-worklets`.

| What                 | Behavior                                                                                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Which files          | Your code and the libraries. The plugin runs Babel only on a file that has a `'worklet'` directive, imports Reanimated or Worklets, or calls a Reanimated hook. Every other file skips Babel. |
| Pre-bundled packages | The dependency optimizer gets the same step, so a library with worklets works on the dev server.                                                                                              |
| Your Babel config    | Not read. The step runs only the Worklets plugin. Don't add `react-native-worklets/plugin` to a Babel config of your own for the same files.                                                  |
| A missing package    | The first file with a worklet stops the build with an error that names the package.                                                                                                           |
| Default              | `false`. An app with no Reanimated doesn't need Babel.                                                                                                                                        |

## `Platform.OS`

The plugin changes a read of `Platform.OS` when `Platform` comes from `react-native` or `@rootnative/web`. Named, renamed, and namespace imports all count:

```tsx
import { Platform } from 'react-native'

const label = Platform.OS === 'ios' ? 'iPhone' : 'Web'
// The build sees 'web' === 'ios', so only 'Web' stays in the bundle.
```

At run time `Platform.OS` is `'web'` anyway, so only the bundle size changes. Some reads keep their code, for example when a local variable in the same file has the name `Platform`. On the dev server, pre-bundled dependencies keep their reads too. `Platform.select` keeps its code.

## Expo modules

The icon sets of `@react-native-vector-icons` load `expo-font` in a `try` block, when Expo runs the app. The bundler still follows that import when `expo-font` is installed, for example when a native Expo app shares your project. `expo-font` loads `expo-modules-core`, whose JavaScript imports names that only its type files declare, such as `EventEmitter`. So the build stops with `MISSING_EXPORT` errors.

So the plugin resolves `expo-font` to a module that throws, as a missing module does. The icon set then goes on without it. The dev server and its pre-bundled dependencies get the same alias.

An import of `expo-font` in your own code throws an error with a link to this section. The fonts of the icon sets come from the plugin: see [Icon fonts](#icon-fonts).

## Icon fonts

An icon set of `@react-native-vector-icons` knows the URL of its font, but it loads the font only through Expo. With no Expo, each icon is an empty box.

So the plugin adds one step to `createIconSet` in `@react-native-vector-icons/common`: in the browser, it adds a `FontFace` with the font of the set to `document.fonts`, under the family that the icons ask for. An icon set that you make with `createIconSet` and a `fontSource` gets its font too. A family that the page has already keeps its font. The dev server and its pre-bundled dependencies get the same step.

If a new version of the package changes that code, the plugin changes nothing and warns once in the terminal. Then add the font in your app, as [Icon fonts](/libraries#icon-fonts) shows.

## Server rendering

With Vite's server rendering, the plugin applies to your app code on the server too.

Vite leaves most dependencies to Node, and Node doesn't get the `__DEV__` define. A dependency that reads `__DEV__` then throws a `ReferenceError` on the server. Add that dependency to `ssr.noExternal`, so that Vite transforms it:

```ts title="vite.config.ts"
export default defineConfig({
  plugins: [react(), rootnative()],
  ssr: { noExternal: ['some-library'] },
})
```

## Without the plugin

With another bundler, or without the plugin, set up the alias, the `.web` extensions, `__DEV__`, and `global` yourself. In Vite:

```ts title="vite.config.ts"
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const defaults = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json']
const extensions = [...defaults.map((extension) => `.web${extension}`), ...defaults]
const define = {
  __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production'),
  global: 'globalThis',
}

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [{ find: /^react-native$/, replacement: '@rootnative/web' }],
    extensions,
  },
  define,
  // The dependency optimizer has its own `define` and extension list, so pre-bundled
  // libraries need them too.
  optimizeDeps: { rolldownOptions: { transform: { define }, resolve: { extensions } } },
})
```

`Platform.OS` then stays a read at run time. It still returns `'web'`.

If your project has `expo-font` installed and uses an icon set, alias `expo-font` to a file of your own that throws an error. See [Expo modules](#expo-modules). Each icon set also needs its font from your app: see [Icon fonts](/libraries#icon-fonts).

A library that needs a [compat entry](/compat) also needs its alias. The plugin adds these four:

| Import name                                                                    | Alias to                                                  |
| ------------------------------------------------------------------------------ | --------------------------------------------------------- |
| `@react-native/assets-registry/registry`                                       | `@rootnative/web/assets-registry`                         |
| `react-native-web/dist/cjs/exports/StyleSheet/compiler/createReactDOMStyle.js` | `@rootnative/web/style`                                   |
| `react-native-web/dist/cjs/exports/StyleSheet/preprocess.js`                   | `@rootnative/web/style`                                   |
| `react-native-web`                                                             | `@rootnative/web/internal/compat/reactNativeWeb/index.js` |
