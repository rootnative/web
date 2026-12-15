import { systemColors, toCSSColor } from '../../style/color'
import type { NativeColorValue } from '../StyleSheet/types'

export type PlatformColorOptions = { fallback?: string }

/**
 * A color of the system theme. On the web, the first name that is a CSS system color, such as
 * `canvastext` or `accentcolor`. With none, the `fallback` of an options object as the last
 * argument, or `undefined`. A native name, such as `systemBlue` or `?android:attr/textColor`,
 * isn't a CSS color. The type is React Native's, so code that type-checks on native does here.
 */
export const PlatformColor = (
  ...names: ReadonlyArray<string | PlatformColorOptions>
): NativeColorValue => {
  for (const name of names) {
    if (typeof name === 'string' && systemColors.has(name.toLowerCase())) {
      return name as unknown as NativeColorValue
    }
  }
  const last = names[names.length - 1]
  const fallback = typeof last === 'object' && last !== null ? last.fallback : undefined
  const color = toCSSColor(fallback) === undefined ? undefined : fallback
  return color as unknown as NativeColorValue
}
