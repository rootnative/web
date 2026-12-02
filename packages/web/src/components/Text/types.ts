import type { ReactNode, Ref } from 'react'

import type { TextStyle } from '../../apis/StyleSheet/types'
import type { RectOrSize } from '../../events/press/types'
import type { GestureResponderEvent } from '../../events/types'
import type { StyleProp } from '../../style/types'
import type {
  AccessibilityProps,
  DOMEventHandlers,
  HostInstance,
  LayoutChangeEvent,
  ResponderProps,
} from '../View/types'

export type TextInstance = HostInstance

// One line of a Text, as `onTextLayout` gives it. The coordinates are relative to the content box
// of the Text. `ascender` and `descender` are the distances from the baseline to the top and the
// bottom of the line.
export type TextLayoutLine = Readonly<{
  x: number
  y: number
  width: number
  height: number
  ascender: number
  capHeight: number
  descender: number
  text: string
  xHeight: number
}>

export type TextLayoutEvent = { nativeEvent: Readonly<{ lines: TextLayoutLine[] }> }

// An interface, as in React Native, so a library can add props with a module augmentation.
// The responder props that React Native's Text has.
type TextResponderProps = Pick<
  ResponderProps,
  | 'onStartShouldSetResponder'
  | 'onMoveShouldSetResponder'
  | 'onResponderGrant'
  | 'onResponderMove'
  | 'onResponderRelease'
  | 'onResponderTerminate'
  | 'onResponderTerminationRequest'
>

export interface TextProps
  extends AccessibilityProps, TextResponderProps, DOMEventHandlers<HTMLElement> {
  children?: ReactNode
  style?: StyleProp<TextStyle> | undefined
  ref?: Ref<TextInstance> | undefined
  id?: string | undefined
  nativeID?: string | undefined
  testID?: string | undefined
  tabIndex?: 0 | -1 | undefined
  disabled?: boolean | undefined
  numberOfLines?: number | undefined
  // With the `--rn-font-unit` custom property, the text follows the user's font-size setting.
  // `false` keeps the size. A nested Text inherits both.
  allowFontScaling?: boolean | undefined
  // The largest scale of the text, 1 or more. A smaller value has no cap, as on native.
  maxFontSizeMultiplier?: number | null | undefined
  ellipsizeMode?: 'clip' | 'head' | 'middle' | 'tail' | undefined
  selectable?: boolean | undefined
  selectionColor?: string | undefined
  pointerEvents?: 'auto' | 'none' | 'box-none' | 'box-only' | undefined
  onPress?: ((event: GestureResponderEvent) => void) | undefined
  onPressIn?: ((event: GestureResponderEvent) => void) | undefined
  onPressOut?: ((event: GestureResponderEvent) => void) | undefined
  onLongPress?: ((event: GestureResponderEvent) => void) | undefined
  pressRetentionOffset?: RectOrSize | undefined
  // The web ignores it, as Android does. Only iOS highlights a pressed Text.
  suppressHighlighting?: boolean | undefined
  onLayout?: ((event: LayoutChangeEvent) => void) | undefined
  onTextLayout?: ((event: TextLayoutEvent) => void) | undefined
  // Web only. The level of a `heading` role, 1 to 6.
  'aria-level'?: number | undefined
  // Web only. Renders an anchor.
  href?: string | undefined
  target?: '_blank' | '_self' | '_parent' | '_top' | undefined
  rel?: string | undefined
  download?: string | boolean | undefined
  lang?: string | undefined
  inert?: boolean | undefined
  suppressHydrationWarning?: boolean | undefined
}
