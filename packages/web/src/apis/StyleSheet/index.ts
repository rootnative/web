import { flattenStyle } from '../../style/compile'
import type { StyleProp } from '../../style/types'
import type { NamedStyles } from './types'

export type { StyleProp } from '../../style/types'
export type {
  BoxShadowValue,
  ColorValue,
  CursorValue,
  DimensionValue,
  DropShadowValue,
  EdgeInsetsValue,
  FilterFunction,
  FontVariant,
  ImageStyle,
  NativeColorValue,
  OpaqueColorValue,
  PointValue,
  TextStyle,
  TransformsStyle,
  ViewStyle,
} from './types'

const absoluteFillObject = {
  position: 'absolute',
  left: 0,
  right: 0,
  top: 0,
  bottom: 0,
} as const

export type AbsoluteFillStyle = typeof absoluteFillObject

// The intersection checks each style key against its type, and `S` keeps the literal values,
// so `{ flexDirection: 'row' }` stays `'row'` and fits a `ViewStyle`.
const create = <S extends NamedStyles>(styles: S & NamedStyles): Readonly<S> => {
  for (const key in styles) Object.freeze(styles[key])
  return Object.freeze(styles)
}

const flatten = <T extends object>(style: StyleProp<T>): T | undefined => flattenStyle(style)

const compose = <T>(style1: StyleProp<T>, style2: StyleProp<T>): StyleProp<T> => {
  if (style1 && style2) return [style1, style2]
  return style1 || style2
}

export const StyleSheet: {
  readonly absoluteFill: AbsoluteFillStyle
  readonly absoluteFillObject: AbsoluteFillStyle
  readonly hairlineWidth: number
  readonly create: typeof create
  readonly flatten: typeof flatten
  readonly compose: typeof compose
  /**
   * `true` on this runtime: a style can have `unstable_minWidth`. React Native and other web
   * runtimes don't have this member. A library reads it to choose between the style key and a
   * window width that it reads in JavaScript.
   */
  readonly unstable_supportsMinWidth: true
} = Object.freeze({
  absoluteFill: Object.freeze(absoluteFillObject),
  absoluteFillObject,
  // Not `1 / PixelRatio.get()`: the server doesn't know the density, and Firefox and WebKit can
  // round a `height` below 1 px to 0. react-native-web has the same value.
  hairlineWidth: 1,
  create,
  flatten,
  compose,
  unstable_supportsMinWidth: true,
})
