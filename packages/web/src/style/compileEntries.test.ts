import { afterEach, describe, expect, test, vi } from 'vitest'

import { compileFlattened, compileStyleProps, MAX_VALUE_NODES } from './compile'
import { compileEntries } from './compileEntries'
import { setLeftAndRightSwap } from './direction'
import { fontScaleStyle } from './fontScale'
import { MAX_VALUES_OF_PROPERTY, StyleRegistry } from './registry'
import type { CompiledStyle, FlatStyle, StyleProp } from './types'

afterEach(() => setLeftAndRightSwap(true))

// The order of the classes in an attribute has no effect on the style.
const classSet = (classes: string): Set<string> => new Set(classes.split(' ').filter(Boolean))

const same = (compiled: CompiledStyle) => ({
  classes: classSet(compiled.className),
  style: compiled.style ?? {},
})

// The values of each key. The keys come from each group of `compileEntries`, and from no group.
const VALUES: Readonly<Record<string, readonly unknown[]>> = {
  marginLeft: [0, 4, undefined],
  marginRight: [2, 'auto'],
  marginStart: [6, null],
  marginEnd: [3],
  marginHorizontal: [5, 10],
  marginInlineStart: [7],
  marginTop: [1, 2],
  marginVertical: [9],
  marginBottom: [4],
  paddingLeft: [1],
  paddingStart: [2],
  paddingHorizontal: [3],
  paddingTop: [4],
  paddingVertical: [5],
  left: [0, 10],
  right: [5],
  start: [2],
  end: [3],
  borderLeftWidth: [1, 2],
  borderStartWidth: [3],
  borderRightColor: ['red', 'blue'],
  borderEndColor: ['green'],
  borderLeftStyle: ['dashed'],
  borderTopLeftRadius: [4],
  borderTopStartRadius: [6],
  borderBottomRightRadius: [8],
  shadowColor: ['black', 'red'],
  shadowOffset: [{ width: 1, height: 2 }],
  shadowOpacity: [0.5],
  shadowRadius: [3],
  boxShadow: ['0 1px 2px red'],
  textShadowColor: ['blue'],
  textShadowOffset: [{ width: 1, height: 1 }],
  textShadowRadius: [2],
  resizeMode: ['cover', 'none'],
  objectFit: ['contain'],
  objectPosition: ['center'],
  textAlignVertical: ['center'],
  verticalAlign: ['top'],
  backgroundImage: ['linear-gradient(red, blue)'],
  experimental_backgroundImage: ['linear-gradient(green, blue)'],
  writingDirection: ['rtl'],
  direction: ['ltr'],
  pointerEvents: ['box-none', 'box-only', 'none', 'auto'],
  color: ['red', 'blue', undefined],
  backgroundColor: ['#fff', 'rgba(0,0,0,0.5)', null],
  opacity: [0.5, 1],
  width: [10, '50%'],
  height: [20],
  flex: [1, 0, -1],
  margin: [2],
  padding: [3],
  borderWidth: [1],
  borderColor: ['red'],
  fontSize: [12, 16, undefined],
  lineHeight: [20],
  fontWeight: ['bold', '600'],
  transform: [[{ translateX: 4 }], [{ scale: 2 }]],
  borderRadius: [4],
  display: ['none', 'flex'],
  unstable_minWidth: [{ 600: { width: 80 } }],
}
const KEYS = Object.keys(VALUES)

// A fixed seed, so that a failure repeats (mulberry32).
const seeded = (seed: number): (() => number) => {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('compileEntries', () => {
  test('gives the classes and the inline style of the flattened path, for 2,000 styles', () => {
    const random = seeded(58)
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T
    const object = (): Record<string, unknown> => {
      const entry: Record<string, unknown> = {}
      const count = 1 + Math.floor(random() * 4)
      for (let i = 0; i < count; i += 1) {
        const key = pick(KEYS)
        entry[key] = pick(VALUES[key] as readonly unknown[])
      }
      return entry
    }
    // Frozen entries come back from this pool, as the styles of `StyleSheet.create` do.
    const pool = Array.from({ length: 40 }, () => Object.freeze(object()))
    const markers = [
      fontScaleStyle(true, undefined, 14),
      fontScaleStyle(false, undefined, 14),
      fontScaleStyle(true, 1.5, 16),
    ]
    const entry = (depth: number): StyleProp<FlatStyle> => {
      const roll = random()
      if (roll < 0.35) return pick(pool)
      if (roll < 0.75) return object()
      if (roll < 0.83) return pick(markers)
      if (roll < 0.9) return pick([false, null, undefined] as const)
      return depth > 1 ? object() : [entry(depth + 1), entry(depth + 1)]
    }

    const flattened = new StyleRegistry()
    const entries = new StyleRegistry()
    let compared = 0
    for (let index = 0; index < 2000; index += 1) {
      const style = Array.from({ length: 1 + Math.floor(random() * 4) }, () => entry(0))
      setLeftAndRightSwap(random() < 0.5)
      const expected = compileFlattened(style, flattened)
      const actual = compileEntries(style, entries)
      if (actual === undefined) continue
      compared += 1
      expect(same(actual), `style ${index}: ${JSON.stringify(style)}`).toEqual(same(expected))
    }
    expect(compared).toBeGreaterThan(800)
  })

  test('takes no part in a style with only frozen entries', () => {
    const registry = new StyleRegistry()
    expect(compileEntries(Object.freeze({ width: 1 }), registry)).toBeUndefined()
    expect(compileEntries([Object.freeze({ width: 1 }), null], registry)).toBeUndefined()
  })

  test('takes no part when a key group is in two entries, or with a width range', () => {
    const registry = new StyleRegistry()
    expect(
      compileEntries([Object.freeze({ marginStart: 4 }), { marginLeft: 8 }], registry),
    ).toBeUndefined()
    expect(compileEntries([{ shadowColor: 'red' }, { shadowRadius: 2 }], registry)).toBeUndefined()
    expect(compileEntries({ unstable_minWidth: { 600: { width: 2 } } }, registry)).toBeUndefined()
    // The group list builds these names from their parts.
    for (const [first, second] of [
      ['paddingInlineStart', 'paddingHorizontal'],
      ['borderInlineEndColor', 'borderRightColor'],
      ['borderTopStartRadius', 'borderTopLeftRadius'],
      ['borderEndEndRadius', 'borderBottomRightRadius'],
      ['textShadow', 'textShadowRadius'],
      ['experimental_backgroundSize', 'backgroundSize'],
    ] as const) {
      expect(
        compileEntries([Object.freeze({ [first]: 1 }), { [second]: 2 }], registry),
        `${first} and ${second}`,
      ).toBeUndefined()
    }
    // One group in one entry is fine, and so are two groups in two entries.
    expect(compileEntries([{ marginStart: 4, marginLeft: 8 }], registry)).toBeDefined()
    expect(
      compileEntries([Object.freeze({ marginTop: 4 }), { marginLeft: 8 }], registry),
    ).toBeDefined()
  })

  test('a later entry wins for each property, in both orders', () => {
    const frozen = Object.freeze({ color: 'red', width: 10 })
    const registry = new StyleRegistry()
    const check = new StyleRegistry()
    expect(classSet(compileStyleProps([frozen, { color: 'blue' }], registry).className)).toEqual(
      classSet(compileStyleProps(Object.freeze({ width: 10, color: 'blue' }), check).className),
    )
    expect(classSet(compileStyleProps([{ color: 'blue' }, frozen], registry).className)).toEqual(
      classSet(compileStyleProps(frozen, check).className),
    )
  })

  test('a later undefined takes the declaration out', () => {
    const registry = new StyleRegistry()
    expect(
      compileStyleProps(
        [Object.freeze({ color: 'red', height: 4 }), { color: undefined }],
        registry,
      ).className,
    ).toBe(compileStyleProps({ height: 4 }, registry).className)
  })

  test('keeps a shorthand of one entry and a longhand of another', () => {
    const registry = new StyleRegistry()
    const { className } = compileStyleProps(
      [Object.freeze({ margin: 4 }), { marginTop: 8 }],
      registry,
    )
    expect(className.split(' ')).toHaveLength(2)
    expect(registry.cssText().shorthand).toContain('margin:4px')
    expect(registry.cssText().longhand).toContain('margin-top:8px')
  })

  test('scales a font size with the marker of the array, and adds its default size', () => {
    const registry = new StyleRegistry()
    const capped = fontScaleStyle(true, 1.5, 16)
    expect(same(compileStyleProps([{ fontSize: 20 }, capped], registry))).toEqual(
      same(compileFlattened([{ fontSize: 20 }, capped], new StyleRegistry())),
    )
    expect(registry.cssText().longhand).toContain('font-size:min(')

    const fixed = fontScaleStyle(false, undefined, 14)
    compileStyleProps([{ color: 'red' }, fixed], registry)
    expect(registry.cssText().longhand).toContain('font-size:14px')
  })

  test('adds the class of `box-none` for a plain object', () => {
    expect(compileStyleProps({ pointerEvents: 'box-none' }, new StyleRegistry()).className).toBe(
      'rn-pe-box-none',
    )
  })

  test('compiles a frozen entry once', () => {
    const registry = new StyleRegistry()
    const frozen = Object.freeze({ width: 10, transform: [{ rotate: '45deg' }] })
    const classFor = vi.spyOn(registry, 'classFor')
    for (let height = 0; height < 5; height += 1) compileStyleProps([frozen, { height }], registry)
    const properties = classFor.mock.calls.map(([property]) => property)
    expect(properties.filter((property) => property === 'width')).toHaveLength(1)
    expect(properties.filter((property) => property === 'transform')).toHaveLength(1)
    expect(properties.filter((property) => property === 'height')).toHaveLength(5)
  })

  test('keeps the declarations of up to 64 values of a key', () => {
    const registry = new StyleRegistry()
    const steps = MAX_VALUES_OF_PROPERTY + 10
    for (let top = 0; top < steps; top += 1) compileStyleProps({ top }, registry)
    const classFor = vi.spyOn(registry, 'classFor')
    for (let top = 0; top < steps; top += 1) compileStyleProps({ top }, registry)
    expect(classFor).toHaveBeenCalledTimes(10)
  })

  test('past the cap, puts each value of an object that is not frozen inline', () => {
    const registry = new StyleRegistry(undefined, [], 3)
    const frozen = Object.freeze({ top: 1 })
    expect(compileStyleProps([frozen, { opacity: 0.5 }], registry).style).toBeUndefined()
    expect(compileStyleProps({ top: 1 }, registry).style).toBeUndefined()
    compileStyleProps({ top: 2 }, registry)
    // The third value fills the cap, and still gets its class.
    expect(compileStyleProps({ top: 3 }, registry).style).toBeUndefined()
    expect(registry.isPastCap('top')).toBe(false)
    // The first value with no rule puts the property past the cap.
    expect(compileStyleProps({ top: 4 }, registry).style).toEqual({ top: '4px' })
    expect(registry.isPastCap('top')).toBe(true)

    // A value with a class goes inline too, so a moving value never changes the `class`.
    for (const top of [1, 4, 2, 5, 3, 1]) {
      expect(compileStyleProps({ top }, registry)).toEqual({
        className: '',
        style: { top: `${top}px` },
      })
    }
    // A frozen entry keeps its class.
    const { className, style } = compileStyleProps([frozen, { opacity: 0.5 }], registry)
    expect(style).toBeUndefined()
    expect(className.split(' ')).toHaveLength(2)
  })

  test('compiles a value that is not a primitive on each call', () => {
    const registry = new StyleRegistry()
    const classFor = vi.spyOn(registry, 'classFor')
    compileStyleProps({ transform: [{ translateX: 4 }] }, registry)
    compileStyleProps({ transform: [{ translateX: 4 }] }, registry)
    expect(classFor).toHaveBeenCalledTimes(2)
    expect(registry.cssText().longhand).toContain('transform:translateX(4px)')
  })

  test('gives the same frozen result for the same declarations in a new object', () => {
    const registry = new StyleRegistry()
    const frozen = Object.freeze({ width: 10 })
    const first = compileStyleProps([frozen, { flex: 1, opacity: 0.5 }], registry)
    expect(compileStyleProps([frozen, { flex: 1, opacity: 0.5 }], registry)).toBe(first)
    expect(Object.isFrozen(first)).toBe(true)
    expect(compileStyleProps([frozen, { flex: 1, opacity: 1 }], registry)).not.toBe(first)
  })

  test('gives a new result on each call for a value that it does not cache', () => {
    const registry = new StyleRegistry()
    const moving = { transform: [{ translateX: 4 }] }
    const first = compileStyleProps(moving, registry)
    expect(compileStyleProps(moving, registry)).not.toBe(first)
    expect(compileStyleProps(moving, registry)).toEqual(first)
  })

  test('starts the cache again past its limit, and still gives the same classes', () => {
    const registry = new StyleRegistry()
    const first = compileStyleProps({ height: 4 }, registry)
    // Each set of cached values is a new path of the cache.
    let paths = 0
    for (let width = 0; width < 64 && paths <= MAX_VALUE_NODES; width += 1) {
      for (let height = 0; height < 64; height += 1) {
        for (let zIndex = 0; zIndex < 3; zIndex += 1) {
          compileStyleProps({ width, height, zIndex }, registry)
          paths += 1
        }
      }
    }
    const again = compileStyleProps({ height: 4 }, registry)
    expect(again).not.toBe(first)
    expect(again).toEqual(first)
  })
})
