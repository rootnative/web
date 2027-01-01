---
id: semantic-html
title: Semantic HTML
description: The role prop picks the HTML element, so a React Native tree renders as real landmarks, headings, lists, and links.
---

# Semantic HTML

The `role` prop picks the HTML element. You don't need a web-only component or a web-only prop.

```tsx
<View role="main">
  <View role="navigation" />
  <Text role="heading" aria-level={1}>
    Title
  </Text>
  <View role="list">
    <View role="listitem">
      <Text>One</Text>
    </View>
  </View>
  <Text href="/about" role="link">
    About
  </Text>
</View>
```

```html
<main>
  <nav></nav>
  <h1>Title</h1>
  <ul>
    <li><div>One</div></li>
  </ul>
  <a href="/about">About</a>
</main>
```

Screen readers, search engines, and browser features such as reader mode get the same structure that native accessibility tools get.

## Roles that pick an element

| `role`             | Element                                                       |
| ------------------ | ------------------------------------------------------------- |
| `article`          | `<article>`                                                   |
| `banner`           | `<header>`                                                    |
| `button`           | `<button type="button">`, so it never submits a form          |
| `complementary`    | `<aside>`                                                     |
| `contentinfo`      | `<footer>`                                                    |
| `figure`           | `<figure>`                                                    |
| `form`             | `<form>`                                                      |
| `heading`          | `<h1>` to `<h6>`, from `aria-level`. The default level is 2.  |
| `link` with `href` | `<a>`                                                         |
| `list`             | `<ul>`                                                        |
| `listitem`         | `<li>`                                                        |
| `main`             | `<main>`                                                      |
| `navigation`       | `<nav>`                                                       |
| `separator`        | `<hr>`. A separator with children is a `<div>` with the role. |

Each element in this table keeps the `role` attribute too, for example `<button role="button">`, as on react-native-web. Some libraries read the role from the attribute and not from the tag.

Every other role keeps the default element, with a `role` attribute: `<div>` for `View` and `Text`, and `<span>` for a `Text` inside a `Text`. With `href`, the element is an `<a>`: see [Links](#links).

A `TextInput` always keeps its `<input>` or `<textarea>`. Each role is a `role` attribute there, for example `role="searchbox"` or `role="combobox"`.

The table roles (`table`, `row`, `cell`, and the others) also stay on a `<div>` with the ARIA role. A real `<table>` would let the HTML parser move elements around, so the server HTML wouldn't match the React tree, and flex layout wouldn't apply.

## Links

`href` on a `View` or a `Text` renders an `<a>`. You don't need `role="link"` with it. On a `Text`, `target`, `rel`, and `download` pass to the anchor too. These props are web only.

`role="link"` without `href` keeps the default element and adds `role="link"`.

`href` also works with a role such as `tab` or `menuitem`. The element is an `<a>` with that role, so a user can open it in a new browser tab, and search engines find the link.

```tsx
<Pressable
  role="tab"
  href="/settings"
  onPress={(event) => {
    event.preventDefault()
    openSettings()
  }}
>
  <Text>Settings</Text>
</Pressable>
```

```html
<a role="tab" href="/settings"><div>Settings</div></a>
```

Call `preventDefault()` in an `onPress` that navigates. Without it, the browser also loads the page of the `href`. On a `Pressable` with such a role, Space calls `onPress` too, as on a `Pressable` with no `href`. On a plain link, Space scrolls the page.

A role that picks its own element, such as `button` or `heading`, keeps that element, and `href` doesn't open anything there. For a heading that is a link, put a `Text` with `href` inside the heading.

## `accessibilityRole`

`accessibilityRole` works too. When you set both, `role` wins. The older names map to their ARIA roles:

| `accessibilityRole`   | Role        |
| --------------------- | ----------- |
| `header`              | `heading`   |
| `image`               | `img`       |
| `imagebutton`         | `button`    |
| `summary`             | `region`    |
| `adjustable`          | `slider`    |
| `search`              | `searchbox` |
| `text`, `keyboardkey` | `none`      |

## Accessibility props

The React Native accessibility props become ARIA attributes:

| Prop                                                                             | Attribute                                                                      |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `accessibilityLabel`                                                             | `aria-label`                                                                   |
| `accessibilityLabelledBy`                                                        | `aria-labelledby`. An array joins with spaces.                                 |
| `accessibilityHint`                                                              | `aria-description`                                                             |
| `accessibilityLiveRegion`                                                        | `aria-live`. `none` is `off`.                                                  |
| `accessibilityState`                                                             | `aria-busy`, `aria-checked`, `aria-disabled`, `aria-expanded`, `aria-selected` |
| `accessibilityValue`                                                             | `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext`            |
| `accessibilityViewIsModal`                                                       | `aria-modal`                                                                   |
| `accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"` | `aria-hidden`                                                                  |
| `nativeID`, `id`                                                                 | `id`                                                                           |
| `testID`                                                                         | `data-testid`                                                                  |
| `focusable`                                                                      | `tabIndex` 0, or -1 for `false`. `tabIndex` wins when you set both.            |

`aria-*` props pass through as you write them. An `aria-*` prop wins over the mapped prop with the same meaning.

`accessibilityActions` and `onAccessibilityAction` are in the types, as on native, and the web drops them, as react-native-web does. A screen reader on the web has no custom actions, so `onAccessibilityAction` never fires. Give a keyboard user the same actions with `onKeyDown`, for example the arrow keys on an `adjustable` element.

`accessibilityLanguage` (iOS) works on a [`Button`](/button) only. For other text, set `lang` on the [`Text`](/text).

A flat accessibility prop of react-native-web, such as `accessibilityDisabled`, is dropped, because React Native doesn't have it. In development, a warning names the `aria-*` prop to use.

`data-*` props pass through too, and so does `dataSet`, their react-native-web form. See [Props from react-native-web](/compat#props-from-react-native-web). Any other prop that isn't a React Native prop is dropped, so it never reaches the element.
