import { afterEach, describe, expect, test, vi } from 'vitest'

import { StyleSheet } from '../apis/StyleSheet'
import { resetWarnings } from '../utils/warn'
import { flattenStyle } from './compile'
import { splitByWidth } from './minWidth'
import { resolveStyle } from './resolveStyle'
import type { FlatStyle } from './types'

afterEach(() => {
  resetWarnings()
  vi.restoreAllMocks()
})

const split = (style: FlatStyle) => splitByWidth(style, resolveStyle)

describe('flattenStyle with unstable_minWidth', () => {
  test('returns a single style as it is', () => {
    const style = { gap: 16, unstable_minWidth: { 600: { gap: 24 } } }
    expect(flattenStyle(style)).toBe(style)
  })

  test('merges the width values for each width and each property, and the later entry wins', () => {
    expect(
      flattenStyle([
        { unstable_minWidth: { 600: { gap: 24, paddingTop: 8 }, 840: { gap: 32 } } },
        { unstable_minWidth: { 600: { gap: 28 }, 1200: { gap: 40 } } },
      ]),
    ).toEqual({
      unstable_minWidth: { 600: { gap: 28, paddingTop: 8 }, 840: { gap: 32 }, 1200: { gap: 40 } },
    })
  })

  test('a later plain value removes the earlier width values of its property', () => {
    expect(
      flattenStyle([
        { gap: 16, unstable_minWidth: { 600: { gap: 24, paddingTop: 8 }, 840: { gap: 32 } } },
        { gap: 8 },
      ]),
    ).toEqual({ gap: 8, unstable_minWidth: { 600: { paddingTop: 8 } } })
  })

  test('a later plain value keeps the width values of its own entry', () => {
    expect(
      flattenStyle([
        { unstable_minWidth: { 600: { gap: 24 } } },
        { gap: 8, unstable_minWidth: { 600: { gap: 12 } } },
      ]),
    ).toEqual({ gap: 8, unstable_minWidth: { 600: { gap: 12 } } })
  })

  test('removes the key when no width value is left', () => {
    const flat = flattenStyle([{ unstable_minWidth: { 600: { gap: 24 } } }, { gap: 8 }])
    expect(flat).toEqual({ gap: 8 })
    expect(flat && 'unstable_minWidth' in flat).toBe(false)
  })

  test('adds width values to an earlier entry that has none', () => {
    expect(flattenStyle([{ gap: 16 }, { unstable_minWidth: { 600: { gap: 24 } } }])).toEqual({
      gap: 16,
      unstable_minWidth: { 600: { gap: 24 } },
    })
  })

  test('does not change the entries, also when they are frozen', () => {
    const styles = StyleSheet.create({
      a: { gap: 16, unstable_minWidth: { 600: { gap: 24 } } },
      b: { unstable_minWidth: { 600: { paddingTop: 8 } } },
    })
    expect(flattenStyle([styles.a, styles.b, { gap: 4 }])).toEqual({
      gap: 4,
      unstable_minWidth: { 600: { paddingTop: 8 } },
    })
    expect(styles.a).toEqual({ gap: 16, unstable_minWidth: { 600: { gap: 24 } } })
    expect(styles.b).toEqual({ unstable_minWidth: { 600: { paddingTop: 8 } } })
  })

  test('merges through a nested array', () => {
    expect(
      flattenStyle([
        [{ unstable_minWidth: { 600: { gap: 24 } } }, { unstable_minWidth: { 600: { gap: 28 } } }],
        [{ unstable_minWidth: { 840: { gap: 32 } } }],
      ]),
    ).toEqual({ unstable_minWidth: { 600: { gap: 28 }, 840: { gap: 32 } } })
  })
})

describe('resolveStyle', () => {
  test('makes no declaration for the key', () => {
    expect(resolveStyle({ gap: 16, unstable_minWidth: { 600: { gap: 24 } } })).toEqual({
      gap: '16px',
    })
  })
})

describe('splitByWidth', () => {
  test('a style with no width values is all base', () => {
    expect(split({ gap: 16, opacity: 0.5 })).toEqual({
      base: { gap: '16px', opacity: '0.5' },
      ranges: [],
    })
  })

  test('a value that changes gets ranges that do not overlap, and the base value gets one too', () => {
    expect(
      split({ gap: 16, opacity: 0.5, unstable_minWidth: { 600: { gap: 24 }, 840: { gap: 32 } } }),
    ).toEqual({
      base: { opacity: '0.5' },
      ranges: [
        { from: undefined, below: 600, declarations: { gap: '16px' } },
        { from: 600, below: 840, declarations: { gap: '24px' } },
        { from: 840, below: undefined, declarations: { gap: '32px' } },
      ],
    })
  })

  test('a value stays up to the next width that sets its property', () => {
    expect(
      split({
        unstable_minWidth: { 600: { gap: 24 }, 840: { paddingTop: 8 }, 1200: { gap: 32 } },
      }),
    ).toEqual({
      base: {},
      ranges: [
        { from: 600, below: 1200, declarations: { gap: '24px' } },
        { from: 840, below: undefined, declarations: { paddingTop: '8px' } },
        { from: 1200, below: undefined, declarations: { gap: '32px' } },
      ],
    })
  })

  test('the order of the widths in the source does not change the result', () => {
    const ascending = split({ gap: 16, unstable_minWidth: { 600: { gap: 24 }, 840: { gap: 32 } } })
    const descending = split({
      gap: 16,
      unstable_minWidth: { '840': { gap: 32 }, '600': { gap: 24 } },
    })
    expect(descending).toEqual(ascending)
  })

  test('a width value equal to the value below it makes one range', () => {
    expect(split({ gap: 16, unstable_minWidth: { 600: { gap: 16 }, 840: { gap: 32 } } })).toEqual({
      base: {},
      ranges: [
        { from: undefined, below: 840, declarations: { gap: '16px' } },
        { from: 840, below: undefined, declarations: { gap: '32px' } },
      ],
    })
  })

  test('a width value equal to the base value at each width stays in the base', () => {
    expect(split({ gap: 16, unstable_minWidth: { 600: { gap: 16 } } })).toEqual({
      base: { gap: '16px' },
      ranges: [],
    })
  })

  test('the declarations of one range are together', () => {
    expect(split({ unstable_minWidth: { 600: { gap: 24, paddingTop: 8 } } })).toEqual({
      base: {},
      ranges: [{ from: 600, below: undefined, declarations: { gap: '24px', paddingTop: '8px' } }],
    })
  })

  test('style keys that make one declaration together resolve on the full style of a width', () => {
    const { base, ranges } = split({
      shadowColor: '#000',
      shadowOpacity: 1,
      shadowRadius: 2,
      unstable_minWidth: { 600: { shadowRadius: 8 } },
    })
    expect(base).toEqual({})
    expect(ranges.map(({ from, below }) => [from, below])).toEqual([
      [undefined, 600],
      [600, undefined],
    ])
    expect(ranges[0]?.declarations['boxShadow']).toContain('2px')
    expect(ranges[1]?.declarations['boxShadow']).toContain('8px')
  })

  test('a longhand of a width and a shorthand of the base are both declarations', () => {
    expect(split({ padding: 8, unstable_minWidth: { 600: { paddingTop: 4 } } })).toEqual({
      base: { padding: '8px' },
      ranges: [{ from: 600, below: undefined, declarations: { paddingTop: '4px' } }],
    })
  })

  test('an undefined width value removes the declaration from that width up', () => {
    expect(split({ gap: 16, unstable_minWidth: { 600: { gap: undefined } } })).toEqual({
      base: {},
      ranges: [{ from: undefined, below: 600, declarations: { gap: '16px' } }],
    })
  })

  test('a block has no width values of its own', () => {
    expect(
      split({
        gap: 16,
        unstable_minWidth: { 600: { gap: 24, unstable_minWidth: { 840: { gap: 32 } } } },
      }),
    ).toEqual({
      base: {},
      ranges: [
        { from: undefined, below: 600, declarations: { gap: '16px' } },
        { from: 600, below: undefined, declarations: { gap: '24px' } },
      ],
    })
  })

  test('warns once for a key that is not a width, and skips it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const style = {
      gap: 16,
      unstable_minWidth: { '(min-width: 600px)': { gap: 24 }, 0: { gap: 4 }, 840: { gap: 32 } },
    }
    const expected = {
      base: {},
      ranges: [
        { from: undefined, below: 840, declarations: { gap: '16px' } },
        { from: 840, below: undefined, declarations: { gap: '32px' } },
      ],
    }
    expect(split(style)).toEqual(expected)
    expect(split(style)).toEqual(expected)
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[0]?.[0]).toContain('unstable_minWidth')
  })

  test('a key with no valid width is the plain style', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(split({ gap: 16, unstable_minWidth: { wide: { gap: 24 } } })).toEqual({
      base: { gap: '16px' },
      ranges: [],
    })
  })
})
