# @rootnative/web

[![npm](https://img.shields.io/npm/v/@rootnative/web.svg)](https://www.npmjs.com/package/@rootnative/web)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/rootnative/web/blob/main/LICENSE)

A web runtime for React Native apps, in place of react-native-web. You write `react-native`. It runs in the browser as a real web app, with semantic HTML, atomic CSS, server rendering, and SEO tags.

[Status](https://rootnative.org/web/status) lists what ships today, and the [changelog](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) lists the changes in each release.

**Docs: https://rootnative.org/web/**

## Install

### Expo (Metro)

Install `@rootnative/web-expo` under the name `react-native-web`:

```bash
npm install react-native-web@npm:@rootnative/web-expo
```

Add this key to `package.json`, so that Expo doesn't check the version of `react-native-web`:

```json
{
  "expo": {
    "install": {
      "exclude": ["react-native-web"]
    }
  }
}
```

Without the key, `npx expo install --fix` replaces the package with react-native-web, and your web build runs on react-native-web again.

Your app code doesn't change, and you need no Metro config. [Expo](https://rootnative.org/web/expo) shows what works, and a setup with `withRootNative` in your Metro config. To keep react-native-web as a way back, see [Switch between the runtimes](https://rootnative.org/web/from-react-native-web#switch-between-the-runtimes).

### React Native CLI (Metro)

For a React Native app with no Expo, on React Native 0.88:

```bash
npm install @rootnative/web-metro react-dom
```

Wrap your Metro config with `withRootNative`, and add an `index.web.js` that calls `AppRegistry.runApplication`. Then run `npx react-native start`, and open `http://localhost:8081/index.html`. `npx rootnative-web build` writes the production build. [React Native CLI](https://rootnative.org/web/react-native-cli) shows each step.

### Vite

```bash
npm install @rootnative/web
```

React 19 and React DOM 19 are peer dependencies. Add the Vite plugin to `vite.config.ts`. It resolves `react-native` to the package:

```ts
import { rootnative } from '@rootnative/web/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), rootnative()],
})
```

Give TypeScript the same mapping in `src/react-native.d.ts`:

```ts
declare module 'react-native' {
  export * from '@rootnative/web'
}
```

[Installation](https://rootnative.org/web/installation) shows how to mount the app, so that `flex: 1` fills the window.

## From react-native-web

Your app code doesn't change. To move with less risk, keep react-native-web next to the package, and let the environment variable `WEB_RUNTIME` pick the runtime of each build. On Expo, add a file that reads the variable, and use it in your Metro config:

```js
// web-runtime.js
module.exports = process.env.WEB_RUNTIME ?? 'react-native-web'
```

```js
// metro.config.js
const { getDefaultConfig } = require('expo/metro-config')
const { withRootNative } = require('@rootnative/web-expo/metro.cjs')

const runtime = require('./web-runtime')
const config = getDefaultConfig(__dirname)

module.exports = runtime === 'rootnative' ? withRootNative(config) : config
```

With no variable, your users still get react-native-web. Run `WEB_RUNTIME=rootnative npx expo start` to try `@rootnative/web`. When you're ready, make `'rootnative'` the default. To go back, build with `WEB_RUNTIME=react-native-web`, with no code change.

[Switch between the runtimes](https://rootnative.org/web/from-react-native-web#switch-between-the-runtimes) shows the switch for Jest, the React Native CLI, and Vite, and the move in stages. [From react-native-web](https://rootnative.org/web/from-react-native-web) lists the changes you make and the workarounds you can remove.

## Example

```tsx
import { StyleSheet, Text, View } from 'react-native'

export function App() {
  return (
    <View role="main" style={styles.screen}>
      <Text role="heading" aria-level={1} style={styles.title}>
        Hello from React Native
      </Text>
      <Text href="/about">About</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  title: { fontSize: 24 },
})
```

In the browser, this is a `<main>` with an `<h1>` and an `<a href="/about">`, styled with atomic CSS classes. The same code runs on iOS and Android.

## Benchmarks

Three apps moved from react-native-web 0.21 to `@rootnative/web`. In each app, the script time at load is 8–20 % lower, and the JavaScript is 2–4 % smaller after gzip. With static output, the server HTML is 31–57 % smaller after gzip. Some interactions cost more style work. [Benchmarks](https://rootnative.org/web/benchmarks) gives every number, also the worse ones.

## Try it on your app

Try the package on your app, and tell us how it runs. [Try it on your app](https://rootnative.org/web/try-it) lists what to check, and the [issue forms](https://github.com/rootnative/web/issues/new/choose) take your report.

## For AI agents

This package ships `llms.txt`. `node_modules/@rootnative/web/llms.txt` describes the API of the version you installed. The docs site has [llms-full.txt](https://rootnative.org/web/llms-full.txt) with every page.

## License

[MIT](https://github.com/rootnative/web/blob/main/LICENSE)
