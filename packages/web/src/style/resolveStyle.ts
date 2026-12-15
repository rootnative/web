import {
  toCSSBackgroundImage,
  toCSSBackgroundPosition,
  toCSSBackgroundRepeat,
  toCSSBackgroundSize,
} from './background'
import { toCSSColor } from './color'
import { getLeftAndRightSwap, swappedProperties } from './direction'
import { type FontScale, fontScaleOf, scaledLength } from './fontScale'
import { MIN_WIDTH_KEY } from './minWidth'
import { legacyBoxShadow, toCSSBoxShadow, toCSSFilter, toCSSTextShadow } from './shadow'
import { toCSSTransform, toCSSTransformOrigin } from './transform'
import type { CSSDeclarations, FlatStyle } from './types'
import { toUnit, unitlessProperties } from './units'

const colorProperties = new Set([
  'backgroundColor',
  'borderBlockColor',
  'borderBlockEndColor',
  'borderBlockStartColor',
  'borderBottomColor',
  'borderColor',
  'borderEndColor',
  'borderLeftColor',
  'borderRightColor',
  'borderStartColor',
  'borderTopColor',
  'color',
  'outlineColor',
  'textDecorationColor',
])

// React Native names that differ from the CSS name with the same meaning.
const renamedProperties: Record<string, string> = {
  borderEndColor: 'borderInlineEndColor',
  borderEndWidth: 'borderInlineEndWidth',
  borderStartColor: 'borderInlineStartColor',
  borderStartWidth: 'borderInlineStartWidth',
  borderTopStartRadius: 'borderStartStartRadius',
  borderTopEndRadius: 'borderStartEndRadius',
  borderBottomStartRadius: 'borderEndStartRadius',
  borderBottomEndRadius: 'borderEndEndRadius',
  end: 'insetInlineEnd',
  marginEnd: 'marginInlineEnd',
  marginStart: 'marginInlineStart',
  paddingEnd: 'paddingInlineEnd',
  paddingStart: 'paddingInlineStart',
  start: 'insetInlineStart',
  writingDirection: 'direction',
}

// React Native shorthands that have no single CSS property.
const expandedProperties: Record<string, readonly string[]> = {
  marginHorizontal: ['marginLeft', 'marginRight'],
  marginVertical: ['marginTop', 'marginBottom'],
  paddingHorizontal: ['paddingLeft', 'paddingRight'],
  paddingVertical: ['paddingTop', 'paddingBottom'],
}

// Native-only properties, or properties that another step handles.
type ToCSS = (value: unknown) => string | undefined

// The `experimental_` names are the old names of the same keys. The new name wins.
const backgroundProperties = new Map<string, readonly [property: string, toCSS: ToCSS]>([
  ['backgroundImage', ['backgroundImage', toCSSBackgroundImage]],
  ['experimental_backgroundImage', ['backgroundImage', toCSSBackgroundImage]],
  ['backgroundSize', ['backgroundSize', toCSSBackgroundSize]],
  ['experimental_backgroundSize', ['backgroundSize', toCSSBackgroundSize]],
  ['backgroundPosition', ['backgroundPosition', toCSSBackgroundPosition]],
  ['experimental_backgroundPosition', ['backgroundPosition', toCSSBackgroundPosition]],
  ['backgroundRepeat', ['backgroundRepeat', toCSSBackgroundRepeat]],
  ['experimental_backgroundRepeat', ['backgroundRepeat', toCSSBackgroundRepeat]],
])

const legacyShadowKeys = new Set(['shadowColor', 'shadowOffset', 'shadowOpacity', 'shadowRadius'])
const textShadowKeys = new Set(['textShadowColor', 'textShadowOffset', 'textShadowRadius'])

const ignoredProperties = new Set([
  // The compiler splits a style by its width values before it resolves each part.
  MIN_WIDTH_KEY,
  'borderCurve',
  'elevation',
  'includeFontPadding',
  'overlayColor',
  ...legacyShadowKeys,
  ...textShadowKeys,
  'tintColor',
])

const fontWeightNames: Record<string, string> = {
  ultralight: '200',
  thin: '100',
  light: '300',
  regular: '400',
  medium: '500',
  semibold: '600',
  condensedBold: '700',
  condensed: '400',
  heavy: '800',
  black: '900',
}

const resizeModeToObjectFit: Record<string, string> = {
  contain: 'contain',
  cover: 'cover',
  stretch: 'fill',
  center: 'scale-down',
  repeat: 'none',
  none: 'none',
}

// The font React Native calls "System".
export const systemFontStack: string =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

const textAlignVerticalToVerticalAlign: Record<string, string> = {
  top: 'top',
  center: 'middle',
  bottom: 'bottom',
}

export const resolveStyle = (style: FlatStyle): CSSDeclarations =>
  resolveWith(style, fontScaleOf(style), true)

// One entry of a style array, with the font scale of the whole array. The default font size of
// the scale comes after all the entries, so it isn't here.
export const resolveEntry = (style: FlatStyle, fontScale: FontScale | undefined): CSSDeclarations =>
  resolveWith(style, fontScale, false)

// The same as `resolveEntry` of a style with only this declaration, with no new style object.
export const resolveDeclaration = (
  name: string,
  value: unknown,
  fontScale: FontScale | undefined,
  out: CSSDeclarations,
): void => {
  if (value === undefined || value === null) return
  // These keys write their CSS from the whole style.
  if (legacyShadowKeys.has(name) || textShadowKeys.has(name)) {
    Object.assign(out, resolveEntry({ [name]: value }, fontScale))
    return
  }
  if (ignoredProperties.has(name)) return
  if (
    fontScale !== undefined &&
    typeof value === 'number' &&
    (name === 'fontSize' || name === 'lineHeight')
  ) {
    out[name] = scaledLength(value, fontScale)
    return
  }
  if (!getLeftAndRightSwap() || !isPhysical(name)) {
    resolveProperty(name, value, out)
    return
  }
  const swapped: CSSDeclarations = {}
  resolveProperty(name, value, swapped)
  for (const property in swapped) {
    out[swappedProperties[property] ?? property] = swapped[property] as string
  }
}

const resolveWith = (
  style: FlatStyle,
  fontScale: FontScale | undefined,
  withBase: boolean,
): CSSDeclarations => {
  const out: CSSDeclarations = {}
  const swap = getLeftAndRightSwap()
  // A swapped left or right style and a start or end style can name the same CSS property.
  // The start or end style wins in any key order, as Yoga reads the start edge first.
  let swapped: CSSDeclarations | undefined

  for (const [name, value] of Object.entries(style)) {
    if (value === undefined || value === null || ignoredProperties.has(name)) continue
    if (
      fontScale !== undefined &&
      typeof value === 'number' &&
      (name === 'fontSize' || name === 'lineHeight')
    ) {
      out[name] = scaledLength(value, fontScale)
      continue
    }
    if (swap && isPhysical(name)) {
      swapped ??= {}
      resolveProperty(name, value, swapped)
    } else {
      resolveProperty(name, value, out)
    }
  }
  if (swapped !== undefined) {
    for (const name in swapped) {
      const target = swappedProperties[name] ?? name
      if (out[target] === undefined) out[target] = swapped[name] as string
    }
  }

  if (withBase && fontScale?.base !== undefined && out['fontSize'] === undefined) {
    out['fontSize'] = scaledLength(fontScale.base, fontScale)
  }
  if (out['boxShadow'] === undefined && hasLegacyShadow(style)) {
    const shadow = legacyBoxShadow(style)
    if (shadow !== undefined) out['boxShadow'] = shadow
  }
  if (style['textShadowColor'] !== undefined || style['textShadowOffset'] !== undefined) {
    const shadow = toCSSTextShadow(style)
    if (shadow !== undefined) out['textShadow'] = shadow
  }

  return out
}

const isPhysical = (name: string): boolean =>
  swappedProperties[name] !== undefined ||
  name === 'marginHorizontal' ||
  name === 'paddingHorizontal'

const resolveProperty = (name: string, value: unknown, out: CSSDeclarations): void => {
  switch (name) {
    case 'flex':
      if (typeof value === 'number') {
        out['flex'] = value > 0 ? `${value} 1 0%` : value === 0 ? '0 0 auto' : '0 1 auto'
      } else {
        out['flex'] = String(value)
      }
      return
    case 'transform': {
      const transform = toCSSTransform(value)
      if (transform !== undefined) out['transform'] = transform
      return
    }
    case 'transformOrigin': {
      const origin = toCSSTransformOrigin(value)
      if (origin !== undefined) out['transformOrigin'] = origin
      return
    }
    case 'boxShadow': {
      const shadow = toCSSBoxShadow(value)
      if (shadow !== undefined) out['boxShadow'] = shadow
      return
    }
    case 'filter': {
      const filter = toCSSFilter(value)
      if (filter !== undefined) out['filter'] = filter
      return
    }
    case 'fontWeight':
      out['fontWeight'] = fontWeightNames[String(value)] ?? String(value)
      return
    case 'fontFamily':
      out['fontFamily'] = value === 'System' ? systemFontStack : String(value)
      return
    case 'fontVariant':
      out['fontVariant'] = Array.isArray(value) ? value.join(' ') : String(value)
      return
    case 'fontVariationSettings': {
      if (typeof value !== 'object') {
        out['fontVariationSettings'] = String(value)
        return
      }
      const axes = Array.isArray(value)
        ? (value as ReadonlyArray<{ axis: string; value: number }>).map((v) => [v.axis, v.value])
        : Object.entries(value as Record<string, number>)
      out['fontVariationSettings'] =
        axes.length === 0 ? 'normal' : axes.map(([axis, v]) => `'${axis}' ${v}`).join(', ')
      return
    }
    case 'resizeMode': {
      const fit = resizeModeToObjectFit[String(value)]
      if (fit === undefined || out['objectFit'] !== undefined) return
      out['objectFit'] = fit
      if (value === 'none') out['objectPosition'] = 'left top'
      return
    }
    case 'objectFit':
      out['objectFit'] = String(value)
      return
    case 'textAlignVertical': {
      const align = textAlignVerticalToVerticalAlign[String(value)]
      if (align !== undefined && out['verticalAlign'] === undefined) out['verticalAlign'] = align
      return
    }
    case 'pointerEvents':
      // `box-none` and `box-only` need a child selector. `compileStyle` adds their class.
      if (value === 'auto' || value === 'none') out['pointerEvents'] = value
      return
  }

  const background = backgroundProperties.get(name)
  if (background !== undefined) {
    const [property, toCSS] = background
    const css = toCSS(value)
    if (css !== undefined && (out[property] === undefined || !name.startsWith('experimental_'))) {
      out[property] = css
    }
    return
  }

  if (colorProperties.has(name)) {
    const color = toCSSColor(value)
    if (color !== undefined) out[renamedProperties[name] ?? name] = color
    return
  }

  const targets = expandedProperties[name] ?? [renamedProperties[name] ?? name]
  const css = unitlessProperties.has(name) ? String(value) : toUnit(value, 'px')
  for (const target of targets) out[target] = css
}

const hasLegacyShadow = (style: FlatStyle): boolean =>
  style['shadowColor'] !== undefined ||
  style['shadowOffset'] !== undefined ||
  style['shadowOpacity'] !== undefined ||
  style['shadowRadius'] !== undefined
