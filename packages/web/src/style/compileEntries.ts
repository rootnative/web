import { getLeftAndRightSwap } from './direction'
import { type FontScale, fontScaleOf, scaledLength } from './fontScale'
import { MIN_WIDTH_KEY } from './minWidth'
import { MAX_VALUES_OF_PROPERTY, type StyleRegistry } from './registry'
import { resolveDeclaration, resolveEntry } from './resolveStyle'
import {
  isPrimitive,
  leafOf,
  movedValues,
  type MovingKey,
  storeTemplate,
  type StyleTemplate,
} from './styleCache'
import type { CompiledStyle, CSSDeclarations, FlatStyle, StyleProp } from './types'

export const NO_STYLE: CompiledStyle = Object.freeze({ className: '', style: undefined })

// A child selector can't be an atomic class. The child rule of `box-none` has no specificity, so
// a child with its own `pointerEvents` keeps it. The children of `box-only` are never a target.
export const boxPointerEventsClass = (
  value: unknown,
  registry: StyleRegistry,
): string | undefined => {
  if (value === 'box-none') {
    return registry.staticClass('rn-pe-box-none', [
      '.rn-pe-box-none{pointer-events:none}',
      ':where(.rn-pe-box-none)>*{pointer-events:auto}',
    ])
  }
  if (value === 'box-only') {
    return registry.staticClass('rn-pe-box-only', [
      '.rn-pe-box-only{pointer-events:auto}',
      '.rn-pe-box-only>*{pointer-events:none!important}',
    ])
  }
  return undefined
}

// The keys of a group write the same CSS property, or read each other: a start edge wins over a
// swapped left edge in any order, and the four shadow keys make one `box-shadow`. Only the
// flattened style gives their result, so a group in two entries takes the flattened path. Each
// other key writes only CSS properties of its own, so a later entry wins by its property.
// The names are built from their parts: the full list is almost two times larger in the bundle.
const named = (prefix: string, parts: readonly string[], suffix = ''): string[] =>
  parts.map((part) => `${prefix}${part}${suffix}`)

const INLINE_EDGES = ['Left', 'Right', 'Start', 'End', 'InlineStart', 'InlineEnd']

const GROUPS: ReadonlyArray<readonly string[]> = [
  ...['margin', 'padding'].flatMap((box) => [
    named(box, [...INLINE_EDGES, 'Horizontal']),
    named(box, ['Top', 'Bottom', 'Vertical']),
  ]),
  ['left', 'right', 'start', 'end', 'insetInlineStart', 'insetInlineEnd'],
  ...['Width', 'Color', 'Style'].map((part) => named('border', INLINE_EDGES, part)),
  [
    ...['Top', 'Bottom'].flatMap((side) =>
      named(`border${side}`, ['Left', 'Right', 'Start', 'End'], 'Radius'),
    ),
    ...named('border', ['StartStart', 'StartEnd', 'EndStart', 'EndEnd'], 'Radius'),
  ],
  [...named('shadow', ['Color', 'Offset', 'Opacity', 'Radius']), 'boxShadow'],
  named('textShadow', ['Color', 'Offset', 'Radius', '']),
  ['resizeMode', 'objectFit', 'objectPosition'],
  ['textAlignVertical', 'verticalAlign'],
  ['Image', 'Size', 'Position', 'Repeat'].flatMap((part) => [
    `background${part}`,
    `experimental_background${part}`,
  ]),
  ['writingDirection', 'direction'],
  ['pointerEvents'],
]

const groupOf = new Map<string, number>(
  GROUPS.flatMap((keys, index) => keys.map((key) => [key, 1 << index] as const)),
)
const POINTER_EVENTS_GROUP = groupOf.get('pointerEvents') as number

// One CSS declaration of an entry, with its class, or with no class for the `style` attribute.
// With no value, it takes out the declaration of an earlier entry.
type Declaration = {
  readonly property: string
  readonly value: string | undefined
  readonly className: string | undefined
}

type FrozenEntry = {
  readonly declarations: readonly Declaration[]
  readonly groups: number
  readonly minWidth: boolean
  readonly pointerEvents: unknown
}

type Caches = {
  // An entry with a numeric `fontSize` or `lineHeight` has one result for each font scale.
  readonly frozen: WeakMap<object, FrozenEntry | Map<FontScale | undefined, FrozenEntry>>
  readonly declarations: Map<string, Map<unknown, readonly Declaration[]>>
  readonly scaled: Map<FontScale, Map<string, Map<unknown, readonly Declaration[]>>>
  readonly baseFontSize: Map<FontScale, Declaration>
  // The values of each key that compiled together with another key of its group.
  readonly together: Map<string, Set<unknown>>
}

// One set of caches for each value of the left and right swap, because the CSS differs.
const cachesByRegistry: readonly [WeakMap<StyleRegistry, Caches>, WeakMap<StyleRegistry, Caches>] =
  [new WeakMap(), new WeakMap()]

const cachesOf = (registry: StyleRegistry): Caches => {
  const byRegistry = cachesByRegistry[getLeftAndRightSwap() ? 1 : 0]
  let caches = byRegistry.get(registry)
  if (caches === undefined) {
    caches = {
      frozen: new WeakMap(),
      declarations: new Map(),
      scaled: new Map(),
      baseFontSize: new Map(),
      together: new Map(),
    }
    byRegistry.set(registry, caches)
  }
  return caches
}

// `classFor` writes a declaration past the cap here. The declaration keeps its own value.
const pastCap: CSSDeclarations = {}

const declare = (property: string, value: string, registry: StyleRegistry): Declaration => ({
  property,
  value,
  className: registry.classFor(property, value, pastCap),
})

// Every key that writes a CSS property of another name is in a group, so a key with no group and
// no value takes out only the property of its own name.
const takeOut = (name: string): Declaration => ({
  property: name,
  value: undefined,
  className: undefined,
})

const declareAll = (css: CSSDeclarations, registry: StyleRegistry, out: Declaration[]): void => {
  for (const property in css) out.push(declare(property, css[property] as string, registry))
}

const compileFrozen = (
  entry: FlatStyle,
  fontScale: FontScale | undefined,
  registry: StyleRegistry,
): FrozenEntry => {
  const declarations: Declaration[] = []
  let groups = 0
  let minWidth = false
  for (const name in entry) {
    if (!Object.prototype.hasOwnProperty.call(entry, name)) continue
    if (name === MIN_WIDTH_KEY) minWidth = true
    const group = groupOf.get(name)
    if (group !== undefined) groups |= group
    else if (entry[name] === undefined || entry[name] === null) declarations.push(takeOut(name))
  }
  if (!minWidth) declareAll(resolveEntry(entry, fontScale), registry, declarations)
  return { declarations, groups, minWidth, pointerEvents: entry['pointerEvents'] }
}

const frozenEntry = (
  entry: FlatStyle,
  fontScale: FontScale | undefined,
  caches: Caches,
  registry: StyleRegistry,
): FrozenEntry => {
  let cached = caches.frozen.get(entry)
  if (cached === undefined) {
    if (typeof entry['fontSize'] !== 'number' && typeof entry['lineHeight'] !== 'number') {
      cached = compileFrozen(entry, undefined, registry)
      caches.frozen.set(entry, cached)
      return cached
    }
    cached = new Map()
    caches.frozen.set(entry, cached)
  }
  if (!(cached instanceof Map)) return cached
  let compiled = cached.get(fontScale)
  if (compiled === undefined) {
    compiled = compileFrozen(entry, fontScale, registry)
    cached.set(fontScale, compiled)
  }
  return compiled
}

const NOTHING: readonly Declaration[] = []

const compileDeclaration = (
  name: string,
  value: unknown,
  fontScale: FontScale | undefined,
  registry: StyleRegistry,
): readonly Declaration[] => {
  if (value === undefined || value === null) return groupOf.has(name) ? NOTHING : [takeOut(name)]
  const css: CSSDeclarations = {}
  resolveDeclaration(name, value, fontScale, css)
  const declarations: Declaration[] = []
  declareAll(css, registry, declarations)
  return declarations
}

// The cached declarations of one key and value of an object that isn't frozen. The cache keeps
// up to `MAX_VALUES_OF_PROPERTY` values of each key. `undefined` for a value after that, and for
// a value that isn't a primitive: it compiles on each call, so a value that moves on each render
// adds nothing to the cache.
const cachedDeclaration = (
  name: string,
  value: unknown,
  fontScale: FontScale | undefined,
  caches: Caches,
  registry: StyleRegistry,
): readonly Declaration[] | undefined => {
  if (!isPrimitive(value)) return undefined
  let byName = caches.declarations
  if (fontScale !== undefined && (name === 'fontSize' || name === 'lineHeight')) {
    let scaled = caches.scaled.get(fontScale)
    if (scaled === undefined) {
      scaled = new Map()
      caches.scaled.set(fontScale, scaled)
    }
    byName = scaled
  }
  let byValue = byName.get(name)
  if (byValue === undefined) {
    byValue = new Map()
    byName.set(name, byValue)
  }
  let declarations = byValue.get(value)
  if (declarations === undefined) {
    if (byValue.size >= MAX_VALUES_OF_PROPERTY) return undefined
    declarations = compileDeclaration(name, value, fontScale, registry)
    byValue.set(value, declarations)
  }
  return declarations
}

// The limit of `cachedDeclaration`, for a key that compiles together with another key of its group.
const isKnownTogether = (name: string, value: unknown, caches: Caches): boolean => {
  if (!isPrimitive(value)) return false
  let values = caches.together.get(name)
  if (values === undefined) {
    values = new Set()
    caches.together.set(name, values)
  }
  if (values.has(value)) return true
  if (values.size >= MAX_VALUES_OF_PROPERTY) return false
  values.add(value)
  return true
}

// Once a value of a property got no rule because of the cap, each value of it in an object that
// isn't frozen goes into the `style` attribute, also a value that has a class. So an element whose
// value moves stays in the attribute, and its `class` doesn't change on each render. A frozen
// entry keeps its classes.
const plainDeclarations = (
  declarations: readonly Declaration[],
  registry: StyleRegistry,
): readonly Declaration[] => {
  let inline: Declaration[] | undefined
  for (let index = 0; index < declarations.length; index += 1) {
    const { property, value, className } = declarations[index] as Declaration
    if (className === undefined || !registry.isPastCap(property)) continue
    inline ??= declarations.slice()
    inline[index] = { property, value, className: undefined }
  }
  return inline ?? declarations
}

const merge = (merged: Map<string, Declaration>, declarations: readonly Declaration[]): void => {
  for (const declaration of declarations) {
    if (declaration.value === undefined) merged.delete(declaration.property)
    else merged.set(declaration.property, declaration)
  }
}

// True for a style with an object that isn't frozen. It makes no array, so a style of
// `StyleSheet.create` objects only goes to the flattened path at almost no cost.
const hasPlainEntry = (style: StyleProp<object>): boolean => {
  if (Array.isArray(style)) {
    for (const entry of style as ReadonlyArray<StyleProp<object>>) {
      if (hasPlainEntry(entry)) return true
    }
    return false
  }
  return typeof style === 'object' && style !== null && !Object.isFrozen(style)
}

// The entries of a style in order. False for an entry that isn't an object, which only the
// flattened path reads.
const collect = (style: StyleProp<object>, out: FlatStyle[]): boolean => {
  if (style === null || style === undefined || style === false || style === '') return true
  if (Array.isArray(style)) {
    for (const entry of style as ReadonlyArray<StyleProp<object>>) {
      if (!collect(entry, out)) return false
    }
    return true
  }
  if (typeof style !== 'object') return false
  out.push(style as FlatStyle)
  return true
}

type Moving = MovingKey & { readonly declarations: readonly Declaration[] }

const storeMoving = (
  entries: readonly FlatStyle[],
  moving: readonly Moving[],
  merged: ReadonlyMap<string, Declaration>,
  className: string,
  registry: StyleRegistry,
): void => {
  const moved = new Set<Declaration>()
  const properties = moving.map(({ declarations }) => {
    const own = declarations.filter((one) => merged.get(one.property) === one)
    for (const one of own) moved.add(one)
    return own.length === 0 ? undefined : own.map(({ property }) => property)
  })
  if (moved.size === 0) return
  let inline: CSSDeclarations | undefined
  for (const declaration of merged.values()) {
    if (declaration.className !== undefined || moved.has(declaration)) continue
    ;(inline ??= {})[declaration.property] = declaration.value as string
  }
  storeTemplate(entries, moving, { className, inline, moving: properties }, registry)
}

// The CSS of these keys depends on more than their own value, or the value picks the properties.
const NEVER_MOVING = new Set(['fontSize', 'lineHeight', 'pointerEvents', 'resizeMode'])

// True when each value of this key goes into the `style` attribute, so only the value differs
// between two renders.
const canMove = (name: string, declarations: readonly Declaration[]): boolean =>
  !NEVER_MOVING.has(name) &&
  declarations.length > 0 &&
  declarations.every(({ value, className }) => value !== undefined && className === undefined)

/**
 * The result of a template with the values in `movedValues`. `undefined` when one of them gives no
 * CSS, for example a color that doesn't parse: then the style has other declarations.
 */
export const fillTemplate = (template: StyleTemplate): CompiledStyle | undefined => {
  const style: CSSDeclarations = template.inline === undefined ? {} : { ...template.inline }
  for (let index = 0; index < template.moving.length; index += 1) {
    const properties = template.moving[index]
    if (properties === undefined) continue
    resolveDeclaration(
      movedValues[index * 2] as string,
      movedValues[index * 2 + 1],
      undefined,
      style,
    )
    for (const property of properties) if (style[property] === undefined) return undefined
  }
  return { className: template.className, style }
}

/**
 * The `className` and the `style` of a style with at least one object that isn't frozen, which
 * the cache of `compileStyleProps` doesn't have yet. Each entry compiles on its own: a frozen
 * entry once, and each declaration of another object from a cache of its key and value. Then a
 * later entry wins for each CSS property, as in `Object.assign`. The result goes into the cache
 * when each key and value came from the cache of its key, so a value that moves on each render
 * doesn't make the cache grow. When each other value goes into the `style` attribute, the cache
 * gets a template, and the next render only fills in those values. `undefined` when only the
 * flattened style gives the result: each entry is frozen, a key group is in two entries, or a width
 * range.
 */
export const compileEntries = (
  style: StyleProp<object>,
  registry: StyleRegistry,
): CompiledStyle | undefined => {
  if (!hasPlainEntry(style)) return undefined
  const entries: FlatStyle[] = []
  if (!collect(style, entries)) return undefined

  let fontScale: FontScale | undefined
  for (const entry of entries) fontScale = fontScaleOf(entry) ?? fontScale

  const caches = cachesOf(registry)
  const parts: Array<readonly Declaration[]> = []
  const moving: Moving[] = []
  let cached = true
  let canTemplate = true
  let seen = 0
  let pointerEvents: unknown

  for (const entry of entries) {
    if (Object.isFrozen(entry)) {
      const frozen = frozenEntry(entry, fontScale, caches, registry)
      if (frozen.minWidth || (seen & frozen.groups) !== 0) return undefined
      if ((frozen.groups & POINTER_EVENTS_GROUP) !== 0) pointerEvents = frozen.pointerEvents
      seen |= frozen.groups
      parts.push(frozen.declarations)
      continue
    }

    let groups = 0
    // The groups with two keys in this object: only the keys together give their result.
    let shared = 0
    for (const name in entry) {
      if (!Object.prototype.hasOwnProperty.call(entry, name)) continue
      if (name === MIN_WIDTH_KEY) return undefined
      const group = groupOf.get(name)
      if (group === undefined) continue
      if ((seen & group) !== 0) return undefined
      shared |= groups & group
      groups |= group
    }
    if ((groups & POINTER_EVENTS_GROUP) !== 0) pointerEvents = entry['pointerEvents']
    seen |= groups

    let together: Record<string, unknown> | undefined
    for (const name in entry) {
      if (!Object.prototype.hasOwnProperty.call(entry, name)) continue
      const value = entry[name]
      if (shared !== 0 && ((groupOf.get(name) ?? 0) & shared) !== 0) {
        ;(together ??= {})[name] = value
        if (!isKnownTogether(name, value, caches)) cached = canTemplate = false
        continue
      }
      const known = cachedDeclaration(name, value, fontScale, caches, registry)
      const declarations = plainDeclarations(
        known ?? compileDeclaration(name, value, fontScale, registry),
        registry,
      )
      parts.push(declarations)
      if (known !== undefined) continue
      cached = false
      if (canMove(name, declarations)) moving.push({ entry, name, declarations })
      else canTemplate = false
    }
    if (together !== undefined) {
      const declarations: Declaration[] = []
      declareAll(resolveEntry(together, fontScale), registry, declarations)
      parts.push(plainDeclarations(declarations, registry))
    }
  }

  const merged = new Map<string, Declaration>()
  for (const part of parts) merge(merged, part)

  if (fontScale?.base !== undefined && !merged.has('fontSize')) {
    let base = caches.baseFontSize.get(fontScale)
    if (base === undefined) {
      base = declare('fontSize', scaledLength(fontScale.base, fontScale), registry)
      caches.baseFontSize.set(fontScale, base)
    }
    merged.set('fontSize', base)
  }

  let className = ''
  let inline: CSSDeclarations | undefined
  for (const declaration of merged.values()) {
    if (declaration.className === undefined) {
      ;(inline ??= {})[declaration.property] = declaration.value as string
    } else {
      className = className === '' ? declaration.className : `${className} ${declaration.className}`
    }
  }
  const box = boxPointerEventsClass(pointerEvents, registry)
  if (box !== undefined) className = className === '' ? box : `${className} ${box}`

  const result: CompiledStyle =
    className === '' && inline === undefined
      ? NO_STYLE
      : Object.freeze({
          className,
          style: inline === undefined ? undefined : Object.freeze(inline),
        })
  if (cached) {
    const leaf = leafOf(style, registry)
    if (leaf !== undefined) leaf.compiled = result
  } else if (canTemplate) {
    storeMoving(entries, moving, merged, className, registry)
  }
  return result
}
