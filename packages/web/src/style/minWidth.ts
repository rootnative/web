import { warnOnce } from '../utils/warn'
import type { CSSDeclarations, FlatStyle } from './types'

/**
 * The style key that holds the values of a wider window. Each of its keys is a window width in
 * CSS pixels, and each value is a style that applies from that width up.
 */
export const MIN_WIDTH_KEY = 'unstable_minWidth'

type Blocks = Readonly<Record<string, FlatStyle>>

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const blocksOf = (style: FlatStyle): Blocks | undefined => {
  const blocks = style[MIN_WIDTH_KEY]
  return isObject(blocks) ? (blocks as Blocks) : undefined
}

export const hasMinWidth = (style: FlatStyle): boolean => style[MIN_WIDTH_KEY] !== undefined

/**
 * `Object.assign(result, entry)` for two entries of a style array, when one of them has width
 * values. The width values merge for each width and each property, and `entry` wins. A plain
 * value of `entry` removes the earlier width values of its property: a later style must win at
 * each width, as it does with no width values.
 */
export const assignWithMinWidth = (result: Record<string, unknown>, entry: FlatStyle): void => {
  const earlier = blocksOf(result)
  const later = blocksOf(entry)
  const merged: Record<string, Record<string, unknown>> = {}

  if (earlier !== undefined) {
    for (const width in earlier) {
      const block = earlier[width]
      if (!isObject(block)) continue
      const kept: Record<string, unknown> = {}
      for (const name in block) {
        if (!Object.prototype.hasOwnProperty.call(entry, name)) kept[name] = block[name]
      }
      merged[width] = kept
    }
  }
  if (later !== undefined) {
    for (const width in later) {
      const block = later[width]
      if (isObject(block)) merged[width] = Object.assign(merged[width] ?? {}, block)
    }
  }

  Object.assign(result, entry)
  for (const width in merged) {
    let empty = true
    for (const _ in merged[width]) {
      empty = false
      break
    }
    if (empty) delete merged[width]
  }
  let any = false
  for (const _ in merged) {
    any = true
    break
  }
  if (any) result[MIN_WIDTH_KEY] = merged
  else delete result[MIN_WIDTH_KEY]
}

/**
 * The declarations of a part of the window widths: from `from` up, and below `below`.
 * `undefined` is no limit on that side.
 */
export type WidthRange = {
  readonly from: number | undefined
  readonly below: number | undefined
  readonly declarations: CSSDeclarations
}

export type SplitStyle = {
  /** The declarations that have the same value at each width. */
  readonly base: CSSDeclarations
  /** The other declarations. The ranges of one CSS property never overlap. */
  readonly ranges: ReadonlyArray<WidthRange>
}

// The valid widths of the blocks, smallest first.
const widthsOf = (blocks: Blocks): number[] => {
  const widths: number[] = []
  for (const key in blocks) {
    const width = Number(key)
    if (Number.isFinite(width) && width > 0 && isObject(blocks[key])) {
      widths.push(width)
    } else {
      warnOnce(
        `min-width:${key}`,
        `A key of \`${MIN_WIDTH_KEY}\` is a window width above 0 with a style as its value. "${key}" has no effect.`,
      )
    }
  }
  widths.sort((a, b) => a - b)
  return widths
}

/**
 * Splits a flat style into the declarations for each width.
 *
 * The style at a window width is the style array of the base and of the block of each width
 * up to it, smallest first. So `resolve` runs on that full style for each interval between
 * two widths, and each CSS property is then compared across the intervals. Style keys that
 * make one declaration together, such as the shadow keys, thus follow the same rule.
 *
 * A property with one value at each width is in `base`. Each other value is in the range of
 * the intervals that have it.
 */
export const splitByWidth = (
  flat: FlatStyle,
  resolve: (style: FlatStyle) => CSSDeclarations,
): SplitStyle => {
  const blocks = blocksOf(flat)
  if (blocks === undefined) return { base: resolve(flat), ranges: [] }

  const widths = widthsOf(blocks)
  const style: Record<string, unknown> = { ...flat }
  delete style[MIN_WIDTH_KEY]
  if (widths.length === 0) return { base: resolve(style), ranges: [] }

  // Interval `i` starts at `bounds[i]` and ends below `bounds[i + 1]`.
  const bounds: ReadonlyArray<number | undefined> = [undefined, ...widths, undefined]
  const resolved: CSSDeclarations[] = [resolve(style)]
  for (const width of widths) {
    Object.assign(style, blocks[String(width)])
    // A block has no width values of its own.
    delete style[MIN_WIDTH_KEY]
    resolved.push(resolve({ ...style }))
  }

  const properties = new Set<string>()
  for (const declarations of resolved) {
    for (const name in declarations) properties.add(name)
  }

  const base: CSSDeclarations = {}
  const byRange = new Map<
    string,
    { from: number | undefined; below: number | undefined; declarations: CSSDeclarations }
  >()
  for (const name of properties) {
    const first = resolved[0]?.[name]
    if (first !== undefined && resolved.every((declarations) => declarations[name] === first)) {
      base[name] = first
      continue
    }
    let start = 0
    while (start < resolved.length) {
      const value = resolved[start]?.[name]
      let end = start + 1
      while (end < resolved.length && resolved[end]?.[name] === value) end += 1
      if (value !== undefined) {
        const from = bounds[start]
        const below = bounds[end]
        const key = `${from ?? ''}-${below ?? ''}`
        let range = byRange.get(key)
        if (range === undefined) {
          range = { from, below, declarations: {} }
          byRange.set(key, range)
        }
        range.declarations[name] = value
      }
      start = end
    }
  }

  const ranges = [...byRange.values()]
  ranges.sort(
    (a, b) => (a.from ?? 0) - (b.from ?? 0) || (a.below ?? Infinity) - (b.below ?? Infinity),
  )
  return { base, ranges }
}
