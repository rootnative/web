---
id: stylesheet
title: StyleSheet
description: StyleSheet.create, flatten, compose, absoluteFill, hairlineWidth, and the unstable_supportsMinWidth flag on the web.
---

# `StyleSheet`

Creates and combines styles, as on native. See [Styles](/styles) for how a style becomes CSS.

```tsx
import { StyleSheet } from 'react-native'

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 12 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
})
```

| Member                                 | On the web                                                                                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `StyleSheet.create(styles)`            | Returns the same objects, frozen. A frozen style compiles to CSS once, so prefer it for every static style.                    |
| `StyleSheet.flatten(style)`            | Merges a style array into one object. Later entries win.                                                                       |
| `StyleSheet.compose(a, b)`             | `[a, b]` when both are set, else the one that is set.                                                                          |
| `StyleSheet.absoluteFill`              | `{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }`, frozen.                                                      |
| `StyleSheet.absoluteFillObject`        | The same object. Spread it into a style to add more properties.                                                                |
| `StyleSheet.hairlineWidth`             | `1` on each screen. See [Thin lines](#thin-lines).                                                                             |
| `StyleSheet.unstable_supportsMinWidth` | `true`. Web only: a style can have the [`unstable_minWidth`](/styles#window-width) key. React Native doesn't have this member. |

## Thin lines

On native, `hairlineWidth` depends on the density of the screen, and is about one device pixel. On the web it's always `1`, as in react-native-web. On a 2x screen, that's 2 device pixels. It doesn't follow the density, for two reasons:

- The server doesn't know the density, and the browser must render the same styles as the [server](/server-rendering).
- A `View` with a `height` below 1 can disappear: some browsers round it to 0.

For the thinnest line, use a border of `0.5`. A browser draws each border with at least one device pixel, so this line is one device pixel on a 1x, a 2x, and a 3x screen:

```tsx
const styles = StyleSheet.create({
  row: { borderBottomWidth: 0.5, borderBottomColor: '#ccc' },
})
```
