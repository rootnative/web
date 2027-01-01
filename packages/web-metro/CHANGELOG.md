# Changelog

All notable changes to `@rootnative/web-metro` are in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`).

Each version works only with the same version of `@rootnative/web`. The package depends on that exact version.

## [Unreleased]

## [0.3.4] - 2027-01-01

### Changed

- **Depends on `@rootnative/web` `0.3.4`.** In that version, a `Link` of Expo Router or React Navigation handles a click one time, a tab with `href` is a real link, and a click that opens a new tab doesn't call `onPress`. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details, and it names two cases where you change your code.

## [0.3.3] - 2027-01-01

### Added

- **A file for each name that the import rewrite of react-native-web 0.22 adds.** That rewrite sends `PlatformColor`, `useAnimatedColor`, `useAnimatedValue`, `useAnimatedValueXY`, `useAppState` and `useVerticalBarEdgeIOS` to a file of their own, such as `react-native-web/dist/exports/PlatformColor`. The package had no such files, so the bundler could not resolve an import of these names. `useAppState` and `useVerticalBarEdgeIOS` are new in this version of `@rootnative/web`.
- **`normalizeColor` as an ES module file.** react-native-web 0.22 has it at `dist/exports/StyleSheet/compiler/normalizeColor.js`, and a library can read its default export.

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

A React Native CLI app on React Native 0.89 can use the package, and the web build works when a package imports `Animated`.

### Changed

- **Depends on `@rootnative/web` `0.2.3`.** That version has no change to the runtime. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

### Fixed

- **The web build of a React Native CLI app works when a package imports `Animated`.** The file of `Animated` in this package used `export * as default from`, and the Babel preset of a React Native CLI app has no transform for that syntax. The build stopped with "Export namespace should be first transformed by `@babel/plugin-transform-export-namespace-from`". The file now imports the module and exports it as the default.
- **The `react` and `react-dom` peer ranges start at `19.3.0`.** That is the React that React Native 0.88 needs. Before, the ranges started at `19.0.0`, a version that can't install with React Native 0.88.

### Added

- **The package accepts React Native 0.89.** The `react-native` peer range is `~0.88.0 || ~0.89.0`. Before, it stopped below 0.89, so an app on React Native 0.89 got a peer warning. The web build of such an app already worked.

## [0.2.2] - 2026-12-15

### Changed

- **Depends on `@rootnative/web` `0.2.2`.** In that version, a style that changes on each render compiles about 20 % faster. `PlatformColor` returns a CSS system color, and a style can use `currentColor` and `var(…)`. `onLayout` keeps firing when a component renders another element. The [changelog of `@rootnative/web`](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) has the details.

### Fixed

- **Reanimated 4.8 animates.** Reanimated 4.8 calls the `StyleSheet` of `react-native-web` as a function. The `StyleSheet` of the facade was an object, so the call failed. It is now also a function, and it has `resolve`, as react-native-web 0.22 does.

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
- **The links to the docs go to `rootnative.org/web`.** The docs moved there from `rootnative.github.io/web`, and an old link goes on to the new address. The package's `homepage`, its README, and the error of a name that loads as a stub use the new address.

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

### Added

- **Runs a React Native app with no Expo on `@rootnative/web`, with Metro.** `withRootNative` in `metro.config.js` adds the web platform. On the web, it sends `react-native` to `@rootnative/web`, and it loads the browser build of each library, with no `.native` file. On iOS and Android, it changes nothing. See [React Native CLI](https://rootnative.github.io/web/react-native-cli).
- **A page on the dev server.** `react-native start` serves the app at `/index.html`. An `index.html` in the app folder takes the place of that page.
- **Fast Refresh on the web.** An edit updates the page and keeps the state of each component.
- **`rootnative-web build`.** Writes the production build to `dist/`: the page, the bundle with a hash in its name, and the images.
- **Small bundles of `@rootnative/web`.** Each named import of `react-native` loads only its own module of `@rootnative/web`, as in an Expo app.
- **A stub for each name that `@rootnative/web` doesn't have**, such as `Picker`. The import works, and a use throws an error with the name. `facade-exports.json` lists these names under `missing`.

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
