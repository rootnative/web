# Changelog

All notable changes to `@rootnative/web-expo` are in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`).

Each version works only with the same version of `@rootnative/web`. The package depends on that exact version.

## [Unreleased]

## [0.3.4] - 2027-01-01

### Changed

- **Depends on `@rootnative/web` `0.3.4`.** In that version, a `Link` of Expo Router or React Navigation handles a click one time, a tab with `href` is a real link, and a click that opens a new tab doesn't call `onPress`. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details, and it names two cases where you change your code.

## [0.3.3] - 2027-01-01

Two fixes for Expo SDK 59, which uses react-native-web 0.22: the package has a file for six more names, and for `normalizeColor` as an ES module.

### Added

- **A file for each name that the import rewrite of react-native-web 0.22 adds.** That rewrite sends `PlatformColor`, `useAnimatedColor`, `useAnimatedValue`, `useAnimatedValueXY`, `useAppState` and `useVerticalBarEdgeIOS` to a file of their own, such as `react-native-web/dist/exports/PlatformColor`. The package had no such files, so the bundler could not resolve an import of these names. Expo uses that rewrite from SDK 59. `useAppState` and `useVerticalBarEdgeIOS` are new in this version of `@rootnative/web`.
- **`normalizeColor` as an ES module file.** `expo-system-ui` of Expo SDK 59 reads the default export of `react-native-web/dist/exports/StyleSheet/compiler/normalizeColor.js`, and the package had only the CommonJS file of SDK 58. So the web build of an SDK 59 app with `expo-system-ui` stopped with "Unable to resolve module".

### Changed

- **Depends on `@rootnative/web` `0.3.3`.** That version adds the hooks `useAppState` and `useVerticalBarEdgeIOS`, and `StatusBar.getVerticalBarEdgeIOS()`. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.3.2] - 2026-12-31

### Changed

- **Depends on `@rootnative/web` `0.3.2`.** In that version, a style with a value that changes on each render updates faster, and a long press on a link holds when the mouse moves a little. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.3.1] - 2026-12-29

### Changed

- **Depends on `@rootnative/web` `0.3.1`.** In that version, `TextInput`, `Image` and `ImageBackground` take the `pointerEvents` prop, and an app on React Native 0.88.2 bundles one copy of `@react-native/normalize-colors`. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.3.0] - 2026-12-20

### Changed

- **Breaking: depends on `@rootnative/web` `0.3.0`.** In that version, `accessible={false}` gives an element no role, no name, and no description, and a component that you can press no default tab stop, as on iOS and Android. A `Text` that isn't nested doesn't shrink in a row: add `flexShrink: 1` where it must. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details and how to update.

## [0.2.4] - 2026-12-20

### Changed

- **Depends on `@rootnative/web` `0.2.4`.** In that version, a single-page app has no margin around `body`, and a development warning names `accessible={false}` before it changes in 0.3.0. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.
- **The links to the docs in the README end with a slash.** Each link opens its page with no redirect.

## [0.2.3] - 2026-12-17

### Changed

- **Depends on `@rootnative/web` `0.2.3`.** That version has no change to the runtime. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.
- **The README shows one setup, `withRootNative` in the Metro config.** The setup that installed this package under the name `react-native-web` is out of the docs.

## [0.2.2] - 2026-12-15

### Changed

- **Depends on `@rootnative/web` `0.2.2`.** In that version, a style that changes on each render compiles about 20 % faster. `PlatformColor` returns a CSS system color, and a style can use `currentColor` and `var(…)`. `onLayout` keeps firing when a component renders another element. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

### Fixed

- **Reanimated 4.8 animates.** Reanimated 4.8 calls the `StyleSheet` of `react-native-web` as a function. The `StyleSheet` of this package was an object, so the call failed. It is now also a function, and it has `resolve`, as react-native-web 0.22 does.

## [0.2.1] - 2026-12-12

### Changed

- **Depends on `@rootnative/web` `0.2.1`.** The new `unstable_minWidth` style key gives a static export the layout of each window width before any script runs, so a wide screen no longer shows the narrow layout first. To add the key to the style types of your app, add `@rootnative/web` to its dependencies and import `@rootnative/web/unstable-min-width`. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.2.0] - 2026-12-12

### Changed

- **Breaking: depends on `@rootnative/web` `0.2.0`.** The type `GestureResponderHandlers` has the 12 responder props of a view, each one optional, as in React Native. So each `react-native-svg` element type-checks. Where you typed `panHandlers` as `GestureResponderHandlers`, use `PanResponderInstance['panHandlers']`. A finger drag on a `ScrollView` calls the drag events, and a server-rendered page with a styled `react-native-svg` `Text` hydrates. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.1.1] - 2026-12-09

### Changed

- **Depends on `@rootnative/web` `0.1.1`.** An app starts in Safari and iOS Safari 15.1 to 15.3. Before, the screen stayed blank there. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.1.0] - 2026-12-07

### Changed

- **Breaking: depends on `@rootnative/web` `0.1.0`.** Text follows the user's font-size setting by default, as on native. To keep the sizes in px, set `:root { --rn-font-unit: 1px }`. The Enter key that ends an IME composition doesn't submit a `TextInput`, and `scrollToEnd` goes to the end of a right-to-left `ScrollView`. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.14] - 2026-12-05

### Changed

- **Depends on `@rootnative/web` `0.0.14`.** A list with `initialScrollIndex` renders the items before that index with no scroll from the user. A `Text` is a `<div>`, and a `Text` inside a `Text` is a `<span>`, as on react-native-web. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.
- **The links to the docs go to `rootnative.org/web`.** The docs moved there from `rootnative.github.io/web`, and an old link goes on to the new address. The package's `homepage` and its README use the new address.

## [0.0.13] - 2026-12-04

### Changed

- **Depends on `@rootnative/web` `0.0.13`.** An element that a role picks keeps the `role` attribute, for example `<button role="button">`, so the `Pressable` of `react-native-gesture-handler` presses. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.12] - 2026-12-03

### Added

- **`AppRegistry` has each member of react-native-web's: `unmountApplicationComponentAtRootTag`, `registerRunnable`, `registerConfig`, `getAppKeys`, `setWrapperComponentProvider`, and `setComponentProviderInstrumentationHook`.** Before, it had only `registerComponent`, `runApplication`, and `getApplication`. See [AppRegistry](https://rootnative.github.io/web/appregistry).

### Changed

- **Depends on `@rootnative/web` `0.0.12`.** The responder props, such as `onStartShouldSetResponder`, work on `View`, `Text`, `Image`, and `ScrollView`. `Text` has `onTextLayout`, and the scroll views take `StickyHeaderComponent`. Text can follow the user's font-size setting, as an opt-in. The types take `accessibilityActions` and `onAccessibilityAction`. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.
- **The error of a name that loads as a stub, such as `Picker is not in @rootnative/web yet`, has a link to the steps for a react-native-web name.** It goes to [From react-native-web](https://rootnative.github.io/web/from-react-native-web#changes-you-make). Before, it had only the link to Status.

### Fixed

- **A second `AppRegistry.runApplication` on the same element renders into its React root.** Before, it made a new root, and React logged an error.

## [0.0.11] - 2026-12-02

### Changed

- **Depends on `@rootnative/web` `0.0.11`.** The style takes gradient arrays in `backgroundImage`. An `Image` takes `resizeMode: 'none'`, and `center` shrinks a large image. `Dimensions` reports a new root font size, and `fontVariationSettings` takes an object of axes. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.10] - 2026-11-28

### Changed

- **Depends on `@rootnative/web` `0.0.10`.** Its changes are for an app on Metro with no Expo: an `Image` loads a Metro asset id, and a bundle that React Native's Babel preset builds loads the package. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.9] - 2026-11-26

### Changed

- **Depends on `@rootnative/web` `0.0.9`.** A fling on a `ScrollView` with `snapToInterval`, `snapToOffsets`, or `pagingEnabled` ends on a snap offset, and a quick spin of the mouse wheel is one scroll that snaps once. `disableIntervalMomentum` works. `role` and `accessibilityRole` on a `TextInput` reach the element. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.8] - 2026-11-24

### Changed

- **Depends on `@rootnative/web` `0.0.8`.** An `onKeyDown` that calls `preventDefault()` on Enter or Space stops the key press of a `Pressable`. So a Space handler that an app wrote for react-native-web, and that calls `preventDefault()`, presses one time. A Jest test with the `jest-expo/web` preset can render `onLayout`, `onContentSizeChange`, and the lists. To set up Jest, see [Tests](https://rootnative.github.io/web/expo#tests). The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.7] - 2026-11-24

### Changed

- **Depends on `@rootnative/web` `0.0.7`.** In a `Modal` or an `Alert` on iOS Safari, `keyboardDidShow` fires once for each show. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.6] - 2026-11-24

### Changed

- **Depends on `@rootnative/web` `0.0.6`.** A failed image leaves its box empty, a tap outside a focused field keeps the keyboard open, `keyboardShouldPersistTaps` works, a `PanResponder` can take the gesture after any distance, and a touch scroll far from a `PanResponder` no longer waits for the main thread. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.5] - 2026-11-23

### Changed

- **`ImageBackground`, `SafeAreaView`, and `InputAccessoryView` are no longer stubs.** They load the components of `@rootnative/web`. The names that stay stubs aren't React Native APIs.

## [0.0.4] - 2026-11-23

### Fixed

- **The reset styles are in the HTML of a static export.** Before, the page from the server had no reset, so `body` kept the 8 px margin of the browser until the script ran. Then the browser inserted the reset and computed the styles of the whole document again. Now `AppRegistry.getApplication` gives Expo Router the reset as its style element, and the browser uses that element.

## [0.0.3] - 2026-11-23

### Added

- **`withRootNative`, a Metro helper in `metro.cjs`.** An Expo app installs this package under its own name, and wraps its Metro config with `withRootNative`. The `react-native-web` alias isn't needed anymore, and it still works. On the web, the helper sends each import of `react-native` and of react-native-web to this package. On iOS and Android, it changes nothing. Keep `react-dom` in the `dependencies` of the app: without it and without react-native-web, Expo stops with an error. See [Expo](https://rootnative.github.io/web/expo).

### Fixed

- **`expo-system-ui` on the web.** Before, an app that imported it failed to bundle: its `getBackgroundColorAsync` loads `react-native-web/dist/cjs/modules/normalizeColor`, and the package had no such file. The package has it now, and it gives a color as an `rgba()` string, as react-native-web does.

## [0.0.2] - 2026-11-22

### Changed

- **Depends on `@rootnative/web` `0.0.2`.** An Expo Router `<Link target="_blank">` now opens a new tab, and `dataSet`, `inert`, and `suppressHydrationWarning` reach the element. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

## [0.0.1] - 2026-11-21

The first stable release. An Expo app, also with Expo Router, runs on `@rootnative/web` `0.0.1` in place of react-native-web. See [Expo](https://rootnative.github.io/web/expo).

### Added

- **The file layout that Expo's web bundler reads:** one file for each name of `react-native` in `dist/exports/<Name>/index.js`. Each file loads only its own module of `@rootnative/web`.
- **`AppRegistry`**, for Expo Router with `web.output: 'single'` and `'static'`. With `'static'`, each route renders on the server, and the page hydrates.
- **The names that Expo and its libraries read from react-native-web:** `AssetRegistry`, `DeviceEventEmitter`, `NativeEventEmitter`, `UIManager`, `NativeModules`, and `LogBox`, the asset registry for `react-native-svg` and `expo-asset`, and the two style files that Reanimated 4 reads.
- **`createSheet`**, with the four reset rules of react-native-web, such as `body { margin: 0 }`.
- **A stub for each name that `@rootnative/web` doesn't have**, such as `Picker`. The import works, and a use throws an error with the name. `expo-exports.json` lists these names under `missing`.

[unreleased]: https://github.com/rootnative/web/compare/web@0.3.4...HEAD
[0.3.4]: https://github.com/rootnative/web/releases/tag/web@0.3.4
[0.3.3]: https://github.com/rootnative/web/releases/tag/web@0.3.3
[0.3.2]: https://github.com/rootnative/web/releases/tag/web@0.3.2
[0.3.1]: https://github.com/rootnative/web/releases/tag/web@0.3.1
[0.3.0]: https://github.com/rootnative/web/releases/tag/web@0.3.0
[0.2.4]: https://github.com/rootnative/web/releases/tag/web@0.2.4
[0.2.3]: https://github.com/rootnative/web/releases/tag/web@0.2.3
[0.2.2]: https://github.com/rootnative/web/releases/tag/web@0.2.2
[0.2.1]: https://github.com/rootnative/web/releases/tag/web@0.2.1
[0.2.0]: https://github.com/rootnative/web/releases/tag/web@0.2.0
[0.1.1]: https://github.com/rootnative/web/releases/tag/web@0.1.1
[0.1.0]: https://github.com/rootnative/web/releases/tag/web@0.1.0
[0.0.14]: https://github.com/rootnative/web/releases/tag/web@0.0.14
[0.0.13]: https://github.com/rootnative/web/releases/tag/web@0.0.13
[0.0.12]: https://github.com/rootnative/web/releases/tag/web@0.0.12
[0.0.11]: https://github.com/rootnative/web/releases/tag/web@0.0.11
[0.0.10]: https://github.com/rootnative/web/releases/tag/web@0.0.10
[0.0.9]: https://github.com/rootnative/web/releases/tag/web@0.0.9
[0.0.8]: https://github.com/rootnative/web/releases/tag/web@0.0.8
[0.0.7]: https://github.com/rootnative/web/releases/tag/web@0.0.7
[0.0.6]: https://github.com/rootnative/web/releases/tag/web@0.0.6
[0.0.5]: https://github.com/rootnative/web/releases/tag/web@0.0.5
[0.0.4]: https://github.com/rootnative/web/releases/tag/web@0.0.4
[0.0.3]: https://github.com/rootnative/web/releases/tag/web@0.0.3
[0.0.2]: https://github.com/rootnative/web/releases/tag/web@0.0.2
[0.0.1]: https://github.com/rootnative/web/releases/tag/web@0.0.1
