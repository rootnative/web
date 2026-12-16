<p align="center">
  <a href="https://rootnative.org/web/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/brand/web-mark-dark.svg" />
      <img src="assets/brand/web-mark.png" alt="Root Native Web logo" width="112" height="112" />
    </picture>
  </a>
</p>

<h1 align="center">Root Native Web</h1>

<p align="center">
  <a href="https://www.npmjs.com/package/@rootnative/web"><img src="https://img.shields.io/npm/v/@rootnative/web?label=npm&logo=npm&color=E11D48" alt="npm version of @rootnative/web" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-E11D48" alt="MIT license" /></a>
</p>

<p align="center">
  <a href="https://rootnative.org/ui/demo/"><img src="assets/docs/demo-in-browser.gif" alt="A React Native app in a desktop browser on @rootnative/web: a search finds the Switch component, its page opens, the switches toggle, and the app turns dark and light again" width="100%" /></a>
</p>

<p align="center"><sub>A React Native app with 40 components, running in the browser on <code>@rootnative/web</code>. <a href="https://rootnative.org/ui/demo/">Open it live</a>.</sub></p>

A web runtime for React Native apps, in place of react-native-web. You write `react-native`, and `@rootnative/web` runs it in the browser as a real web app.

[Status](https://rootnative.org/web/status) lists what ships today, and the [changelog](packages/web/CHANGELOG.md) lists the changes in each release.

**Docs: https://rootnative.org/web/**

## Why

[react-native-web](https://github.com/necolas/react-native-web) tracks React Native and stops there. This project starts from the browser and asks a different question: what does a React Native app need to be a good web app?

- **Parity first.** Every `react-native` export that ships behaves as it does on iOS and Android.
- **Web second, behind the same API.** Semantic HTML, SEO, server rendering, DOM events, logical CSS properties, and the browser features that native doesn't have.
- **Modern only.** TypeScript, ESM, React 19. No Flow, no CommonJS, no `findDOMNode`, no `forwardRef`.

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

Your app code doesn't change, and you need no Metro config. [Expo](https://rootnative.org/web/expo) shows what works, and a setup with `withRootNative` in your Metro config. To keep react-native-web as a way back, see [From react-native-web](#from-react-native-web).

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

## Learn more

- [Status](https://rootnative.org/web/status): what ships, what's planned, and what's out of scope.
- [Semantic HTML](https://rootnative.org/web/semantic-html), [Styles](https://rootnative.org/web/styles), [Server rendering](https://rootnative.org/web/server-rendering), and [SEO](https://rootnative.org/web/seo).
- One page for each [component](https://rootnative.org/web/view) and [API](https://rootnative.org/web/stylesheet).
- For AI agents: [llms.txt](https://rootnative.org/web/llms.txt) and [llms-full.txt](https://rootnative.org/web/llms-full.txt). The package ships `llms.txt` too, so `node_modules/@rootnative/web/llms.txt` describes the version you installed.

## Development

```sh
pnpm install
pnpm --filter @rootnative/playground dev # one route per component
pnpm docs:dev # the docs site
pnpm test # Vitest in a real Chromium
pnpm lint
pnpm typecheck
pnpm build
pnpm preflight # every CI gate, in the order CI runs them
```

The monorepo uses pnpm, TypeScript 7, tsdown, Vitest 5 in browser mode with Playwright, oxlint, Prettier, and Docusaurus.

```
packages/
  web/          @rootnative/web
  web-expo/     @rootnative/web-expo, for an Expo app
  web-metro/    @rootnative/web-metro, for a React Native app with no Expo
  seo/          @rootnative/seo, what a crawler reads from a web export
  playground/   Vite app with one route per component
  expo-demo/    Expo app for check:expo
  metro-demo/   React Native CLI app for check:metro
  seo-demo/     Expo app for check:seo
docs/           the docs site
scripts/        the llms, brand, and check scripts
```

Each component lives in one folder with its types and its tests.

After you change a docs page, run `pnpm build:llms`. It writes `docs/static/llms-full.txt` and copies `docs/static/llms.txt` into the package. CI fails when they don't match the pages. After an API change, also edit `docs/static/llms.txt`, which is written by hand.

CI runs `pnpm preflight`, which includes three release checks. `pnpm check:versions` checks that the CHANGELOG and the Status page name the version in `packages/web/package.json`, and `pnpm check:versions:fix` repairs the link footer and the Status line. `pnpm check:artifact` runs after the build and checks that the npm tarball has each file that `exports` names. `pnpm check:consumer` puts that tarball into the small app in `e2e/consumer`, checks its types, builds it with the Vite plugin, and opens the page in Chromium.

## License

[MIT](./LICENSE)
