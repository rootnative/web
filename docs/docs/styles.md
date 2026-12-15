---
id: styles
title: Styles
description: How React Native styles become CSS on the web, with the same defaults, units, flex rules, and shorthand order as native.
---

# Styles

You style with the `style` prop and `StyleSheet.create`, as on native. At runtime, each declaration becomes one atomic CSS class, and every element with the same declaration shares that class.

```tsx
const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12, backgroundColor: '#fff' },
})
```

Prefer `StyleSheet.create` for static styles. Its objects are frozen, so their class names compile once. An inline style object compiles again on each render.

A style value that moves, such as a position that you set from state on each frame, doesn't add a CSS rule for each value. In the browser, a property gets a class for its first 64 values. After that, each value of the property in an inline style object goes into the `style` attribute of the element. This includes the first 64 values, so the `class` of the element doesn't change on each render. A value from `StyleSheet.create` keeps its class. The result on the screen is the same. For an animation, use [`Animated`](/animated), which writes the `style` attribute too.

## Defaults

Every `View` starts with the React Native defaults: `display: flex`, `flexDirection: 'column'`, `alignItems: 'stretch'`, `flexShrink: 0`, `position: 'relative'`, and a border box.

Every `Text` starts at 14 px, black, in the system font, and keeps its spaces and line breaks.

Any style of yours wins over a default, as on native. For example, `flex: 1` beats the default `flexShrink: 0`.

## Values

- **Numbers get `px`.** `padding: 16` is `16px`, and `lineHeight: 20` is `20px`, as on native. `flex`, `flexGrow`, `flexShrink`, `opacity`, `zIndex`, `aspectRatio`, and `fontWeight` stay unitless.
- **Strings pass through.** `'50%'` and `'auto'` work as they do on native.
- **Colors use the React Native parser.** Named colors, hex, `rgb()`, `hsl()`, and `hwb()` all work. A CSS system color (see [`PlatformColor`](/platformcolor)), `currentColor`, `inherit`, and `var(…)` go to the browser as they are. Any other color that React Native can't parse is dropped.

## Flex

`flex` follows the React Native rules, not the CSS ones:

| Value      | CSS        | Meaning                                        |
| ---------- | ---------- | ---------------------------------------------- |
| `flex: 1`  | `1 1 0%`   | Grow and shrink, from a size of 0              |
| `flex: 0`  | `0 0 auto` | Keep the size of the content                   |
| `flex: -1` | `0 1 auto` | Keep the size of the content, shrink if needed |

`gap`, `inset`, `display: 'contents'`, and `position: 'static'` pass through to CSS.

## Shorthands and longhands

A longhand always wins over a shorthand, whatever the key order, as on native. So `flexShrink` or `flexBasis` wins over the matching part of `flex`:

```tsx
// The top padding is 16. The other three sides are 8.
const styles = StyleSheet.create({ box: { paddingTop: 16, padding: 8 } })
```

## Right-to-left

The start and end props map to CSS logical properties, so the browser flips them when the page direction is right-to-left:

| Prop                                                                                             | CSS                                        |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------ |
| `marginStart`, `marginEnd`, `paddingStart`, `paddingEnd`                                         | `margin-inline-start` and the others       |
| `start`, `end`                                                                                   | `inset-inline-start`, `inset-inline-end`   |
| `borderStartWidth`, `borderEndWidth`, `borderStartColor`, `borderEndColor`                       | `border-inline-start-width` and the others |
| `borderTopStartRadius`, `borderTopEndRadius`, `borderBottomStartRadius`, `borderBottomEndRadius` | `border-start-start-radius` and the others |

`marginHorizontal` and `paddingHorizontal` set the left and right sides, as on native.

`marginLeft`, `paddingLeft`, `left`, and their right partners swap sides in a right-to-left layout, as on native. `I18nManager.swapLeftAndRightInRTL(false)` keeps them on the physical side. See [`I18nManager`](/i18nmanager#left-and-right-styles).

## Transforms, shadows, and filters

- **`transform`** takes the React Native array, for example `[{ translateX: 10 }, { rotate: '45deg' }]`, or a CSS string. `transformOrigin` works too.
- **`boxShadow`** takes the React Native object array or a CSS string.
- **`shadowColor`, `shadowOffset`, `shadowOpacity`, `shadowRadius`** become a `box-shadow` when you don't set `boxShadow`.
- **`textShadowColor`, `textShadowOffset`, `textShadowRadius`** become a `text-shadow`.
- **`filter`** takes the React Native array, for example `[{ blur: 4 }]`, or a CSS string.

## Background gradients

```tsx
<View
  style={{
    height: 120,
    backgroundImage: [
      {
        type: 'linear-gradient',
        direction: 'to bottom',
        colorStops: [{ color: '#6750a4' }, { color: 'transparent', positions: ['80%'] }],
      },
    ],
  }}
/>
```

- **`backgroundImage`** takes the React Native array of `linear-gradient` and `radial-gradient` objects, or a CSS string. One invalid layer drops the whole value, as on native.
- **`backgroundSize`, `backgroundPosition`, and `backgroundRepeat`** take the React Native array, with one item for each layer, or a CSS string.
- The `experimental_` names of these four keys work too. When you set both names, the name without `experimental_` wins.
- A string goes to CSS as it is. So CSS that native can't read works only on the web.
- A `circle` with a `size` of `{ x, y }` uses `x` as its radius.

## Fonts

- `fontFamily: 'System'` is the system font stack of the browser.
- The named weights (`'thin'`, `'light'`, `'medium'`, `'semibold'`, `'heavy'`, `'black'`, and the others) become their numbers.
- `fontVariant` takes the React Native array.

## Window width

React Native has no media queries, so a layout that changes with the window reads the width in JavaScript. On a server render, and in a static export, that width is 0. The HTML then has the layout of the narrowest window, and the page jumps when the script runs.

The `unstable_minWidth` style key gives the browser the values for a wider window as CSS, so the HTML is correct at each width before any script runs. It works only on this runtime. The name can change before 1.0.

```tsx
const styles = StyleSheet.create({
  intro: {
    gap: 16,
    unstable_minWidth: {
      600: { gap: 24, paddingTop: 24 },
      840: { flexDirection: 'row' },
    },
  },
})
```

Each key is a window width in CSS pixels, and its style applies from that width up. The style at a width is the same as this style array: the plain values, then the style of each key up to the width, smallest first.

- A larger width wins over a smaller one, and each wins over the plain values. The order of the keys in the source has no effect.
- A longhand still wins over a shorthand: with `paddingTop: 4` as a plain value and `padding: 8` from 600, the top padding stays 4.
- In a style array, the width values merge for each width and each property, and the later entry wins.
- A later plain value removes the earlier width values of its property. So `[styles.intro, { gap: 8 }]` has a gap of 8 at each width.
- The width is `window.innerWidth`, the same number that `useWindowDimensions()` gives.

Each value becomes an atomic class inside a media query. The ranges of one property never overlap, so the result doesn't depend on the order of the rules.

Limits:

- Write the style with `StyleSheet.create`. An inline style object with the key compiles again on each render.
- A value in the `style` attribute applies at each width. So [`Animated`](/animated) and libraries that write inline styles ignore the key.
- `pointerEvents: 'box-none'` and `'box-only'` have no effect as a width value.
- A style in a width has no `unstable_minWidth` of its own.
- Other runtimes don't have the key. For code that also runs on native, read `StyleSheet.unstable_supportsMinWidth`, which is `true` only on this runtime, and use `useWindowDimensions()` when it's not.

## Native-only style props

`elevation`, `borderCurve`, `includeFontPadding`, and `overlayColor` have no web effect. The package accepts them and ignores them.

## Types

The style props take the types of React Native 0.88: `ViewStyle`, `TextStyle`, and `ImageStyle`. A style that type-checks on native type-checks here, and `StyleSheet.create` checks each key and value, as on native.

The types differ from native for three keys:

| Key                 | On the web                                                                                                                      |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `touchAction`       | Web only. Set it on an element that you drag along the axis of a scroll on a touch screen. See [`PanResponder`](/panresponder). |
| `transform`         | Takes no `Animated` value, as a plain `View` can't animate it. Use [`Animated.View`](/animated).                                |
| `unstable_minWidth` | Web only. The values of the style for a wider window. See [Window width](#window-width).                                        |

The package passes any other CSS property through to CSS, but the types don't have it. Cast the style:

```tsx
import type { ViewStyle } from 'react-native'

const fade = { transition: 'opacity 200ms' } as ViewStyle

// React Native's cursor is 'auto' or 'pointer', so another value needs `unknown` first.
const grab = { cursor: 'grab' } as unknown as ViewStyle
```

### The type of `unstable_minWidth` in an app

An app with the declaration file of the [Vite setup](/installation#add-the-types) has the key in its style types. An app that type-checks against `react-native`, as an Expo app does, adds it with one line in a file that its `tsconfig.json` includes:

```ts title="src/rootnative.d.ts"
import type {} from '@rootnative/web/unstable-min-width'
```

The import needs `@rootnative/web` in the `dependencies` of the app. A strict package manager, such as pnpm, doesn't find it through `@rootnative/web-expo` or `@rootnative/web-metro`.
