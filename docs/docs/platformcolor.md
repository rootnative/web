---
id: platformcolor
title: PlatformColor
description: PlatformColor gives a color of the system theme. On the web, it returns a CSS system color.
---

# `PlatformColor`

Gives a color of the system theme. On iOS and Android, it takes the names of native colors. On the web, it returns the first name that is a [CSS system color](https://developer.mozilla.org/docs/Web/CSS/system-color), and the browser picks the color from the theme of the system.

```tsx
import { Platform, PlatformColor, Text } from 'react-native'

const label = Platform.select({
  ios: PlatformColor('label'),
  android: PlatformColor('?android:attr/textColor'),
  default: PlatformColor('canvastext'),
})

export const Hello = () => <Text style={{ color: label }}>Hello</Text>
```

| Arguments                                         | Result on the web                    |
| ------------------------------------------------- | ------------------------------------ |
| Names, and one of them is a CSS system color      | The first of those names, as it is.  |
| Only native names, such as `systemBlue`           | `undefined`.                         |
| Only native names, then `{ fallback: '#6750a4' }` | The fallback, if it's a valid color. |

- The CSS system colors are `canvas`, `canvastext`, `linktext`, `visitedtext`, `activetext`, `buttonface`, `buttontext`, `field`, `fieldtext`, `highlight`, `highlighttext`, and `graytext`. The case of a name doesn't matter.
- The newer ones are `accentcolor`, `accentcolortext`, `buttonborder`, `mark`, `marktext`, `selecteditem`, and `selecteditemtext`. A browser that doesn't have one ignores the style declaration.
- React Native's type is an opaque color, so code that type-checks on native type-checks here. An options object with `fallback` is a web extension, as in react-native-web 0.22.
