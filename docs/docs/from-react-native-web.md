---
id: from-react-native-web
title: From react-native-web
description: Move an app from react-native-web to @rootnative/web, step by step. The install for each setup, the changes you make, the workarounds you can remove, the behavior that changes, and the errors and warnings you can see.
---

# From react-native-web

Your app code stays the same when you move from react-native-web. But react-native-web leaves out some behavior of React Native, so an app often has web-only code for these gaps. Do these steps in order:

1. [Install the package for your setup](#install-the-package-for-your-setup), and remove react-native-web.
2. [Move your tests](#move-your-tests), if Jest runs them on the web.
3. [Make the changes](#changes-you-make) for the parts of react-native-web that React Native doesn't have.
4. [Remove the workarounds](#workarounds-you-can-remove) that aren't necessary now.
5. [Check the behavior that changes](#behavior-that-changes) with no change in your code.

If you see an error or a warning on the way, find its text in [Errors and warnings](#errors-and-warnings).

This page compares with react-native-web 0.21.

## Install the package for your setup

| Your app runs on                                 | Do this                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expo, also with Expo Router                      | Install `@rootnative/web-expo`, remove react-native-web, and wrap your Metro config with `withRootNative`. See [Expo](/expo#install).                                                                                                                                                                                                                                                         |
| The React Native CLI, with a bundler for the web | Install `@rootnative/web-metro`, and remove react-native-web and the web bundler that you added for it. Metro builds the web app. See [React Native CLI](/react-native-cli).                                                                                                                                                                                                                  |
| Vite                                             | Install `@rootnative/web`, and add its plugin. Remove react-native-web and the alias from `react-native` to it in `vite.config.ts`. If your entry file calls `AppRegistry.runApplication`, render your app with `createRoot` from `react-dom/client` in its place: `@rootnative/web` has no `AppRegistry`. See [Vite](/installation#vite) and [Mount your app](/installation#mount-your-app). |

You don't change an import of `react-native` in your code. Each setup sends that name to `@rootnative/web` on the web.

## Move your tests

The `jest-expo/web` preset maps `react-native` to react-native-web. Map `react-native` to `@rootnative/web-expo` in your Jest config, or your web tests can't find `react-native`. See [Tests](/expo#tests) for the config.

## Changes you make

| Your app uses                                                                                          | Change                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Flat accessibility props, such as `accessibilityDisabled`                                              | Use the `aria-*` prop, such as `aria-disabled`. React Native doesn't have the flat props, so this package drops them. In development, a warning names the prop to use. See [Props from react-native-web](/compat#props-from-react-native-web). |
| `CheckBox`, `Picker`, `ProgressBar`, or another name that only react-native-web has                    | Use a library or your own component. These names aren't React Native APIs, so `@rootnative/web` doesn't export them. Under Expo, they load as stubs that throw on use: see [Names that load as stubs](/expo#names-that-load-as-stubs).         |
| `@expo/html-elements`                                                                                  | Give `View` and `Text` a `role`. See [Semantic HTML](/semantic-html). The library imports internal files of react-native-web, so the bundle fails.                                                                                             |
| The responder props on a `View` or a `Text`, such as `onStartShouldSetResponder` and `onResponderMove` | Use `PanResponder`, and spread its `panHandlers` on the view. React Native has these props, but `@rootnative/web` doesn't support them yet, so it drops them. See [Props that don't work yet](/status#props-that-dont-work-yet).               |

## Workarounds you can remove

In each row, react-native-web leaves out the behavior, and `@rootnative/web` has it. So web-only code that stands in for the behavior isn't necessary.

| Behavior                                                                                   | react-native-web                                         | `@rootnative/web`                                                                                                                                                           | Remove                                                                                                                                  |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Space on a focused `Pressable` that isn't `role="button"`                                  | Doesn't press. Only Enter presses.                       | Presses, as Enter does.                                                                                                                                                     | An `onKeyDown` that presses on Space. If it calls `preventDefault()`, it does no harm. Else each Space press calls `onPress` two times. |
| `Alert.alert`                                                                              | Does nothing.                                            | Shows a dialog with the title, the message, and the buttons. See [Alert](/alert).                                                                                           | A `window.alert` or a `window.confirm` that stands in for it.                                                                           |
| `Keyboard` events and `KeyboardAvoidingView`                                               | No event fires, and `KeyboardAvoidingView` doesn't move. | `keyboardDidShow` and `keyboardDidHide` fire for the on-screen keyboard of a phone or a tablet, and `KeyboardAvoidingView` moves out of its way. See [Keyboard](/keyboard). | Web-only code that reads the height of the keyboard, for example from `window.visualViewport`.                                          |
| `snapToInterval` and `snapToOffsets` of a `ScrollView`                                     | Ignored. Only `pagingEnabled` snaps.                     | All three snap. With a finger, a pen, or the mouse wheel, the browser's own scroll snap stops the scroll on a snap offset. See [ScrollView](/scrollview#props).             | `scrollSnapType` and `scrollSnapAlign` styles that stand in for them.                                                                   |
| `onScrollBeginDrag`, `onScrollEndDrag`, `onMomentumScrollBegin`, and `onMomentumScrollEnd` | Never fire.                                              | Fire. See [ScrollView](/scrollview).                                                                                                                                        | Touch events or timers that stand in for them.                                                                                          |

## Behavior that changes

These rows change what your app does, with no change in your code.

| Behavior                                    | react-native-web                                    | `@rootnative/web`                                                                                                                                                                                                                                                                              |
| ------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AccessibilityInfo.isScreenReaderEnabled()` | Resolves `true`.                                    | Resolves `false`, because a browser doesn't tell a page. A feature that shows only for screen reader users doesn't show on the web. See [AccessibilityInfo](/accessibilityinfo).                                                                                                               |
| `RefreshControl`                            | Renders a plain view. A pull does nothing.          | A pull with a finger calls `onRefresh`. A mouse, a pen, or a keyboard has no pull, so keep a refresh button. See [RefreshControl](/refreshcontrol).                                                                                                                                            |
| A tap outside a focused `TextInput`         | The browser moves the focus, so the keyboard hides. | The keyboard stays, as on native. Inside a `ScrollView`, `keyboardShouldPersistTaps` decides. See [A tap outside the field](/textinput#a-tap-outside-the-field).                                                                                                                               |
| `accessibilityRole="search"`                | Renders `role="search"`, the landmark.              | Renders `role="searchbox"`, the role of a search field, which is React Native's meaning of the name. For a landmark around a search field, use `role="search"`. React Native's `Role` type doesn't have it, so TypeScript needs a cast. See [Semantic HTML](/semantic-html#accessibilityrole). |

Libraries written for react-native-web send some props and import some exports that React Native doesn't have, such as `hrefAttrs`, `dataSet`, and `unstable_createElement`. See [Compat exports](/compat) for what this package does with them.

## Errors and warnings

Find the text that you see in the terminal, the test output, or the browser console.

| Text                                                                                              | Where           | Cause                                                                                                  | Do this                                                                                                                 |
| ------------------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `react-native-web is not installed. Some React Native components may not work on web without it.` | Expo's terminal | Expo's CLI looks for react-native-web on each start or export of the web target.                       | Nothing. Don't install react-native-web: the bundle doesn't use it. See [Expo](/expo#install).                          |
| `Unable to resolve "react-native-web/dist/…"`                                                     | Metro           | A library imports an internal file of react-native-web that the package doesn't have.                  | For `@expo/html-elements`, see [Changes you make](#changes-you-make). For another library, see [Libraries](/libraries). |
| `Could not locate module react-native mapped as`                                                  | Jest            | The `jest-expo/web` preset maps `react-native` to react-native-web, which isn't installed now.         | Map `react-native` to `@rootnative/web-expo`. See [Move your tests](#move-your-tests).                                  |
| `Picker is not in @rootnative/web yet`, or the same text with another name                        | Browser console | Your code, or a library, uses a name that only react-native-web has. Under Expo, the name is a stub.   | Use a library or your own component. See [Names that load as stubs](/expo#names-that-load-as-stubs).                    |
| `accessibilityDisabled is a react-native-web prop`, or the same text with another flat prop       | Browser console | A flat accessibility prop of react-native-web. The package drops it. The warning shows in development. | Use the `aria-*` prop that the warning names. See [Props from react-native-web](/compat#props-from-react-native-web).   |
