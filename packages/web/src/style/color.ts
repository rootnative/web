import normalizeColor from '@react-native/normalize-colors'

// The CSS system colors, which the browser takes from the theme of the system. `PlatformColor`
// returns them. A browser that doesn't have one of the last seven ignores the declaration.
export const systemColors: ReadonlySet<string> = new Set([
  'activetext',
  'buttonface',
  'buttontext',
  'canvas',
  'canvastext',
  'field',
  'fieldtext',
  'graytext',
  'highlight',
  'highlighttext',
  'linktext',
  'visitedtext',
  'accentcolor',
  'accentcolortext',
  'buttonborder',
  'mark',
  'marktext',
  'selecteditem',
  'selecteditemtext',
])

// A color that only the browser can resolve: a system color, `currentcolor`, `inherit`, or a
// custom property. React Native's parser rejects them, so they pass as they are, as on
// react-native-web.
const isBrowserColor = (value: string): boolean => {
  const name = value.toLowerCase()
  return (
    systemColors.has(name) ||
    name === 'currentcolor' ||
    name === 'inherit' ||
    name.startsWith('var(')
  )
}

export const toCSSColor = (value: unknown): string | undefined => {
  const rgb = toRGBColor(value)
  if (rgb !== undefined) return rgb
  return typeof value === 'string' && isBrowserColor(value) ? value : undefined
}

// Only a color that React Native's parser reads, as `rgb()` or `rgba()`. For a place that can't
// resolve a CSS keyword, such as the `theme-color` meta tag.
export const toRGBColor = (value: unknown): string | undefined => {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  const packed = normalizeColor(value)
  if (packed === null || packed === undefined) return undefined

  const r = (packed >>> 24) & 0xff
  const g = (packed >>> 16) & 0xff
  const b = (packed >>> 8) & 0xff
  const a = (packed & 0xff) / 255

  return a === 1 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${round(a)})`
}

const round = (n: number): number => Math.round(n * 1000) / 1000

// A short stable class suffix for a color.
export const colorSuffix = (css: string): string => {
  let h = 5381
  for (let i = 0; i < css.length; i++) h = (h * 33) ^ css.charCodeAt(i)
  return (h >>> 0).toString(36)
}
