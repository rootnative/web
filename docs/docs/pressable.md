---
id: pressable
title: Pressable
description: Detects press, long press, hover, and focus from a mouse, a pen, touch, or the keyboard, with the React Native press timing.
---

# `Pressable`

Detects a press, a long press, hover, and focus. It works with a mouse, a pen, touch, and the keyboard, with the press timing of React Native.

```tsx
import { Pressable, StyleSheet, Text } from 'react-native'

export function SaveButton({ onSave }) {
  return (
    <Pressable
      role="button"
      onPress={onSave}
      style={({ pressed, hovered, focused }) => [
        styles.button,
        hovered && styles.hovered,
        pressed && styles.pressed,
        focused && styles.focusRing,
      ]}
    >
      <Text>Save</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: { padding: 12, borderRadius: 8, backgroundColor: '#e5e7eb' },
  hovered: { backgroundColor: '#d1d5db' },
  pressed: { backgroundColor: '#9ca3af' },
  focusRing: { outlineWidth: 2, outlineStyle: 'solid', outlineColor: '#2563eb' },
})
```

Give an action `role="button"`. It renders a `<button type="button">`, so screen readers announce a button and the browser handles the keyboard. Without a role, `Pressable` renders a focusable `<div>`.

## How a press works

- **Mouse, pen, or touch.** The primary button only. `onPressIn` fires on the pointer down, and `onPress` fires when you release inside the press area. The press area is the element, plus `hitSlop`, plus `pressRetentionOffset`.
- **Keyboard.** Enter or Space, while the `Pressable` has focus. `onPressIn` fires on key down, and `onPress` on key up. Space doesn't scroll the page. With `role="button"`, the browser handles the key, and only `onPress` fires. If your `onKeyDown` calls `preventDefault()` on the key, the key doesn't press. So a Space handler that you wrote for react-native-web doesn't press two times.
- **Assistive technology, or `element.click()`.** `onPress` fires with the click event.
- **A link.** With `href`, `onPress` fires for a plain click or Enter. When the click has a modifier key (Cmd, Ctrl, Shift, or Alt), or the link has a `target` other than `_self`, the browser opens the link in a new tab or window, and `onPress` doesn't fire. So an `onPress` that navigates doesn't move this page too. `onPressIn` and `onPressOut` still fire. To record each click on the link, use `onClick`.
- **`onClick`.** Your `onClick` runs after `onPress`. When `onPress` calls `preventDefault()`, `event.defaultPrevented` is `true` in `onClick`. Enter and Space send a click only to a button, and Enter to a link. On other elements they call `onPress` alone.
- **Long press.** `onLongPress` fires after `delayLongPress`, 500 ms by default. On a touch screen, a long press with `onLongPress` doesn't open the context menu. On a link, a press with `onLongPress` doesn't start a drag of the link when the mouse moves. With no `onLongPress`, the link keeps its drag: a mouse move during the press then starts the drag, and the press ends with no `onPress`, as on a plain web link.
- **Quick taps.** `onPressOut` waits until the press is at least 130 ms long, so a quick tap still shows the pressed style, as on native.
- **The click after a tap.** A browser sends a click after each tap. When the press put new content under the finger, for example a modal, that click stops, so it presses nothing else. A click on the pressed element goes through, so a link still navigates.
- **The mouse pointer.** A `Pressable` that isn't `disabled` shows the `pointer` cursor. A `cursor` in `style` wins.

## A row that navigates

Give a row that opens another screen an `href`. It then renders an `<a>`, not a `<div>`. So the user can open it in a new tab, copy the link, and see the target in the status bar, and a search engine can follow it.

```tsx
<Pressable
  href={`/items/${item.id}`}
  onPress={(event) => {
    event.preventDefault()
    router.push(`/items/${item.id}`)
  }}
>
  <Text>{item.title}</Text>
</Pressable>
```

Call `event.preventDefault()` in an `onPress` that navigates. Without it, a click or Enter calls `onPress`, and then the browser loads the page of the `href` too. You don't need to check the modifier keys: a click that opens a new tab doesn't call `onPress`.

A router can set both for you. With Expo Router, put its `Link` around the `Pressable`:

```tsx
<Link href="/items/42" asChild>
  <Pressable>
    <Text>Item 42</Text>
  </Pressable>
</Link>
```

With React Navigation, spread the props of `useLinkProps` on the `Pressable`:

```tsx
const linkProps = useLinkProps({ screen: 'Item', params: { id: 42 } })

return (
  <Pressable {...linkProps}>
    <Text>Item 42</Text>
  </Pressable>
)
```

### The warnings in development

In development, a press that navigates with no `href` logs a warning, one time for each target:

```
A press navigated to /items/42, but the element has no `href`, so the browser can't open it in a new tab.
```

Add the `href` that the warning names. If the press is an action and not a link, for example "Log in" or "Close", set `role="button"`. An element with a role other than `link` doesn't warn.

An element with `role="link"` and `onPress`, but no `href`, also logs a warning, and that one doesn't wait for a press. It names the first such element that renders, and it logs one time for the page.

The warning for a press needs the Navigation API of the browser. It looks at the path of the URL only, for one second after the press. So a press that goes back, or that changes only the query or the hash, doesn't warn. A production build has no warnings.

## State

`style` and `children` can be functions of the state:

| Field     | Meaning                                                                                                    |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| `pressed` | True while a press is down.                                                                                |
| `hovered` | **Web only.** True while a mouse or a pen is over the element. Touch never sets it.                        |
| `focused` | **Web only.** True while the element has keyboard focus, so a focus ring doesn't show after a mouse click. |

As on native, only a `Pressable` whose `style` or `children` is a function renders again when the state changes.

## Props

| Prop                                                               | On the web                                                                                                                                                        |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onPress`, `onPressIn`, `onPressOut`, `onLongPress`, `onPressMove` | The event's `nativeEvent` is the DOM event with `locationX`, `locationY`, `pageX`, `pageY`, `timestamp`, `touches`, and `changedTouches` added.                   |
| `onPress`                                                          | Gets the pointer up event. A keyboard or assistive technology press gets the click event. `preventDefault()` on it cancels the click, so a link doesn't navigate. |
| `onHoverIn`, `onHoverOut`, `delayHoverIn`, `delayHoverOut`         | A mouse or a pen. Touch doesn't hover.                                                                                                                            |
| `onFocus`, `onBlur`                                                | Focus events of the element.                                                                                                                                      |
| `href`                                                             | **Web only.** Renders an `<a>`. See [A row that navigates](#a-row-that-navigates).                                                                                |
| `disabled`                                                         | Sets `aria-disabled`, takes the element out of the tab order, and stops every press. With `href`, a click doesn't open the link.                                  |
| `hitSlop`                                                          | An invisible `::before` box grows the hit area. A parent with `overflow: 'hidden'` clips it.                                                                      |
| `pressRetentionOffset`                                             | How far a pointer can leave the element and still press it. The default is 20 on three sides and 30 at the bottom, as on native.                                  |
| `cancelable`                                                       | `false` sets `touch-action: none`, so a scroll that starts on the element can't cancel the press.                                                                 |
| `unstable_pressDelay`                                              | Delays `onPressIn`.                                                                                                                                               |
| `testOnly_pressed`                                                 | Forces the pressed state.                                                                                                                                         |
| `focusable`                                                        | `false` takes the element out of the tab order. With `accessible={false}`, it's out of the tab order by default, as on native, and `true` puts it back.           |
| `onClick`, `onKeyDown`, and the other DOM handlers                 | **Web only.** Your handler runs first, then the press handling. `onClick` runs after `onPress`: see [How a press works](#how-a-press-works).                      |
| View props                                                         | As on [`View`](/view).                                                                                                                                            |
| The responder props                                                | Do nothing: the press sets them, as on native.                                                                                                                    |
| `android_ripple`, `android_disableSound`, `blockNativeResponder`   | Native only. Accepted and ignored.                                                                                                                                |

## Ref

The ref is the DOM element. It has the measure methods of [`View`](/view#ref). The type is `PressableInstance`.
