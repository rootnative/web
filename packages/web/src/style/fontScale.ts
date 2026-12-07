// The user's font-size setting, as `allowFontScaling` and `maxFontSizeMultiplier` apply it on
// native. A `Text` or a `TextInput` adds a frozen marker style, and `resolveStyle` writes its
// numeric `fontSize` and `lineHeight` with the `--rn-font-unit` custom property:
// `calc(var(--rn-font-unit, 0.0625rem) * 16)`. With no value for the property, that is `1rem`, so
// the text follows the root font size. An app that sets `--rn-font-unit: 1px` gets `16px`.

export type FontScale = Readonly<{
  // `allowFontScaling`. `false` writes `px`.
  allow: boolean
  // `maxFontSizeMultiplier`. A value of 1 or more caps the scale, as on native.
  max: number | undefined
  // The default font size of the component, when the style has none and the default of the reset
  // sheet doesn't fit: without scaling, or with a cap. A nested `Text` inherits.
  base: number | undefined
}>

export const fontScaleKey: unique symbol = Symbol('rn-font-scale')

export type FontScaleStyle = Readonly<{ [fontScaleKey]: FontScale }>

const markers = new Map<string, FontScaleStyle>()

// One frozen object for each set of values, so the compile cache of the style stays small.
export const fontScaleStyle = (
  allow: boolean,
  max: number | null | undefined,
  base: number | undefined,
): FontScaleStyle => {
  const cap = allow && max != null && max >= 1 ? max : undefined
  // The reset sheet already has the scaled default size.
  const ownBase = allow && cap === undefined ? undefined : base
  const key = `${allow ? 1 : 0}|${cap ?? ''}|${ownBase ?? ''}`
  let marker = markers.get(key)
  if (marker === undefined) {
    marker = Object.freeze({ [fontScaleKey]: Object.freeze({ allow, max: cap, base: ownBase }) })
    markers.set(key, marker)
  }
  return marker
}

export const fontScaleOf = (style: object): FontScale | undefined =>
  (style as Partial<FontScaleStyle>)[fontScaleKey]

const fontUnit = 'var(--rn-font-unit, 0.0625rem)'

// The default font size of a component, for its reset sheet: scaled, with no cap.
export const scaledDefault = (value: number): string => `calc(${fontUnit} * ${value})`

// The CSS length of a font size or a line height.
export const scaledLength = (value: number, scale: FontScale): string => {
  if (value === 0) return '0'
  if (!scale.allow) return `${value}px`
  if (scale.max === undefined) return scaledDefault(value)
  // Rounded, so that 14 * 1.1 is `15.4px` and not `15.400000000000002px`.
  const cap = Math.round(value * scale.max * 1000) / 1000
  return `min(${fontUnit} * ${value}, ${cap}px)`
}
