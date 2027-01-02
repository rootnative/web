import {
  createElement,
  useContext,
  useImperativeHandle,
  useMemo,
  useRef,
  type ReactElement,
} from 'react'

import { usePanHost } from '../../events/panTouch'
import { attachResponder, useResponder } from '../../events/useResponder'
import { pointerCursorStyle, usePressability } from '../../events/press'
import { mergeHandlers } from '../../events/press/mergeHandlers'
import { warnIfLinkHasNoHref } from '../../events/press/navigationWarning'
import type { PressabilityConfig } from '../../events/press/types'
import { toDOMProps, withoutAccessibilityElement } from '../../render/domProps'
import { withHostMethods } from '../../render/hostMethods'
import { resolveTag } from '../../render/resolveTag'
import { withServerStyles } from '../../render/serverStyles'
import { useElementLayout } from '../../render/useElementLayout'
import { colorSuffix, toCSSColor } from '../../style/color'
import {
  compileResetRules,
  compileStyleProps,
  joinClassNames,
  pointerEventsStyle,
} from '../../style/compile'
import { fontScaleStyle, scaledDefault } from '../../style/fontScale'
import type { StyleRegistry } from '../../style/registry'
import { useStyleRegistry } from '../../style/StyleRegistryContext'
import { useTextLayout } from './textLayout'
import { TextAncestorContext, TextFontScaleContext } from './TextAncestorContext'
import type { TextProps } from './types'

export { TextAncestorContext } from './TextAncestorContext'
export type { TextInstance, TextLayoutEvent, TextLayoutLine, TextProps } from './types'

// The font size of a Text with none in its style, as on native.
const defaultFontSize = 14

// What a native Text looks like before any style is applied. In a row, Yoga gives a Text
// `flexShrink: 0` and a minimum size of 0, and measures it at most as wide as its parent. So a Text
// next to an icon keeps its width and the row overflows, as on native; `flexShrink: 1` lets it
// shrink, also below its longest word. One case differs: an explicit `width` wider than the parent
// stops at the parent here, where Yoga keeps it.
const resetStyle = Object.freeze({
  backgroundColor: 'transparent',
  border: '0 solid black',
  boxSizing: 'border-box',
  color: 'black',
  display: 'inline',
  flexShrink: 0,
  maxWidth: '100%',
  minHeight: 0,
  minWidth: 0,
  fontFamily: 'System',
  fontSize: scaledDefault(defaultFontSize),
  listStyle: 'none',
  margin: 0,
  padding: 0,
  position: 'relative',
  textAlign: 'start',
  textDecoration: 'none',
  whiteSpace: 'pre-wrap',
  wordWrap: 'break-word',
})

// A Text inside a Text inherits everything from its parent.
const nestedResetStyle = Object.freeze({
  color: 'inherit',
  font: 'inherit',
  textAlign: 'inherit',
  textDecoration: 'inherit',
  whiteSpace: 'inherit',
})

// The parent element, not the context, tells a nested Text from the others. So a Text that can't
// read the context, as in a server component, gets the same reset. As on native, a View between
// two Texts ends the nesting.
const resetRules = [
  ['.rn-text:where(:not(.rn-text)>*)', resetStyle],
  ['.rn-text:where(.rn-text>*)', nestedResetStyle],
] as const

// On native, Yoga measures a Text at most as wide as its parent, also with `flexShrink: 0`.
// `maxWidth` does the same here. The reset's `break-word` has no use on a line that doesn't wrap.
const singleLineStyle = Object.freeze({
  maxWidth: '100%',
  overflow: 'hidden',
  overflowWrap: 'normal',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
})

// The style objects of Text are frozen and reused, so `compileStyleProps` caches their classes.
const multiLineStyles = new Map<number, Readonly<Record<string, unknown>>>()
const multiLineStyle = (lines: number): Readonly<Record<string, unknown>> => {
  let style = multiLineStyles.get(lines)
  if (style === undefined) {
    style = Object.freeze({
      display: '-webkit-box',
      maxWidth: '100%',
      WebkitBoxOrient: 'vertical',
      WebkitLineClamp: lines,
      overflow: 'hidden',
    })
    multiLineStyles.set(lines, style)
  }
  return style
}

const clipStyle = Object.freeze({ textOverflow: 'clip' })
const notSelectableStyle = Object.freeze({ userSelect: 'none' })

const selectionClass = (registry: StyleRegistry, color: string): string | undefined => {
  const css = toCSSColor(color)
  if (css === undefined) return undefined
  const name = `rn-sel-${colorSuffix(css)}`
  return registry.staticClass(name, [`.${name}::selection{background-color:${css}}`])
}

const noProps = {}

const isTrue = (value: unknown): boolean | undefined =>
  value === undefined ? undefined : value === true || value === 'true'

export function Text(props: TextProps): ReactElement {
  const {
    allowFontScaling,
    children,
    disabled,
    ellipsizeMode,
    maxFontSizeMultiplier,
    numberOfLines,
    onBlur,
    onFocus,
    onLayout,
    onLongPress,
    onPress,
    onPressIn,
    onPressOut,
    onTextLayout,
    pointerEvents,
    pressRetentionOffset,
    ref,
    selectable,
    selectionColor,
    style,
    suppressHighlighting: _suppressHighlighting,
    ...textProps
  } = props
  // `accessible={false}` leaves no role, name, or description on the element, as on native.
  const rest = withoutAccessibilityElement(textProps)
  warnIfLinkHasNoHref(rest, onPress, children)

  const nested = useContext(TextAncestorContext)
  // As on native, a nested Text inherits both props, and its own value wins.
  const inheritedScale = useContext(TextFontScaleContext)
  const allowScale = allowFontScaling ?? inheritedScale.allow
  const maxScale = maxFontSizeMultiplier ?? inheritedScale.max
  const fontScale = useMemo(
    () =>
      allowScale === inheritedScale.allow && maxScale === inheritedScale.max
        ? inheritedScale
        : Object.freeze({ allow: allowScale, max: maxScale }),
    [allowScale, maxScale, inheritedScale],
  )
  // Match React Native's Text precedence: disabled > aria-disabled > accessibilityState.disabled.
  const resolvedDisabled =
    disabled ?? isTrue(rest['aria-disabled']) ?? rest.accessibilityState?.disabled
  // As in React Native, onPress or onLongPress makes a Text pressable. onPressIn and onPressOut
  // alone don't.
  const pressable = (onPress != null || onLongPress != null) && resolvedDisabled !== true
  // As in React Native, a pressable Text with no role is a link, unless `accessible={false}`.
  const roleProps =
    pressable &&
    rest.accessible !== false &&
    rest.role === undefined &&
    rest.accessibilityRole === undefined
      ? { ...rest, role: 'link' as const }
      : rest
  // The outermost Text is a <div>, as on react-native-web. Chrome on Android merges sibling
  // <span> elements into one accessibility node, with the frame of their container.
  const { tag, role } = resolveTag(roleProps, nested ? 'span' : 'div', children != null)

  const element = useRef<HTMLElement | null>(null)
  useImperativeHandle(ref, () => withHostMethods(element.current as HTMLElement), [])
  useElementLayout(element, onLayout, tag)
  // As on native, a nested Text has no lines of its own: the outermost Text lays them out.
  useTextLayout(element, nested ? undefined : onTextLayout, numberOfLines, tag)
  const registry = useStyleRegistry()
  // The press responder owns the pointer of a pressable Text, so its responder props do nothing.
  const responder = useResponder(pressable ? noProps : rest)
  usePanHost(element, responder?.onPointerDownCapture ?? rest.onPointerDownCapture)
  // As on react-native-web, a click with `onClick` doesn't call `onPress`. The link of a router sets
  // both on its Text, and calls the app's `onPress` from its `onClick`. A key that sends no click,
  // such as Enter on a <div>, still calls `onPress`.
  const hasClick = rest.onClick != null
  const config = useMemo<PressabilityConfig | null>(
    () =>
      pressable
        ? {
            pressRectOffset: pressRetentionOffset,
            onBlur,
            onFocus,
            onLongPress,
            onPress: hasClick
              ? (event) => {
                  if (event.type === 'keyup') onPress?.(event)
                }
              : onPress,
            onPressIn,
            onPressOut,
          }
        : null,
    [
      pressable,
      pressRetentionOffset,
      onBlur,
      onFocus,
      onLongPress,
      onPress,
      hasClick,
      onPressIn,
      onPressOut,
    ],
  )
  const handlers = usePressability(config)

  const lineStyle =
    numberOfLines === undefined || numberOfLines < 1
      ? undefined
      : numberOfLines === 1
        ? singleLineStyle
        : multiLineStyle(numberOfLines)
  const pointerStyle = pointerEvents === undefined ? undefined : pointerEventsStyle[pointerEvents]

  const compiled = compileStyleProps(
    [
      pressable && pointerCursorStyle,
      style,
      lineStyle,
      ellipsizeMode === 'clip' && clipStyle,
      selectable === false && notSelectableStyle,
      pointerStyle,
      // A nested Text inherits the font size of its parent, so only the outermost has a default.
      fontScaleStyle(allowScale, maxScale, nested ? undefined : defaultFontSize),
    ],
    registry,
  )
  let className = joinClassNames(
    compileResetRules('rn-text', resetRules, registry),
    compiled.className,
  )
  if (selectionColor !== undefined) {
    const extra = selectionClass(registry, selectionColor)
    if (extra !== undefined) className = `${className} ${extra}`
  }

  const domProps = toDOMProps(rest)
  if (responder !== null) attachResponder(domProps, responder)
  if (role !== undefined) domProps['role'] = role
  if (tag.length === 2 && tag[0] === 'h') delete domProps['aria-level']
  // A button submits its form by default. A React Native button never does.
  if (tag === 'button') domProps['type'] = 'button'
  if (resolvedDisabled === true) domProps['aria-disabled'] = true
  else if (resolvedDisabled === false && domProps['aria-disabled'] !== undefined) {
    domProps['aria-disabled'] = false
  }
  if (pressable && handlers !== null) {
    Object.assign(domProps, mergeHandlers(rest, handlers))
    // A link has to be reachable by keyboard. The press responder presses it on Enter and Space.
    // With `accessible={false}` it has no tab stop by default, as on native.
    if (
      domProps['tabIndex'] === undefined &&
      rest.accessible !== false &&
      tag !== 'a' &&
      tag !== 'button'
    ) {
      domProps['tabIndex'] = 0
    }
  } else {
    if (onFocus !== undefined) domProps['onFocus'] = onFocus
    if (onBlur !== undefined) domProps['onBlur'] = onBlur
  }
  domProps['className'] = className
  if (compiled.style !== undefined) domProps['style'] = compiled.style
  domProps['ref'] = element

  // An empty Text can be an <hr>, and React takes a provider with no content as a child of it.
  if (children == null) return withServerStyles(registry, createElement(tag, domProps))

  const scaled =
    fontScale === inheritedScale
      ? children
      : createElement(TextFontScaleContext.Provider, { value: fontScale }, children)
  const content = nested
    ? scaled
    : createElement(TextAncestorContext.Provider, { value: true }, scaled)
  return withServerStyles(registry, createElement(tag, domProps, content))
}
