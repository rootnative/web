---
id: status
title: Status
description: What @rootnative/web ships today, what's planned, what's out of scope, and how it's tested.
---

# Status

This page lists what `@rootnative/web` ships today, what's planned, and what's out of scope.

The latest release is [`0.3.3`](https://www.npmjs.com/package/@rootnative/web) on npm. The [changelog](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) lists the changes in each release.

## What ships today

| Group      | Exports                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Components | [`View`](/view), [`Text`](/text), [`Image`](/image), [`ImageBackground`](/imagebackground), [`Pressable`](/pressable), [`TouchableHighlight`](/touchablehighlight), [`TouchableNativeFeedback`](/touchablenativefeedback), [`TouchableOpacity`](/touchableopacity), [`TouchableWithoutFeedback`](/touchablewithoutfeedback), [`Button`](/button), [`ScrollView`](/scrollview), [`FlatList`](/flatlist), [`VirtualizedList`](/virtualizedlist), [`SectionList`](/sectionlist), [`VirtualizedSectionList`](/sectionlist#virtualizedsectionlist), [`RefreshControl`](/refreshcontrol), [`TextInput`](/textinput), [`Switch`](/switch), [`ActivityIndicator`](/activityindicator), [`Modal`](/modal), [`KeyboardAvoidingView`](/keyboardavoidingview), [`SafeAreaView`](/safeareaview) (deprecated, as in React Native), [`InputAccessoryView`](/inputaccessoryview) (renders nothing, as on Android), [`StatusBar`](/statusbar)                                               |
| APIs       | [`StyleSheet`](/stylesheet), [`Platform`](/platform), [`Dimensions`](/dimensions), [`useWindowDimensions`](/dimensions), [`Appearance`](/appearance), [`useColorScheme`](/appearance), [`AppRegistry`](/appregistry), [`AppState`](/appstate), [`useAppState`](/appstate#useappstate), [`Keyboard`](/keyboard), [`Linking`](/linking), [`Alert`](/alert), [`Share`](/share), [`Vibration`](/vibration), [`Clipboard`](/clipboard), [`AccessibilityInfo`](/accessibilityinfo), [`I18nManager`](/i18nmanager), [`BackHandler`](/backhandler), [`PixelRatio`](/pixelratio), [`processColor`](/processcolor), [`PlatformColor`](/platformcolor), [`PanResponder`](/panresponder), [`Animated`](/animated), [`useAnimatedValue`](/animated), [`useAnimatedValueXY`](/animated), [`useAnimatedColor`](/animated), [`Easing`](/easing), [`LayoutAnimation`](/layoutanimation), [`usePressability`](/usepressability), [`useVerticalBarEdgeIOS`](/statusbar#useverticalbaredgeios) |
| Compat     | [`unstable_createElement`](/compat), [`findNodeHandle`](/compat), [`TurboModuleRegistry`](/compat), the native APIs [`AssetRegistry`, `DeviceEventEmitter`, `NativeEventEmitter`, `NativeModules`, `UIManager`, and `LogBox`](/compat#native-apis), and the entries `@rootnative/web/assets-registry` and `@rootnative/web/style`. Libraries import them, your app doesn't. Also the react-native-web props [`hrefAttrs` and `dataSet`](/compat#props-from-react-native-web), which libraries send.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Web layer  | [`Head`](/seo), from `@rootnative/web/dom`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Tooling    | [`@rootnative/web-expo`](/expo), for an Expo app on Metro, also with Expo Router. [`@rootnative/web-metro`](/react-native-cli), for a React Native app with no Expo on Metro, with `rootnative-web build`. [`rootnative()`](/vite-plugin), the Vite plugin, from `@rootnative/web/vite`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |

## Planned, not written

**Don't import these yet.** They aren't in the package.

- **Tooling:** a Next.js plugin, and templates for a Vite app with and without server rendering.

## Props that don't work yet

The web drops these props of React Native:

| Prop                                       | Where                                                        | Use on the web                            |
| ------------------------------------------ | ------------------------------------------------------------ | ----------------------------------------- |
| `adjustsFontSizeToFit`, `minimumFontScale` | [`Text`](/text)                                              | A smaller `fontSize`, or `numberOfLines`. |
| `hitSlop`                                  | Each component that isn't pressable, such as [`View`](/view) | `hitSlop` on a [`Pressable`](/pressable). |
| `accessibilityLanguage` (iOS)              | Each component except [`Button`](/button)                    | `lang` on the [`Text`](/text).            |

In development, `adjustsFontSizeToFit` and `accessibilityLanguage` log a warning.

The web also drops `accessibilityActions` and `onAccessibilityAction` on purpose. See [Accessibility props](/semantic-html#accessibility-props). A prop for one platform or for a TV, such as `shouldRasterizeIOS`, has no effect.

## Out of scope

- The `react-native-web` internals. Only `@rootnative/web-expo` has its file layout, for Expo's bundler.
- React 18, CommonJS, and Flow.
- Props that React Native doesn't have, except a small web-only set. Each page marks a web-only prop.

## How it's tested

Every component and API has tests. They run in real browsers through Vitest browser mode, not in a simulated DOM: Chromium, Firefox, and WebKit, the engine of Safari.

## Versions

`@rootnative/web` follows modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`). The [changelog](https://github.com/rootnative/web/blob/main/packages/web/CHANGELOG.md) lists each breaking change.

A breaking release starts a new line, such as `0.3.x` after `0.2.x`. When a new line drops a React Native version, this section names the older line for that version. It also gives the install command, such as `npm install @rootnative/web-expo@~0.2.0`. Install each `@rootnative/web*` package with the same range. That line still gets fixes for crashes, security problems, and problems that you report.
