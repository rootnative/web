import { StyleSheet as runtimeStyleSheet } from '../../apis/StyleSheet'
import { createReactDOMStyle } from '../../style'
import type { CSSDeclarations, FlatStyle, StyleProp } from '../../style/types'

/** The result of react-native-web's `StyleSheet()`: the class names, then the inline style. */
export type ResolvedStyle = readonly [className: string, inlineStyle: CSSDeclarations]

// Each declaration goes into the inline style, as react-native-web does for a style that
// `StyleSheet.create` didn't make. react-native-web also takes a `writingDirection` option. It
// has no use here: a start or end style becomes a logical CSS property.
const resolve = (style: StyleProp<FlatStyle>): ResolvedStyle => ['', createReactDOMStyle(style)]

/**
 * Compat export. The `StyleSheet` of this package in the shape of react-native-web's: a function
 * that resolves a style, with the same function as `resolve` (react-native-web 0.22). Reanimated
 * 4.8 imports `StyleSheet` from `react-native-web` and calls it for each style that it writes.
 */
export const StyleSheet: typeof runtimeStyleSheet & {
  (style: StyleProp<FlatStyle>): ResolvedStyle
  readonly resolve: typeof resolve
} = Object.freeze(
  Object.assign((style: StyleProp<FlatStyle>) => resolve(style), runtimeStyleSheet, { resolve }),
)
