import type { AccessibilityProps } from '../components/View/types'
import { warnOnce } from '../utils/warn'

export type DOMProps = Record<string, unknown>

type Input = AccessibilityProps & Record<string, unknown>

const liveRegionToAriaLive: Record<string, string> = {
  none: 'off',
  polite: 'polite',
  assertive: 'assertive',
}

// React Native handlers that are not DOM events. A component maps them itself.
const nativeHandler =
  /^on(Press|Layout|TextLayout|Accessibility|Magic|Responder|Refresh|.*ShouldSet)/

export const isNativeHandler = (name: string): boolean => nativeHandler.test(name)

const passThrough = new Set([
  'lang',
  'dir',
  'target',
  'rel',
  'download',
  'inert',
  'suppressHydrationWarning',
])

// The events that React DOM 19 registers. Each has a handler prop and its `Capture` form. A
// library can spread its own callback, such as `onValueChange`, onto a View: React Native and
// react-native-web drop it, and React DOM logs an error for an `on*` prop that it doesn't know.
const reactDOMEvents =
  'abort animationEnd animationIteration animationStart auxClick beforeInput beforeToggle blur ' +
  'cancel canPlay canPlayThrough change click close compositionEnd compositionStart ' +
  'compositionUpdate contextMenu copy cut doubleClick drag dragEnd dragEnter dragExit dragLeave ' +
  'dragOver dragStart drop durationChange emptied encrypted ended error focus fullscreenChange ' +
  'fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData ' +
  'loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp ' +
  'paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver ' +
  'pointerUp progress rateChange reset resize scroll scrollEnd seeked seeking select stalled ' +
  'submit suspend timeUpdate toggle touchCancel touchEnd touchMove touchStart transitionCancel ' +
  'transitionEnd transitionRun transitionStart volumeChange waiting wheel'

// `hrefAttrs` and `dataSet` are react-native-web's forms of the anchor attributes and of the
// `data-*` attributes. Libraries written for it send them, for example the `Link` of Expo Router.
// The types don't declare them, because a library can declare them with a module augmentation, and
// a second declaration with another type breaks that merge.
const hrefAttrsToDOM = (hrefAttrs: unknown, out: DOMProps): void => {
  if (typeof hrefAttrs !== 'object' || hrefAttrs === null) return
  const { download, rel, target } = hrefAttrs as Record<string, unknown>
  if (download != null) out['download'] ??= download
  if (rel != null) out['rel'] ??= rel
  // As in react-native-web: `blank` becomes `_blank`.
  if (typeof target === 'string') out['target'] ??= target.startsWith('_') ? target : `_${target}`
}

const toKebabCase = (key: string): string =>
  key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

const dataSetToDOM = (dataSet: unknown, out: DOMProps): void => {
  if (typeof dataSet !== 'object' || dataSet === null) return
  for (const [key, value] of Object.entries(dataSet)) {
    if (value != null) out[`data-${toKebabCase(key)}`] ??= value
  }
}

// react-native-web maps these flat names to ARIA attributes. React Native doesn't have them, so
// they're dropped here, with a development warning that names the `aria-*` prop to use.
const rnwAccessibilityToAria: ReadonlyMap<string, string> = new Map([
  ...(
    'ActiveDescendant Atomic AutoComplete Busy Checked Controls Current DescribedBy Details ' +
    'Disabled ErrorMessage Expanded FlowTo HasPopup Hidden Invalid KeyShortcuts Level Modal ' +
    'MultiSelectable Multiline Orientation Owns Placeholder PosInSet Pressed ReadOnly Required ' +
    'RoleDescription RowCount RowIndex RowSpan Selected SetSize Sort ValueMax ValueMin ValueNow ' +
    'ValueText'
  )
    .split(' ')
    .map((name): [string, string] => [`accessibility${name}`, `aria-${name.toLowerCase()}`]),
  ['accessibilityColumnCount', 'aria-colcount'],
  ['accessibilityColumnIndex', 'aria-colindex'],
  ['accessibilityColumnSpan', 'aria-colspan'],
])

// React Native has these props, and this package doesn't support them yet. The value is what an
// app can use on the web, for the warning. Remove a name when its prop works, and keep the table
// of the Status page in the docs the same.
//
// Two groups aren't here, because libraries send them and the app can't act on a warning:
// - `accessibilityActions` and `onAccessibilityAction`. The types accept them, and the web drops
//   them on purpose. Libraries handle the keys of the web on their own.
// - `hitSlop` of a component that isn't pressable. Gesture Handler sends it to a `View` for each
//   of its buttons, and handles it on its own.
const unsupportedProps: ReadonlyMap<string, string> = new Map([
  ['accessibilityLanguage', 'Set `lang` on the Text.'],
  ['adjustsFontSizeToFit', 'Set a smaller fontSize, or numberOfLines.'],
])

const warnDropped = (name: string, value: unknown): void => {
  const aria = rnwAccessibilityToAria.get(name)
  if (aria !== undefined) {
    warnOnce(
      `rnw-prop-${name}`,
      `${name} is a react-native-web prop. React Native doesn't have it, so it's dropped. Use ${aria}. See https://rootnative.org/web/from-react-native-web/#changes-you-make`,
    )
    return
  }
  const instead = unsupportedProps.get(name)
  // A value such as `false` asks for nothing, so nothing is lost.
  if (instead !== undefined && Boolean(value)) {
    warnOnce(
      `unsupported-prop-${name}`,
      `${name} doesn't work on the web yet, so it's dropped. ${instead} See https://rootnative.org/web/status/#props-that-dont-work-yet`,
    )
  }
}

export const domEventHandlers: ReadonlySet<string> = new Set([
  ...reactDOMEvents.split(' ').flatMap((event) => {
    const name = `on${event.charAt(0).toUpperCase()}${event.slice(1)}`
    return [name, `${name}Capture`]
  }),
  // These four have no capture phase.
  'onMouseEnter',
  'onMouseLeave',
  'onPointerEnter',
  'onPointerLeave',
])

// Maps React Native props to DOM attributes. Unknown props are dropped, so they never
// reach the element. `aria-*` and `data-*` props, and the event handlers of React DOM, pass
// through as they are.
export const toDOMProps = (props: Input): DOMProps => {
  const out: DOMProps = {}

  for (const name in props) {
    const value = props[name]
    if (value === undefined) continue
    if (
      name.startsWith('aria-') ||
      name.startsWith('data-') ||
      passThrough.has(name) ||
      domEventHandlers.has(name)
    ) {
      out[name] = value
    } else {
      warnDropped(name, value)
    }
  }

  const {
    accessibilityLabel,
    accessibilityLabelledBy,
    accessibilityHint,
    accessibilityState,
    accessibilityValue,
    accessibilityLiveRegion,
    accessibilityElementsHidden,
    accessibilityViewIsModal,
    importantForAccessibility,
    id,
    nativeID,
    testID,
    tabIndex,
    focusable,
    href,
    hrefAttrs,
    dataSet,
  } = props

  if (accessibilityLabel !== undefined) out['aria-label'] ??= accessibilityLabel
  if (accessibilityLabelledBy !== undefined) {
    out['aria-labelledby'] ??= Array.isArray(accessibilityLabelledBy)
      ? accessibilityLabelledBy.join(' ')
      : accessibilityLabelledBy
  }
  if (accessibilityHint !== undefined) out['aria-description'] ??= accessibilityHint
  if (accessibilityLiveRegion !== undefined) {
    out['aria-live'] ??= liveRegionToAriaLive[accessibilityLiveRegion]
  }
  if (accessibilityViewIsModal !== undefined) out['aria-modal'] ??= accessibilityViewIsModal
  if (accessibilityElementsHidden === true || importantForAccessibility === 'no-hide-descendants') {
    out['aria-hidden'] ??= true
  }

  if (accessibilityState !== undefined) {
    const { busy, checked, disabled, expanded, selected } = accessibilityState
    if (busy !== undefined) out['aria-busy'] ??= busy
    if (checked !== undefined) out['aria-checked'] ??= checked
    if (disabled !== undefined) out['aria-disabled'] ??= disabled
    if (expanded !== undefined) out['aria-expanded'] ??= expanded
    if (selected !== undefined) out['aria-selected'] ??= selected
  }

  if (accessibilityValue !== undefined) {
    const { max, min, now, text } = accessibilityValue
    if (max !== undefined) out['aria-valuemax'] ??= max
    if (min !== undefined) out['aria-valuemin'] ??= min
    if (now !== undefined) out['aria-valuenow'] ??= now
    if (text !== undefined) out['aria-valuetext'] ??= text
  }

  const domId = id ?? nativeID
  if (domId !== undefined) out['id'] = domId
  if (testID !== undefined) out['data-testid'] = testID
  if (href !== undefined) {
    out['href'] = href
    hrefAttrsToDOM(hrefAttrs, out)
  }
  if (dataSet !== undefined) dataSetToDOM(dataSet, out)

  if (tabIndex !== undefined) out['tabIndex'] = tabIndex
  else if (focusable === true) out['tabIndex'] = 0
  else if (focusable === false) out['tabIndex'] = -1

  return out
}

// The props that make an element one accessibility element: its role, its name, and its
// description.
const accessibilityElementProps = [
  'role',
  'accessibilityRole',
  'accessibilityLabel',
  'accessibilityLabelledBy',
  'accessibilityHint',
  'aria-label',
  'aria-labelledby',
  'aria-description',
] as const

// As on iOS and Android, `accessible={false}` makes the element no accessibility element: it has
// no role, no name, and no description, so a View or a Text renders a plain element. Its children
// stay as they are. Before 0.3.0 the web ignored the prop.
export const withoutAccessibilityElement = <P extends object>(props: P): P => {
  if ((props as { accessible?: unknown }).accessible !== false) return props
  const out = { ...props } as Record<string, unknown>
  for (const name of accessibilityElementProps) delete out[name]
  return out as P
}

// The default tab stop of a component that you can press. As on Android, where `accessible` sets
// the focusable state of the view, `accessible={false}` takes it away. An explicit `focusable`
// wins.
export const defaultFocusable = (
  focusable: boolean | null | undefined,
  accessible: boolean | null | undefined,
): boolean => focusable === true || (focusable !== false && accessible !== false)
