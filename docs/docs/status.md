---
id: status
title: Status
description: What @rootnative/web ships today, what's planned, what's out of scope, and how it's tested.
---

# Status

This page lists what `@rootnative/web` ships today, what's planned, and what's out of scope.

The latest release is [`0.0.11`](https://www.npmjs.com/package/@rootnative/web) on npm. The [changelog](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) lists the changes in each release.

## What ships today

| Group      | Exports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Components | [`View`](/view), [`Text`](/text), [`Image`](/image), [`ImageBackground`](/imagebackground), [`Pressable`](/pressable), [`TouchableHighlight`](/touchablehighlight), [`TouchableNativeFeedback`](/touchablenativefeedback), [`TouchableOpacity`](/touchableopacity), [`TouchableWithoutFeedback`](/touchablewithoutfeedback), [`Button`](/button), [`ScrollView`](/scrollview), [`FlatList`](/flatlist), [`VirtualizedList`](/virtualizedlist), [`SectionList`](/sectionlist), [`VirtualizedSectionList`](/sectionlist#virtualizedsectionlist), [`RefreshControl`](/refreshcontrol), [`TextInput`](/textinput), [`Switch`](/switch), [`ActivityIndicator`](/activityindicator), [`Modal`](/modal), [`KeyboardAvoidingView`](/keyboardavoidingview), [`SafeAreaView`](/safeareaview) (deprecated, as in React Native), [`InputAccessoryView`](/inputaccessoryview) (renders nothing, as on Android), [`StatusBar`](/statusbar) |
| APIs       | [`StyleSheet`](/stylesheet), [`Platform`](/platform), [`Dimensions`](/dimensions), [`useWindowDimensions`](/dimensions), [`Appearance`](/appearance), [`useColorScheme`](/appearance), [`AppRegistry`](/appregistry), [`AppState`](/appstate), [`Keyboard`](/keyboard), [`Linking`](/linking), [`Alert`](/alert), [`Share`](/share), [`Vibration`](/vibration), [`Clipboard`](/clipboard), [`AccessibilityInfo`](/accessibilityinfo), [`I18nManager`](/i18nmanager), [`BackHandler`](/backhandler), [`PixelRatio`](/pixelratio), [`processColor`](/processcolor), [`PanResponder`](/panresponder), [`Animated`](/animated), [`useAnimatedValue`](/animated), [`useAnimatedValueXY`](/animated), [`useAnimatedColor`](/animated), [`Easing`](/easing), [`LayoutAnimation`](/layoutanimation), [`usePressability`](/usepressability)                                                                                           |
| Compat     | [`unstable_createElement`](/compat), [`findNodeHandle`](/compat), [`TurboModuleRegistry`](/compat), the native APIs [`AssetRegistry`, `DeviceEventEmitter`, `NativeEventEmitter`, `NativeModules`, `UIManager`, and `LogBox`](/compat#native-apis), and the entries `@rootnative/web/assets-registry` and `@rootnative/web/style`. Libraries import them, your app doesn't. Also the react-native-web props [`hrefAttrs` and `dataSet`](/compat#props-from-react-native-web), which libraries send.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Web layer  | [`Head`](/seo), from `@rootnative/web/dom`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Tooling    | [`@rootnative/web-expo`](/expo), for an Expo app on Metro, also with Expo Router. [`@rootnative/web-metro`](/react-native-cli), for a React Native app with no Expo on Metro, with `rootnative-web build`. [`rootnative()`](/vite-plugin), the Vite plugin, from `@rootnative/web/vite`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Planned, not written

**Don't import these yet.** They aren't in the package.

- **Tooling:** a Next.js plugin, and templates for a Vite app with and without server rendering.

## Props that don't work yet

React Native has these props on each platform. `@rootnative/web` doesn't support them yet, so it drops them.

| Prop                                               | Component                  | Do this                                                                                                    |
| -------------------------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `onTextLayout`                                     | `Text`                     | For the size of the text, use `onLayout`. It doesn't give the lines.                                       |
| `StickyHeaderComponent`                            | `ScrollView` and the lists | Leave it out. `stickyHeaderIndices` works, with the default sticky header.                                 |
| `accessibilityActions` and `onAccessibilityAction` | Each component             | A screen reader on the web has no custom actions. Give a keyboard user the same action with a key handler. |

## Out of scope

- The `react-native-web` internals. Only `@rootnative/web-expo` has its file layout, for Expo's bundler.
- React 18, CommonJS, and Flow.
- Props that React Native doesn't have, except a small web-only set. Each page marks a web-only prop.

## How it's tested

Every component and API has tests. They run in real browsers through Vitest browser mode, not in a simulated DOM: Chromium, Firefox, and WebKit, the engine of Safari.

## Versions

`@rootnative/web` follows modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`). The [changelog](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) lists each breaking change.
