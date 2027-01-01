# Changelog

All notable changes to `@rootnative/web` are in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`).

## [Unreleased]

## [0.3.4] - 2027-01-01

Links work like links on the web. A click that opens a new tab stays with the browser, a `Link` of Expo Router or React Navigation handles a click one time, and a tab with `href` is a real `<a>`. In development, two warnings find the links with no `href`.

### Added

- **A development warning for a press that navigates with no `href`.** A row that calls `router.push()` in `onPress` renders a `<div>`, so a user can't open it in a new tab, and a search engine finds no link. The warning names the `href` to add, one time for each target. For an action that isn't a link, set `role="button"`, and the element doesn't warn. A press that goes back, or that changes only the query or the hash, doesn't warn. See [A row that navigates](https://rootnative.org/web/pressable/#a-row-that-navigates) ([#4](https://github.com/rootnative/web/issues/4)).
- **A development warning for `role="link"` with `onPress` and no `href`.** It doesn't wait for a press: it logs one time, for the first such element that renders, and names it by its label or its text. Add the `href`, or set `role="button"` for an action. A `Text` with `onPress` and no role doesn't warn, because it has the role `link` by default, as on native ([#4](https://github.com/rootnative/web/issues/4)).

### Fixed

- **A click that opens a link in a new tab doesn't call `onPress`.** On an element with `href`, `onPress` ran for a Cmd-click, a Ctrl-click, a Shift-click, an Alt-click, the same keys with Enter, and each click on a link with a `target` such as `_blank`. So an `onPress` that navigates moved this page too, and one that calls `preventDefault()` stopped the new tab. The browser now owns these clicks, as it owns a middle click: the link opens, and `onPress` doesn't run. `onPressIn`, `onPressOut`, and `onClick` still run, so use the `onClick` of a `Pressable` to record each click on a link. An element without `href` doesn't change. react-native-web 0.22.0 calls `onPress` for these clicks, but not for an Alt-click ([#3](https://github.com/rootnative/web/issues/3)).
- **A `Link` of React Navigation or Expo Router handles a click one time.** Both libraries give their element an `onPress` and an `onClick`, and the runtime called both. So your `onPress` ran two times, and an Expo Router `<Link push>` with no `onPress` opened two screens for one click ([#6](https://github.com/rootnative/web/issues/6)). Two rules change:
  - On a `Text` with `onClick`, a click doesn't call `onPress`, as on react-native-web. If your `Text` has both handlers, call the code of `onPress` from `onClick` too.
  - On a `Pressable`, a `TouchableOpacity`, and a `TouchableHighlight`, both handlers still run, and `onClick` now always runs after `onPress`. When `onPress` calls `preventDefault()`, `onClick` gets `event.defaultPrevented`, so a router doesn't navigate again.
- **`href` with a role such as `tab` or `menuitem` renders an `<a>`.** The element was a `<div>` with an `href` attribute, so a Cmd-click on a tab of React Navigation or Expo Router opened no new tab, and a search engine found no link. The `<a>` keeps the role, as on react-native-web. Space still presses it. react-native-web ignores Space there. A role that picks its own element, such as `button` or `heading`, doesn't change. If your `onPress` on such an element navigates, call `event.preventDefault()` in it, as on each link. Without it, the browser now loads the page of the `href` too ([#7](https://github.com/rootnative/web/issues/7)).
- **A click on a `disabled` `Pressable` with `href` doesn't open the link.** The browser followed the `href`, because `aria-disabled` doesn't stop it. The touchables change too. react-native-web opens the link.
- **A `Text` with the role `separator` and no children renders an `<hr>`.** It threw "hr is a void element tag", so the page was empty, and a server render failed ([#9](https://github.com/rootnative/web/issues/9)).

## [0.3.3] - 2027-01-01

The two hooks that React Native 0.89 adds: `useAppState` and `useVerticalBarEdgeIOS`, with `StatusBar.getVerticalBarEdgeIOS()`.

### Added

- **`useAppState` and `useVerticalBarEdgeIOS`, the two hooks that React Native 0.89 adds.** `useAppState()` returns `'active'` while the page is visible, else `'background'`, and the component renders again on a change. On the server and during hydration it returns `'active'`, so the first client render matches the server HTML. `useVerticalBarEdgeIOS()` returns `null`, because a browser has no vertical bar of the system. See [AppState](https://rootnative.org/web/appstate/#useappstate) and [StatusBar](https://rootnative.org/web/statusbar/#useverticalbaredgeios).
- **`StatusBar.getVerticalBarEdgeIOS()`, also from React Native 0.89.** It returns `null`, as the hook does. The type `StatusBarVerticalBarEdgeIOS` is an export.

## [0.3.2] - 2026-12-31

A style with a value that changes on each render updates faster: about 24 % in one test. A long press on a link holds when the mouse moves a little.

### Changed

- **A style with a value that moves renders faster.** Past the cap of 64 values, only the values in the `style` attribute differ between two renders. The runtime now keeps the rest of the result, and resolves only those values. Before, it merged all the declarations and joined the class names again on each render. In a test that updates the style of 243 elements on each render, an update takes about 24 % less time than in 0.3.1. The CSS is the same.

### Fixed

- **A long press on a link holds when the mouse moves a little.** On a `Pressable` or a `Text` with `href`, a small mouse move during the press started a drag of the link. The browser then canceled the pointer, so `onLongPress` and `onPress` didn't fire. With `onLongPress`, the press now blocks that drag, as it blocks the context menu. A link with no `onLongPress` keeps its drag.
- **A value that moves no longer fills the style cache when its style object also has two related keys, such as `left` and `right`.** Each new value added entries to the cache. Past 10,000 entries, the cache started again, and the styles of the whole app compiled again.

## [0.3.1] - 2026-12-29

`TextInput`, `Image` and `ImageBackground` take the `pointerEvents` prop, and a development warning names two props that the web doesn't support. An app on React Native 0.88.2 bundles one copy of `@react-native/normalize-colors`, not two.

### Added

- **`TextInput`, `Image` and `ImageBackground` take the `pointerEvents` prop, as on native.** Before, the web dropped it with no warning, so a field with `pointerEvents="none"` inside a `Pressable` took the click. `pointerEvents` in `style` worked, and still does.
- **A development warning for `adjustsFontSizeToFit` and `accessibilityLanguage`.** The web doesn't support them. The warning says what to use, and it prints one time for each prop. The Status page lists each prop that has no effect; before, it said that there were none.

### Fixed

- **An app on React Native 0.88.2 bundles one copy of `@react-native/normalize-colors`.** This package pinned version 0.88.1, so the app got that copy next to the one of React Native, about 3 KB after gzip. The dependency is now `^0.88.1`, which takes the version of the app. If your lockfile keeps 0.88.1, dedupe it.

## [0.3.0] - 2026-12-20

A breaking release, with two changes that make the web match iOS and Android: `accessible={false}`, and a `Text` in a row. 0.2.4 announced both. Each "Breaking:" entry says how to update your code.

### Changed

- **Breaking: `accessible={false}` has its meaning from iOS and Android.** The element is no accessibility element: it has no role, no name, and no description, so a `View` or a `Text` renders a plain element, and its children stay as they are. `Pressable`, the touchables, `Button`, and a `Text` that you can press also lose their default tab stop. Before, the web ignored the prop, and 0.2.4 warned about this change. To update your code: where an element must keep its tab stop, pass `focusable` or `tabIndex`; where it must keep its role or its name on the web, remove `accessible={false}`. See [View](https://rootnative.org/web/view/#props).
- **Breaking: a `Text` that isn't nested doesn't shrink in a row, as on native.** It has `flexShrink: 0`, a minimum size of 0, and at most the width of its parent. A long text alone in a row wraps at the width of the row. Next to an icon, the text keeps that width, so the row overflows by the width of the icon, as on iOS and Android. Before, the text shrank to the space that was left. One case differs from native: an explicit `width` wider than the parent stops at the parent. To update your code: add `flexShrink: 1` to a `Text` that must shrink to fit next to another view; the same style works on iOS and Android. See [Text](https://rootnative.org/web/text/#in-a-row).

## [0.2.4] - 2026-12-20

A single-page app has no margin around `body`, and a development warning names `accessible={false}` before it changes in 0.3.0. 0.3.0 is the next breaking release: `accessible={false}` gets its meaning from iOS and Android, and a `Text` in a row stops shrinking. See [View](https://rootnative.org/web/view/#props) and [Text](https://rootnative.org/web/text/#in-a-row).

### Added

- **A development warning before `accessible={false}` changes in 0.3.0.** The prop is still ignored on the web. From 0.3.0, it gives the element no tab stop, no role, and no label, as on iOS and Android, and its children stay as they are. The warning prints once, for an element that 0.3.0 changes: one with a tab stop, a role, or a label, such as a `Pressable`. An explicit `tabIndex` or `focusable` keeps the tab stop. See [View](https://rootnative.org/web/view/#props).

### Changed

- **The links to the docs in the README and in `llms.txt` end with a slash.** Each link opens its page with no redirect.

### Fixed

- **A single-page app gets the reset of the document, so `body` has no margin.** Before, only a server render (`getStyleElement`) and Expo's web `AppRegistry` (`createSheet`) wrote the reset sheet. An app that Expo starts from `expo/AppEntry.js`, or that calls `createRoot` itself, kept the 8 px margin of the browser: the app sat 8 px off the corner, and its bottom 8 px were cut off. Now the first style of a page in the browser writes `<style id="react-native-stylesheet">` first in `<head>` when the page has none, as react-native-web does when its style sheet starts. A page that has one keeps it.

## [0.2.3] - 2026-12-17

A release for `@rootnative/web-metro` and `@rootnative/seo`, with no change to the runtime of this package.

### Changed

- **The README and `llms.txt` say that a React Native app with no Expo runs on React Native 0.88 or 0.89.** `@rootnative/web-metro` accepts both from this version.
- **The npm description and the README start with one line that says what the package is:** a web runtime for React Native apps, in place of react-native-web.
- **The README and `llms.txt` show one Expo setup, `withRootNative` in the Metro config.** The setup that installed `@rootnative/web-expo` under the name `react-native-web` is out of the docs.

## [0.2.2] - 2026-12-15

### Added

- **`PlatformColor` returns a CSS system color.** Before, the export was missing, so shared code that called it threw. Now it returns the first name that is a CSS system color, such as `canvastext` or `accentcolor`, and the browser takes the color from the theme of the system. A native name, such as `systemBlue`, gives `undefined`, or the `fallback` of an options object as the last argument. See [`PlatformColor`](https://rootnative.org/web/platformcolor/).
- **A CSS system color, `currentColor`, `inherit`, and `var(…)` work in a style and in a color prop.** Before, the runtime dropped each color that React Native's parser rejects, with no warning. Now these values go to the browser as they are. See [Styles](https://rootnative.org/web/styles/).

### Changed

- **A style that changes on each render compiles faster.** In a style array with an inline style object, each entry now compiles on its own. A `StyleSheet.create` style compiles once, and each key and value of the inline object comes from a cache. Before, the runtime merged all the entries and resolved them again for each new value. The lookup of an atomic class also builds no key string. In a test that updates the style of 243 elements on each render, an update takes about 20 % less time than in 0.2.1. The class names don't change.
- **Past the cap of 64 values, each value of an inline style object goes into the `style` attribute.** Before, a value with a class kept it, and a new value went into the attribute. So an element whose value moved changed its `class` on each render, and the browser matched its styles again. Now, once a value of a property gets no class, each value of that property in an inline style object goes into the attribute. A value from `StyleSheet.create` keeps its class. The result on the screen is the same. See [Styles](https://rootnative.org/web/styles/).

### Fixed

- **`onLayout` and `onTextLayout` keep firing when a component renders another element.** A `View` or a `Text` that gets `href` becomes an `<a>`, and a `TextInput` that gets `multiline` becomes a `<textarea>`. React then replaces the element, but the size observer stayed on the old one: it reported a width of 0 once, and then no later change. Now the observer moves to the new element. See [`View` props](https://rootnative.org/web/view/#props).
- **Reanimated 4.8 builds and animates.** Reanimated 4.8 imports `StyleSheet` from `react-native-web` by name and calls it as a function. The Vite plugin had no module for that name, so the build stopped with `failed to resolve import "react-native-web"`. The plugin now points `react-native-web` at this package, with a `StyleSheet` that is also a function and has `resolve`, as react-native-web 0.22 does. Reanimated 4.7 works as before. See [Compat exports](https://rootnative.org/web/compat/#the-react-native-web-module-name).

## [0.2.1] - 2026-12-12

### Added

- **The `unstable_minWidth` style key gives a server render the layout of each window width.** React Native has no media queries, so a layout that changes with the window reads the width in JavaScript. A server render and a static export have a width of 0 there, so a wide screen showed the layout of the narrowest window until the script ran, and then the page jumped. Now a style can hold the values of a wider window: `{ gap: 16, unstable_minWidth: { 600: { gap: 24 }, 840: { flexDirection: 'row' } } }`. Each key is a window width in CSS pixels, and its style applies from that width up. The values become atomic classes in media queries, so the HTML is correct at each width before any script runs, and hydration changes nothing. The key works only on this runtime, and its name can change before 1.0. See [Window width](https://rootnative.org/web/styles/#window-width).
- **`StyleSheet.unstable_supportsMinWidth` is `true`.** A library reads it to choose between the style key and a window width that it reads in JavaScript, because React Native doesn't have the key. See [`StyleSheet`](https://rootnative.org/web/stylesheet/).
- **The entry `@rootnative/web/unstable-min-width` adds the key to the style types of `react-native`.** It is for an app that type-checks against `react-native`, as an Expo app does: `import type {} from '@rootnative/web/unstable-min-width'`. An app that maps the types of `react-native` to this package has the key with no import. See [Types](https://rootnative.org/web/styles/#types).

## [0.2.0] - 2026-12-12

### Changed

- **Breaking: the type `GestureResponderHandlers` is the type of React Native: the 12 responder props of a view, such as `onResponderGrant`, each one optional.** Before, it was the type of `panHandlers`: 6 pointer handlers, each one required. A type that extends `GestureResponderHandlers`, as the props of each `react-native-svg` element do, then asked for those 6 handlers, so no `react-native-svg` element type-checked in an app that maps the types of `react-native` to this package. `panHandlers` still have the 6 pointer handlers, and you can still give them to a value of type `GestureResponderHandlers`. To update your code: where you typed the pointer handlers of `panHandlers` as `GestureResponderHandlers`, use `PanResponderInstance['panHandlers']`. Only types change. See [`PanResponder`](https://rootnative.org/web/panresponder/).

### Fixed

- **A finger drag on a `ScrollView` calls `onScrollBeginDrag` and `onScrollEndDrag`, and `keyboardDismissMode="on-drag"` blurs the focused field.** A browser sends `pointercancel` when it takes a touch for its own pan, before the first scroll event. Before, the `ScrollView` ended the drag on that event, so it reported each finger drag as momentum: `onMomentumScrollBegin` came while the finger still moved, the drag events never came, and the keyboard stayed up. Now the drag lasts until the touch ends, also when the element under the finger leaves the page during the drag. The scroll after the lift is momentum, as on native. See [Scroll events](https://rootnative.org/web/scrollview/#scroll-events).
- **A server-rendered page with a styled `react-native-svg` `Text` hydrates.** In a server render, each styled element of `unstable_createElement` wrote its rules as `<style precedence>` elements before itself, and React moves those to `<head>`. Inside an `<svg>`, React leaves them in place, and the client has no element there. So the page logged React error #418, and React rendered it again on the client and threw away the server HTML. A `Text` or `TSpan` with a font prop did this, and so did any SVG element with a `style`. Now the outermost `<svg>` writes the rules of the elements inside it after itself, where React moves them to `<head>`. See [`unstable_createElement`](https://rootnative.org/web/compat/#unstable_createelement).

## [0.1.1] - 2026-12-09

### Fixed

- **An app starts in Safari and iOS Safari 15.1 to 15.3.** The style code called `Array.prototype.at` and `Object.hasOwn`, and these versions don't have them. The first render threw, React removed the page, and the screen stayed blank. Now the style code uses functions that each supported browser has. See [Browser support](https://rootnative.org/web/installation/#browser-support).

## [0.1.0] - 2026-12-07

### Changed

- **Breaking: text follows the user's font-size setting by default, as on native.** A numeric `fontSize` and `lineHeight` of `Text` and `TextInput`, and their default size, scale with the root font size of the browser: `fontSize: 16` is `1rem`. The text of an `Alert` scales too, and its box keeps its size, as on native. So a user with a larger font-size setting gets larger text, and a `font-size` on `<html>` changes all text: with `html { font-size: 62.5% }`, `fontSize: 16` renders at 10 px. Before, scaling needed `:root { --rn-font-unit: 0.0625rem }`, and you can remove that rule. To keep the sizes in px, set `:root { --rn-font-unit: 1px }`. To keep the size of one `Text` or `TextInput`, set `allowFontScaling={false}`. See [Font scaling](https://rootnative.org/web/text/#font-scaling).

### Fixed

- **In a `TextInput`, the Enter key that ends an IME composition doesn't submit.** With an input method, for example for Japanese, Chinese, or Korean, the user presses Enter to confirm the text. Before, that Enter also called `onSubmitEditing`, and on a single line it blurred the field. Now only the next Enter submits. See [Enter](https://rootnative.org/web/textinput/#enter).
- **`scrollToEnd` on a horizontal `ScrollView` in a right-to-left layout goes to the end of the content.** There the end is the left edge. Before, `scrollToEnd` went to the right edge, the start, so a `ScrollView` at the start didn't move. `FlatList` and `SectionList` were already correct. See [Ref](https://rootnative.org/web/scrollview/#ref).

## [0.0.14] - 2026-12-05

### Changed

- **The links to the docs go to `rootnative.org/web`.** The docs moved there from `rootnative.github.io/web`, and an old link goes on to the new address. The package's `homepage`, its README, `llms.txt`, and the links in its warnings and errors use the new address.

### Fixed

- **A list with `initialScrollIndex` renders the items before that index with no scroll from the user.** The list scrolls to the index after its first render, and the browser can fire that scroll event before React runs the effects. Before, `ScrollView` dropped a scroll event that came before its effects, so the list didn't know its scroll offset. It kept its first window, and the items before the index stayed empty until the user scrolled. A `ScrollView` that scrolls in a layout effect now also calls `onScroll` for that scroll. See [`FlatList`](https://rootnative.org/web/flatlist/#props).
- **With `worklets: true`, the Vite plugin no longer runs Babel on React DOM.** The filter for files with worklets matched the word `audioworklet` in React DOM, so a cold start of the dev server ran the Worklets plugin on more than 500 KB of code with no worklet, and printed `[BABEL] Note: The code generator has deoptimised the styling` for it. Now `worklet` must start a word. In a test app with Reanimated and gesture-handler, the filter takes about half the bytes it took before. See [`worklets`](https://rootnative.org/web/vite-plugin/#worklets).
- **A `Text` is a `<div>`, and a `Text` inside a `Text` is a `<span>`, as on react-native-web.** Before, each `Text` was a `<span>`. Chrome on Android then merged sibling texts into one accessibility node with the frame of their container: a row with "Start" and "End" was one node "StartEnd", 100 % wide. A tool that reads the Android accessibility tree, such as `uiautomator`, got one item for the row. The layout doesn't change: the outermost `Text` keeps `display: inline`. A selector or a test that finds a `Text` by its `span` tag must change. See [Text](https://rootnative.org/web/text/).

## [0.0.13] - 2026-12-04

### Fixed

- **An element that a role picks keeps the `role` attribute, as in react-native-web: for example `<button role="button">`, `<nav role="navigation">`, and `<h2 role="heading">`.** Some libraries read the role from the attribute and not from the tag. Before, the package dropped the attribute, so the `Pressable` of `react-native-gesture-handler` never pressed: its button handler looks for `role="button"`. An `href` with no role still renders an `<a>` with no `role` attribute. See [Semantic HTML](https://rootnative.github.io/web/semantic-html#roles-that-pick-an-element).

## [0.0.12] - 2026-12-03

### Added

- **React Native's 12 responder props, such as `onStartShouldSetResponder` and `onResponderMove`, on `View`, `Text`, `Image`, `ScrollView`, and each component built on `View`.** They work with a mouse, a pen, or a finger, with the negotiation of native, and share one gesture with `PanResponder` and `Pressable`. `onResponderGrant` can return `true` to stop the touch scroll. As on native, `Pressable`, the touchables, a pressable `Text`, and `TextInput` ignore them, and a `ScrollView` ignores the four it sets itself. Before, the package dropped them, with a development warning. See [Responder props](https://rootnative.github.io/web/view#responder-props).
- **`Image.prefetchWithMetadata` and `ScrollView.Context`, as in React Native.** `prefetchWithMetadata` prefetches as `prefetch` does, as on Android. `ScrollView.Context` gives `{ horizontal }` to a component inside a `ScrollView`, and `null` outside. See [Image](https://rootnative.github.io/web/image) and [ScrollView](https://rootnative.github.io/web/scrollview#context).
- **`onPress`, `onPressIn`, and `onPressOut` on a `TextInput`, as in React Native.** A press with a pointer calls them, and `onPress` then focuses the field, unless `editable` is `false`. A key in the field never presses. Before, the package dropped the three props. See [TextInput](https://rootnative.github.io/web/textinput#props).
- **`onKeyboardDidShow` and `onKeyboardDidHide` on a `ScrollView` and the lists, as in React Native.** They follow the `Keyboard` events. `onKeyboardWillShow` and `onKeyboardWillHide` never fire, as on Android. Before, the package dropped the four props. See [ScrollView](https://rootnative.github.io/web/scrollview#scroll-events).
- **`rows` on a multiline `TextInput`, as in React Native 0.88.** It sets the minimum number of rows, as `numberOfLines` does, and wins over it. Before, the package dropped `rows`, so a field written for react-native-web, which asks for `rows`, had one row. See [TextInput](https://rootnative.github.io/web/textinput#multiline).
- **`AppRegistry`, as in React Native, with the members of react-native-web.** `runApplication` renders the root component into a DOM element with React DOM, and hydrates the server HTML with `hydrate: true`. `getApplication` gives the element and the reset styles of the page for a render on a server. Also `unmountApplicationComponentAtRootTag`, `registerRunnable`, `registerConfig`, `getAppKeys`, `setWrapperComponentProvider`, and `setComponentProviderInstrumentationHook`. Before, only `@rootnative/web-expo` and `@rootnative/web-metro` had `AppRegistry`, so an app on Vite rendered with `createRoot`. See [AppRegistry](https://rootnative.github.io/web/appregistry).
- **`AssetRegistry`, `DeviceEventEmitter`, `NativeEventEmitter`, `NativeModules`, `UIManager`, and `LogBox`, as compat exports, as in react-native-web.** Libraries import them on the web: for example, `expo-constants` reads `NativeModules`, and `expo-asset` reads `AssetRegistry`. Before, only `@rootnative/web-expo` and `@rootnative/web-metro` had them, so with the Vite plugin such an import stopped the build with `MISSING_EXPORT`. See [Native APIs](https://rootnative.github.io/web/compat#native-apis).
- **`onTextLayout` on `Text`, as in React Native.** It gets the lines of the text after the first layout, and again when the lines change. Each line has `text`, `x`, `y`, `width`, `height`, `ascender`, `descender`, `capHeight`, and `xHeight`. With `numberOfLines`, you get only the lines that show, as on iOS. Also the `TextLayoutEvent` and `TextLayoutLine` types. Before, the package dropped `onTextLayout`, with a development warning. See [Lines of the text](https://rootnative.github.io/web/text#lines-of-the-text).
- **`StickyHeaderComponent` on `ScrollView` and the lists, as in React Native.** It renders each sticky header, with React Native's props: `scrollAnimatedValue`, which follows the vertical scroll offset, `nextHeaderLayoutY`, `onLayout`, `inverted`, `hiddenOnScroll`, and `scrollViewHeight`. Its ref gets `setNextHeaderY`. So a custom header that moves with the scroll works as on native. Also the `ScrollViewStickyHeaderProps` and `ScrollViewStickyHeaderInstance` types. Before, the package dropped the prop, with a development warning. See [ScrollView](https://rootnative.github.io/web/scrollview#props).
- **`accessibilityActions` and `onAccessibilityAction` in the types of each component, as in React Native, with the `AccessibilityActionInfo` and `AccessibilityActionName` types.** The web drops the two props, as react-native-web does: a screen reader on the web has no custom actions. Before, a library that passes them for the native screen readers, such as a slider, failed the type check. On `Button`, `onAccessibilityAction` now takes an `AccessibilityActionEvent`, so a typed handler fits. See [Accessibility props](https://rootnative.github.io/web/semantic-html#accessibility-props).
- **Font scaling, as an opt-in: text can follow the user's font-size setting, as on native.** With `:root { --rn-font-unit: 0.0625rem }`, a numeric `fontSize` and `lineHeight` of `Text` and `TextInput` scale with the root font size of the browser, and so does the default size. `allowFontScaling` and `maxFontSizeMultiplier` work on `Text` and `TextInput`, as on native, and a nested `Text` inherits them. Without the opt-in, the text keeps its size: the CSS is `calc(var(--rn-font-unit, 1px) * 16)` in place of `16px`, with the same result. In `0.1.0`, scaling will be the default. Before, both props were dropped. See [Font scaling](https://rootnative.github.io/web/text#font-scaling).

### Changed

- **A responder gesture ends on the context menu, a blur of the window, and a scroll of an element around the responder, as in react-native-web.** The responder gets `onResponderTerminate`, or `onPanResponderTerminate` for a `PanResponder`. For the context menu and the scroll, the termination request decides first. Before, a mouse drag went on after the page scrolled under it or the window lost the focus. See [Responder props](https://rootnative.github.io/web/view#responder-props).
- **The development warning for a flat accessibility prop of react-native-web, such as `accessibilityDisabled`, has a link to the steps.** It goes to [From react-native-web](https://rootnative.github.io/web/from-react-native-web#changes-you-make).

### Fixed

- **A touch that starts in a text field doesn't ask `onStartShouldSetPanResponder` or `onStartShouldSetResponder` above it, as on native, where the field is a responder of its own.** Before, a responder above a `TextInput` took each touch that started in the field, and got its grant and its moves. The `Capture` callbacks still ask, and a responder that asks on a move can still take the drag. See [Responder props](https://rootnative.github.io/web/view#responder-props).
- **A `PanResponder` that takes the gesture on a move gets that move in `onPanResponderMove`, and no `onPanResponderStart`, as on native.** Before, the move that granted called `onPanResponderStart` and not `onPanResponderMove`, so a drag missed its first move. A grant on a touch start still calls `onPanResponderStart`. See [PanResponder](https://rootnative.github.io/web/panresponder).

## [0.0.11] - 2026-12-02

### Added

- **Gradients in `backgroundImage`, as in React Native 0.88.** The style takes the array of `linear-gradient` and `radial-gradient` objects. `backgroundSize`, `backgroundPosition`, and `backgroundRepeat` take their arrays, with one item for each layer. The `experimental_` names of the four keys work too. Before, only a CSS string in `backgroundImage` had an effect. See [Styles](https://rootnative.github.io/web/styles#background-gradients).
- **`resizeMode: 'none'` on an `Image`, as in React Native 0.88.** The image keeps its own size and sits in the top left corner of the box, as on iOS. Before, the type didn't allow `'none'`, and the image stretched to fill the box. See [Image](https://rootnative.github.io/web/image#props).

### Fixed

- **`Dimensions` fires `change`, and `useWindowDimensions()` renders again, when the root font size changes.** For example, when a style sets a new `font-size` on `<html>`. Before, `fontScale` kept the old value until the window resized. To see the change, the package adds a hidden `<div>`, `1rem` wide, to the page when the first listener starts. See [Dimensions](https://rootnative.github.io/web/dimensions#api).
- **`resizeMode: 'center'` shrinks an image that is bigger than its box, as on native.** Before, the image kept its own size, so the box clipped it. An image smaller than the box stays at its own size in the middle, as before. With a `tintColor`, a large image still doesn't shrink.
- **`objectFit: 'none'` in the style of an `Image` works as `resizeMode: 'none'`, as on native.** Before, it worked as `center`, so the image sat in the middle of the box.
- **`fontVariationSettings` as an object, such as `{ wght: 600 }`, sets the axes of a variable font.** Before, the style wrote `[object Object]`, which isn't valid CSS, so the font kept its default axes. A string works as before.

## [0.0.10] - 2026-11-28

### Added

- **A React Native app with no Expo runs on `@rootnative/web` with Metro, through the new package `@rootnative/web-metro`.** It adds the web platform to the Metro config, serves the app on the dev server with Fast Refresh, and builds it with `rootnative-web build`. See [React Native CLI](https://rootnative.github.io/web/react-native-cli).
- **`Image` loads a Metro asset id.** In a React Native app with no Expo, Metro gives a number for `require('./logo.png')`, as on native. Before, `Image` warned and loaded nothing. Now it loads the image from the URL in the asset registry. A `srcset` lists the `@2x` and `@3x` files, and the size of the image is the default size of the box. `defaultSource` and `Image.resolveAssetSource` take an asset id too. See [Image](https://rootnative.github.io/web/image#local-images).

### Fixed

- **A Metro bundle that React Native's Babel preset builds can load the package.** Before, the browser stopped at a syntax error. The package read the mode from `import.meta`, and a Metro bundle is a classic script, where `import.meta` isn't allowed. Expo's preset transforms `import.meta`, so an Expo app had no error. Now the package reads only `process.env.NODE_ENV`.

## [0.0.9] - 2026-11-26

### Added

- **`disableIntervalMomentum` on a `ScrollView`.** With a finger, a pen, or the mouse wheel, the scroll stops at the next snap offset. Before, the prop had no effect.

### Fixed

- **A fling on a `ScrollView` with `snapToInterval`, `snapToOffsets`, or `pagingEnabled` ends on a snap offset, as on native.** Before, the list snapped only after the scroll settled. So a fling went on, stopped, and then scrolled back to a snap offset. Now, while a finger, a pen, or the mouse wheel moves the list, the browser's own scroll snap stops the scroll on a snap offset. After a keyboard scroll, a drag of the scrollbar, or `scrollTo`, the list snaps when the scroll settles, as before. `snapToOffsets` with `snapToStart={false}` or `snapToEnd={false}` always snaps that way. See [ScrollView](https://rootnative.github.io/web/scrollview#props).
- **A quick spin of the mouse wheel on a snapping `ScrollView` is one scroll.** The wheel scrolls in steps, and a browser can fire `scrollend` after each step. Before, the list snapped after each step. So a spin of steps shorter than half the interval went back each time, and the list didn't move. Now a scroll with the wheel ends when no wheel event comes for 150 ms, and `onMomentumScrollEnd` comes once. See [ScrollView](https://rootnative.github.io/web/scrollview#scroll-events).
- **A `ScrollView` snaps again when a wheel or a touch interrupts the smooth scroll of its snap.** Before, the list could stop between two snap points, because the settle at the end of the user's scroll counted as the end of the snap.
- **`role` and `accessibilityRole` on a `TextInput` reach the element.** Before, the field had no `role` attribute, so a `role="searchbox"` or a `role="combobox"` field was a plain text box to a screen reader. The field keeps its `<input>` or `<textarea>`. See [Semantic HTML](https://rootnative.github.io/web/semantic-html#roles-that-pick-an-element).
- **In a right-to-left layout, a horizontal `ScrollView` snaps to the nearest snap offset after a keyboard scroll, a drag of the scrollbar, or `scrollTo`.** Before, the list went back to its start after each of these scrolls, because the snap read the scroll offset as a left-to-right one.

## [0.0.8] - 2026-11-24

### Fixed

- **An `onKeyDown` that calls `preventDefault()` on Enter or Space stops the key press of a `Pressable`, as in the DOM.** Before, the press came anyway. An app that presses on Space itself, because react-native-web presses only on Enter for most roles, then pressed two times: once in its handler on key down, and again on key up. A checkbox or a switch with such a handler changed two times and kept its value. Now the handler owns the key. The same applies to `usePressability`. See [Pressable](https://rootnative.github.io/web/pressable#how-a-press-works).
- **A Jest test with jsdom can render `onLayout`, `onContentSizeChange`, and the lists.** jsdom has no `ResizeObserver`, and no `scrollTo` on an element. Before, these threw on mount there: a `View` or a `Text` with `onLayout`, a `KeyboardAvoidingView`, a `TextInput` with `onContentSizeChange`, a `ScrollView` with a `ref`, and each `FlatList`, `SectionList`, and `VirtualizedList`. Now, without `ResizeObserver`, `onLayout` doesn't fire, and `onContentSizeChange` reports one time on mount. Without `scrollTo`, a scroll does nothing. See [Tests](https://rootnative.github.io/web/expo#tests).

## [0.0.7] - 2026-11-24

### Fixed

- **In a `Modal` or an `Alert` on iOS Safari, `keyboardDidShow` fires once for each show.** Safari moves the page up to show the focused field, and the scroll lock of the modal moves it back. Before, `Keyboard` reported both states, so the event fired two times, the first one with a keyboard that covers nothing. Now the state after the scroll back is the only one. If that scroll doesn't come, the moved state is reported after 250 ms.

## [0.0.6] - 2026-11-24

### Fixed

- **An `Image` that fails to load leaves the box empty, as on native.** Before, the browser drew its broken-image icon in the box, and the `alt` text over it. Now the `<img>` hides, and the box carries `role="img"` and the label, so the image keeps its accessible name. A new `source` shows the image again. The same applies while a source with `headers` loads. See [Image](https://rootnative.github.io/web/image).
- **An `Image` that completes before React attaches `onLoad` and has a natural width of 0 fires `onLoad`, not `onError`.** This is a cached image, or one that loaded from the server HTML before hydration. Before, a natural width of 0 counted as broken, but a loaded image can have one: for example, a 1 px image that a `width` in a source list scales down. Now a second image of the same URL, from the cache, tells if it's broken.
- **A `PanResponder` that takes the gesture on a move can say yes after any distance, as on native.** Before, the browser started its own pan after a small move (16 px in Chromium), and a responder that said yes later got `pointercancel`. That was true also for a horizontal drag on a page that scrolls only vertically, so the element needed `touchAction`. Now, until the responder decides, the browser doesn't pan for one finger, unless the page or a scroll container around the element scrolls along the move. Then the browser gets the touch, as a scroll view does on native. See [PanResponder](https://rootnative.github.io/web/panresponder#scroll-on-a-touch-screen).
- **A tap outside a focused `TextInput` keeps the keyboard open, as on native.** Before, the browser moved the focus on each tap, so the keyboard hid, also for a tap on a `Pressable`. Now a touch or a pen tap keeps the focus in the field, and the tap still reaches what it lands on. Inside a `ScrollView`, `keyboardShouldPersistTaps` decides, as on native: `'never'` (the default) lets the tap blur the field, `'handled'` keeps the focus when a pressable or a responder takes the tap, and `'always'` keeps it. With `'never'`, the tap still reaches its target, where native uses the first tap only to hide the keyboard. A mouse click keeps the browser's rule. See [TextInput](https://rootnative.github.io/web/textinput#a-tap-outside-the-field).
- **A `PanResponder` no longer makes each touch scroll of the page wait for the main thread.** Before, the first responder added a `touchmove` listener to the document that wasn't passive, so the browser asked the page before each touch scroll, also far from any responder, and a busy page started to scroll late. Now only the element with the pan handlers has the listener: a `View` or a `Text` adds it when it mounts, and another element with its first touch.
- **`hitSlop` no longer makes the first layout load a font that no text uses.** The hit area of `Pressable`, `TouchableOpacity`, and `TouchableHighlight` is an invisible `::before` box, and its empty content is a line of text, so the browser needs its font. On a `<button>`, that was the browser's default font for buttons, which the page loaded only for this box: about 2 ms of the first layout in Chromium. The box now has the font of a default `Text`.

## [0.0.5] - 2026-11-23

### Added

- **The Vite plugin loads the fonts of the icon sets of `@react-native-vector-icons`.** The package loads a font only through Expo, so with no Expo each icon was an empty box until the app added a `FontFace`. Now the plugin adds the font of each icon set to the page. See [Icon fonts](https://rootnative.github.io/web/vite-plugin#icon-fonts).
- **`SafeAreaView`**, deprecated, as in React Native, with its warning. A view with padding from the safe-area insets of the browser on each physical side. A padding in `style` wins. See [SafeAreaView](https://rootnative.github.io/web/safeareaview).
- **`InputAccessoryView`**. It renders nothing and warns, as on Android. See [InputAccessoryView](https://rootnative.github.io/web/inputaccessoryview).
- **`ImageBackground`**, as in React Native: a view with an image that fills it, under its children, with the `imageStyle` and `imageRef` props. See [ImageBackground](https://rootnative.github.io/web/imagebackground).

## [0.0.4] - 2026-11-23

### Fixed

- **A style value that moves no longer adds a CSS rule for each value.** Before, each new value of a style from React state got a rule that stayed for the life of the page: one drag of a slider thumb added 236 rules. Now, in the browser, a longhand property gets a class for its first 64 values, and a new value after that goes into the `style` attribute of the element. A value that has its class keeps it, a shorthand always gets a class, and a server render writes only classes, so hydration doesn't change. See [Styles](https://rootnative.github.io/web/styles).

## [0.0.3] - 2026-11-23

No change in the runtime. This version ships with `@rootnative/web-expo` `0.0.3`, which adds the Metro helper `withRootNative` and fixes `expo-system-ui` on the web.

### Changed

- **The Expo part of `llms.txt`** describes `withRootNative`, and says that an app without react-native-web keeps `react-dom`. It also says that `expo-system-ui` works and `@expo/html-elements` doesn't. See [Expo](https://rootnative.github.io/web/expo).

## [0.0.2] - 2026-11-22

### Added

- **`inert` and `suppressHydrationWarning`** on `View` and `Text`. Both pass to the element, as on react-native-web. Before, they were dropped, so React reported a hydration error for a `Text` that shows the time. See [Server rendering](https://rootnative.github.io/web/server-rendering#values-that-differ-on-the-server).
- **A development warning for a flat accessibility prop of react-native-web**, such as `accessibilityDisabled`. React Native doesn't have these props, so this package drops them. The warning names the `aria-*` prop to use, for example `aria-disabled`.

### Fixed

- **`hrefAttrs` on a `View` or a `Text` with `href`** now sets `target`, `rel`, and `download` on the `<a>`, as on react-native-web. Before, the prop was dropped, so an Expo Router `<Link target="_blank">` opened in the same tab. A `target` with no leading `_` gets one, and a direct `target`, `rel`, or `download` prop wins. `unstable_createElement` maps it too. See [Compat exports](https://rootnative.github.io/web/compat#props-from-react-native-web).
- **`dataSet`** now becomes `data-*` attributes, as on react-native-web: `{ fooBar: 'x' }` gives `data-foo-bar="x"`. Before, the prop was dropped, so an element that a library marked with it had no attribute, also in the server HTML. A `data-*` prop with the same name wins. See [Compat exports](https://rootnative.github.io/web/compat#props-from-react-native-web).

## [0.0.1] - 2026-11-21

The first stable release. A React Native app runs in the browser as a real web app, with semantic HTML, atomic CSS, server rendering, and SEO tags. [Status](https://rootnative.github.io/web/status) lists what ships, and each docs page says what differs from iOS and Android.

### Added

- **Components:** `View`, `Text`, `Image`, `Pressable`, `TouchableHighlight`, `TouchableNativeFeedback`, `TouchableOpacity`, `TouchableWithoutFeedback`, `Button`, `ScrollView`, `FlatList`, `VirtualizedList`, `SectionList`, `VirtualizedSectionList`, `RefreshControl`, `TextInput`, `Switch`, `ActivityIndicator`, `Modal`, `KeyboardAvoidingView`, and `StatusBar`.
- **APIs:** `StyleSheet`, `Platform`, `Dimensions`, `useWindowDimensions`, `Appearance`, `useColorScheme`, `AppState`, `Keyboard`, `Linking`, `Alert`, `Share`, `Vibration`, `Clipboard`, `AccessibilityInfo`, `I18nManager`, `BackHandler`, `PixelRatio`, `processColor`, `PanResponder`, `Easing`, `LayoutAnimation`, and `usePressability`.
- **`Animated`**, with all of React Native's API and the hooks `useAnimatedValue`, `useAnimatedValueXY`, and `useAnimatedColor`. With `useNativeDriver: true`, a `timing` or a `spring` that moves only `transform` and `opacity` runs on the Web Animations API. See [Animated](https://rootnative.github.io/web/animated).
- **`Head`** from `@rootnative/web/dom`, for the tags in `<head>`. See [SEO](https://rootnative.github.io/web/seo).
- **Server rendering** with `react-dom/server` and no helper. Each component puts its CSS into the HTML as React 19 style elements, and the page hydrates with no second copy of a rule. See [Server rendering](https://rootnative.github.io/web/server-rendering).
- **For libraries:** `unstable_createElement`, `findNodeHandle`, `TurboModuleRegistry`, and the entries `@rootnative/web/assets-registry` and `@rootnative/web/style`. See [Compat exports](https://rootnative.github.io/web/compat).
- **The Vite plugin**, `rootnative()` from `@rootnative/web/vite`. It resolves `react-native` to this package, resolves `.web` files first, defines `__DEV__`, and puts `'web'` in place of `Platform.OS`. Its `worklets` option runs the Babel plugin of `react-native-worklets`, for Reanimated. It resolves `expo-font` to a module that throws, so a project with Expo installed still builds. See [Vite plugin](https://rootnative.github.io/web/vite-plugin).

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
