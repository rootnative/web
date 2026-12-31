---
id: from-react-native-web
title: From react-native-web
description: Move an app from react-native-web to @rootnative/web, step by step. The install for each setup, a switch between the two runtimes, the changes you make, the workarounds you can remove, the behavior that changes, and the errors and warnings you can see.
---

# From react-native-web

Your app code stays the same when you move from react-native-web. But react-native-web leaves out some behavior of React Native, so an app often has web-only code for these gaps. Do these steps in order:

1. [Install the package for your setup](#install-the-package-for-your-setup), and remove react-native-web. To keep a way back, keep react-native-web and add a [switch between the runtimes](#switch-between-the-runtimes).
2. [Move your tests](#move-your-tests), if Jest runs them on the web.
3. [Make the changes](#changes-you-make) for the parts of react-native-web that React Native doesn't have.
4. [Remove the workarounds](#workarounds-you-can-remove) that aren't necessary now.
5. [Check the behavior that changes](#behavior-that-changes) with no change in your code.

If you see an error or a warning on the way, find its text in [Errors and warnings](#errors-and-warnings).

This page compares with react-native-web 0.22. Where 0.21 differs, the row says so.

## Install the package for your setup

| Your app runs on                                 | Do this                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expo, also with Expo Router                      | Install `@rootnative/web-expo`, remove react-native-web, and wrap your Metro config with `withRootNative`. See [Expo](/expo#install).                                                                                                                                                                                                                                                                           |
| The React Native CLI, with a bundler for the web | Install `@rootnative/web-metro`, and remove react-native-web and the web bundler that you added for it. Metro builds the web app. See [React Native CLI](/react-native-cli).                                                                                                                                                                                                                                    |
| Vite                                             | Install `@rootnative/web`, and add its plugin. Remove react-native-web and the alias from `react-native` to it in `vite.config.ts`. An entry file that calls `AppRegistry.runApplication` keeps the call. The app renders with no view around it, so give the root element the flex layout of [Mount your app](/installation#mount-your-app). See [Vite](/installation#vite) and [`AppRegistry`](/appregistry). |

You don't change an import of `react-native` in your code. Each setup sends that name to `@rootnative/web` on the web.

## Switch between the runtimes

You can keep react-native-web in your app and add `@rootnative/web` next to it. Then the environment variable `WEB_RUNTIME` picks the runtime of each build. You can try `@rootnative/web` on your main branch, and go back with no code change.

### Expo

Install `@rootnative/web-expo`, and keep react-native-web:

```bash npm2yarn
npm install @rootnative/web-expo
```

Add a file that reads the variable. When the variable isn't set, the app runs on react-native-web, so the app doesn't change:

```js title="web-runtime.js"
module.exports = process.env.WEB_RUNTIME ?? 'react-native-web'
```

In `metro.config.js`, wrap the config with `withRootNative` only for `@rootnative/web`:

```js title="metro.config.js"
const { getDefaultConfig } = require('expo/metro-config')
const { withRootNative } = require('@rootnative/web-expo/metro.cjs')

const runtime = require('./web-runtime')
const config = getDefaultConfig(__dirname)

module.exports = runtime === 'rootnative' ? withRootNative(config) : config
```

If Jest runs your web tests, map the names of [Tests](/expo#tests) only for `@rootnative/web`. Keep its `transformIgnorePatterns` for both runtimes:

```js title="jest.config.js"
const runtime = require('./web-runtime')

module.exports = {
  preset: 'jest-expo/web',
  moduleNameMapper:
    runtime === 'rootnative'
      ? {
          '^react-native$': '@rootnative/web-expo',
          '^react-native-web$': '@rootnative/web-expo',
          '^react-native-web/(.*)$': '@rootnative/web-expo/$1',
        }
      : {},
  // ...
}
```

Set `WEB_RUNTIME` in the shell, or in the settings of your build. You don't need to clear the cache of Metro when you change the runtime:

| Task                                      | Command                                                 |
| ----------------------------------------- | ------------------------------------------------------- |
| Start the dev server on `@rootnative/web` | `WEB_RUNTIME=rootnative npx expo start`                 |
| Run the web tests on `@rootnative/web`    | `WEB_RUNTIME=rootnative npx jest`                       |
| Export the app on `@rootnative/web`       | `WEB_RUNTIME=rootnative npx expo export --platform web` |

### React Native CLI

Keep the web bundler that you use with react-native-web, and add `@rootnative/web-metro` as [React Native CLI](/react-native-cli) shows. Your bundler builds the app on react-native-web, and Metro builds it on `@rootnative/web`. You deploy the build that you want, so you need no variable.

### Vite

Use the plugin when `WEB_RUNTIME` is `rootnative`, and your react-native-web config when it isn't:

```ts title="vite.config.ts"
import { rootnative } from '@rootnative/web/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const runtime = process.env.WEB_RUNTIME ?? 'react-native-web'

export default defineConfig(
  runtime === 'rootnative'
    ? { plugins: [react(), rootnative()] }
    : { plugins: [react()], resolve: { alias: { 'react-native': 'react-native-web' } } },
)
```

Put the rest of your react-native-web config in the second object. The [types](/installation#add-the-types) and the [root element](/installation#mount-your-app) of Installation work with react-native-web too, so add them for both runtimes.

### Move in stages

1. Make the [changes](#changes-you-make). They work on react-native-web too, with one exception: it ignores `aria-disabled` on `Pressable`, `TouchableOpacity`, and `TouchableHighlight`. On these, use the `disabled` prop.
2. Merge the switch. With no variable set, your users still get react-native-web.
3. Check the app on `@rootnative/web`: the dev server, the tests, and a preview build. Also check the [behavior that changes](#behavior-that-changes). [What to check](/try-it#what-to-check) lists the areas.
4. Change the default to `'rootnative'`. To go back, build with `WEB_RUNTIME=react-native-web`.
5. When you don't need the way back, remove react-native-web and the switch. Then [remove the workarounds](#workarounds-you-can-remove).

Keep your workarounds while both runtimes are in the app, because react-native-web needs them. On `@rootnative/web`, a workaround runs together with the behavior that it stands in for, so check each one there. For example, an `onKeyDown` that presses on Space calls `onPress` two times, unless it calls `preventDefault()`.

## Move your tests

Under Jest, Expo's Babel preset and the `jest-expo/web` preset send each import of `react-native` to react-native-web. Map `react-native` and react-native-web to `@rootnative/web-expo` in your Jest config, or your web tests can't find these files. See [Tests](/expo#tests) for the config.

## Changes you make

| Your app uses                                                                       | Change                                                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flat accessibility props, such as `accessibilityDisabled`                           | Use the `aria-*` prop, such as `aria-disabled`. React Native doesn't have the flat props, so this package drops them. react-native-web 0.22 removed them too, so an app on 0.22 has this change already. In development, a warning names the prop to use. See [Props from react-native-web](/compat#props-from-react-native-web). |
| `CheckBox`, `Picker`, `ProgressBar`, or another name that only react-native-web has | Use a library or your own component. These names aren't React Native APIs, so `@rootnative/web` doesn't export them. react-native-web 0.22 removed these three too. Under Expo, they load as stubs that throw on use: see [Names that load as stubs](/expo#names-that-load-as-stubs).                                             |
| `@expo/html-elements`                                                               | Give `View` and `Text` a `role`. See [Semantic HTML](/semantic-html). The library imports internal files of react-native-web, so the bundle fails.                                                                                                                                                                                |

## Workarounds you can remove

In each row, react-native-web leaves out the behavior, and `@rootnative/web` has it. So web-only code that stands in for the behavior isn't necessary.

| Behavior                                                                                   | react-native-web                                                                          | `@rootnative/web`                                                                                                                                                           | Remove                                                                                                                                  |
| ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Space on a focused `Pressable` that isn't `role="button"`                                  | 0.21: doesn't press. 0.22: presses only a `checkbox`, a `radio`, a `switch`, and a `tab`. | Presses, as Enter does.                                                                                                                                                     | An `onKeyDown` that presses on Space. If it calls `preventDefault()`, it does no harm. Else each Space press calls `onPress` two times. |
| `Alert.alert`                                                                              | Does nothing.                                                                             | Shows a dialog with the title, the message, and the buttons. See [Alert](/alert).                                                                                           | A `window.alert` or a `window.confirm` that stands in for it.                                                                           |
| `Keyboard` events and `KeyboardAvoidingView`                                               | No event fires, and `KeyboardAvoidingView` doesn't move.                                  | `keyboardDidShow` and `keyboardDidHide` fire for the on-screen keyboard of a phone or a tablet, and `KeyboardAvoidingView` moves out of its way. See [Keyboard](/keyboard). | Web-only code that reads the height of the keyboard, for example from `window.visualViewport`.                                          |
| `snapToInterval` and `snapToOffsets` of a `ScrollView`                                     | Ignored. Only `pagingEnabled` snaps.                                                      | All three snap. With a finger, a pen, or the mouse wheel, the browser's own scroll snap stops the scroll on a snap offset. See [ScrollView](/scrollview#props).             | `scrollSnapType` and `scrollSnapAlign` styles that stand in for them.                                                                   |
| `onScrollBeginDrag`, `onScrollEndDrag`, `onMomentumScrollBegin`, and `onMomentumScrollEnd` | Never fire.                                                                               | Fire. See [ScrollView](/scrollview).                                                                                                                                        | Touch events or timers that stand in for them.                                                                                          |

## Behavior that changes

These rows change what your app does, with no change in your code.

| Behavior                                    | react-native-web                                                                                    | `@rootnative/web`                                                                                                                                                                                                                                                                              |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A `Text` in a row                           | 0.21 shrinks it to fit the row. 0.22 keeps its width, and a long text runs off the row on one line. | As on native: it keeps its width, at most the width of its parent, so a long text wraps there. Add `flexShrink: 1` where it must shrink. See [In a row](/text#in-a-row).                                                                                                                       |
| `accessible={false}`                        | Ignored.                                                                                            | As on native: the element has no role, no name, and no description, and a component that you can press has no default tab stop. Its children stay as they are.                                                                                                                                 |
| `AccessibilityInfo.isScreenReaderEnabled()` | Resolves `true`.                                                                                    | Resolves `false`, because a browser doesn't tell a page. A feature that shows only for screen reader users doesn't show on the web. See [AccessibilityInfo](/accessibilityinfo).                                                                                                               |
| `RefreshControl`                            | Renders a plain view. A pull does nothing.                                                          | A pull with a finger calls `onRefresh`. A mouse, a pen, or a keyboard has no pull, so keep a refresh button. See [RefreshControl](/refreshcontrol).                                                                                                                                            |
| A tap outside a focused `TextInput`         | The browser moves the focus, so the keyboard hides.                                                 | The keyboard stays, as on native. Inside a `ScrollView`, `keyboardShouldPersistTaps` decides. See [A tap outside the field](/textinput#a-tap-outside-the-field).                                                                                                                               |
| The size of text                            | Stays in `px`. The user's font-size setting doesn't change it.                                      | Follows the user's font-size setting, as on native. A `font-size` on `<html>`, such as `62.5%`, changes all text. To keep `px`, see [Keep the sizes in px](/text#keep-the-sizes-in-px).                                                                                                        |
| `accessibilityRole="search"`                | Renders `role="search"`, the landmark.                                                              | Renders `role="searchbox"`, the role of a search field, which is React Native's meaning of the name. For a landmark around a search field, use `role="search"`. React Native's `Role` type doesn't have it, so TypeScript needs a cast. See [Semantic HTML](/semantic-html#accessibilityrole). |

Libraries written for react-native-web send some props and import some exports that React Native doesn't have, such as `hrefAttrs`, `dataSet`, and `unstable_createElement`. See [Compat exports](/compat) for what this package does with them.

## Errors and warnings

Find the text that you see in the terminal, the test output, or the browser console.

| Text                                                                                                 | Where           | Cause                                                                                                                | Do this                                                                                                                 |
| ---------------------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `react-native-web is not installed. Some React Native components may not work on web without it.`    | Expo's terminal | Expo's CLI looks for react-native-web on each start or export of the web target.                                     | Nothing. Don't install react-native-web: the bundle doesn't use it. See [Expo](/expo#install).                          |
| `Unable to resolve "react-native-web/dist/…"`                                                        | Metro           | A library imports an internal file of react-native-web that the package doesn't have.                                | For `@expo/html-elements`, see [Changes you make](#changes-you-make). For another library, see [Libraries](/libraries). |
| `Cannot find module 'react-native-web/dist/exports/View'`, or another `react-native-web/dist/…` path | Jest            | Expo's Babel preset rewrites each import of `react-native` to a file of react-native-web, which isn't installed now. | Map `react-native` and react-native-web to `@rootnative/web-expo`. See [Move your tests](#move-your-tests).             |
| `Picker is not in @rootnative/web yet`, or the same text with another name                           | Browser console | Your code, or a library, uses a name that only react-native-web has. Under Expo, the name is a stub.                 | Use a library or your own component. See [Names that load as stubs](/expo#names-that-load-as-stubs).                    |
| `accessibilityDisabled is a react-native-web prop`, or the same text with another flat prop          | Browser console | A flat accessibility prop of react-native-web. The package drops it. The warning shows in development.               | Use the `aria-*` prop that the warning names. See [Props from react-native-web](/compat#props-from-react-native-web).   |
