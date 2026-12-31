import { getLeftAndRightSwap } from './direction'
import type { StyleRegistry } from './registry'
import type { CompiledStyle, CSSDeclarations, FlatStyle, StyleProp } from './types'

// The result of a style with values that move: all but those values. `moving` has the CSS
// properties of each moving step on the path, in order, or `undefined` for a step that a later
// entry overrides.
export type StyleTemplate = {
  readonly className: string
  readonly inline: Readonly<CSSDeclarations> | undefined
  readonly moving: ReadonlyArray<readonly string[] | undefined>
}

// A path through the cache. A frozen object, as from StyleSheet.create, is one step by identity.
// Any other object is one step for each of its declarations, by name and value: a component
// that makes a new style object on each render still makes the same declarations. The classes
// of a node are the classes of the steps on its path, flattened in that order.
// A declaration whose value moves on each render is a step by name only, and the node at the end
// of such a path has a template.
export type CacheNode = {
  classes: string | undefined
  compiled: CompiledStyle | undefined
  template: StyleTemplate | undefined
  frozen: WeakMap<FlatStyle, CacheNode> | undefined
  values: Map<string, Map<unknown, CacheNode>> | undefined
  moving: Map<string, CacheNode> | undefined
}

const newNode = (): CacheNode => ({
  classes: undefined,
  compiled: undefined,
  template: undefined,
  frozen: undefined,
  values: undefined,
  moving: undefined,
})

// The cache of one registry, and the number of its properties past the cap when it started.
type Root = { readonly node: CacheNode; readonly capped: number }

// One cache for each value of the left and right swap, because the classes of a style differ.
let caches: readonly [WeakMap<StyleRegistry, Root>, WeakMap<StyleRegistry, Root>] = [
  new WeakMap(),
  new WeakMap(),
]

// When a property goes past the cap, a value of it in an object that isn't frozen goes into the
// `style` attribute, also a value that has a class. The results from before have the class, so
// the cache of the registry starts again.
const rootOf = (registry: StyleRegistry, make: boolean): CacheNode | undefined => {
  const cache = caches[getLeftAndRightSwap() ? 1 : 0]
  const root = cache.get(registry)
  if (root !== undefined && root.capped === registry.pastCapCount) return root.node
  if (!make) return undefined
  const node = newNode()
  cache.set(registry, { node, capped: registry.pastCapCount })
  return node
}

// Past this number of nodes for a value or a moving key, the cache starts again.
export const MAX_VALUE_NODES = 10_000
let valueNodes = 0

const frozenStep = (node: CacheNode, entry: FlatStyle): CacheNode => {
  const frozen = (node.frozen ??= new WeakMap())
  let next = frozen.get(entry)
  if (next === undefined) {
    next = newNode()
    frozen.set(entry, next)
  }
  return next
}

const valueStep = (node: CacheNode, name: string, value: unknown): CacheNode => {
  const values = (node.values ??= new Map())
  let byValue = values.get(name)
  if (byValue === undefined) {
    byValue = new Map()
    values.set(name, byValue)
  }
  let next = byValue.get(value)
  if (next === undefined) {
    next = newNode()
    byValue.set(value, next)
    valueNodes += 1
  }
  return next
}

const movingStep = (node: CacheNode, name: string): CacheNode => {
  const moving = (node.moving ??= new Map())
  let next = moving.get(name)
  if (next === undefined) {
    next = newNode()
    moving.set(name, next)
    valueNodes += 1
  }
  return next
}

// The name and the value of each moving step of the last `foundLeaf`, one after the other. One
// list for all calls, because each style of each render looks up here.
export const movedValues: unknown[] = []

// The node at the end of the path of `style`, from `node`. Undefined for a style with no path:
// a value that isn't a primitive, such as a transform, or an entry that isn't an object. With
// `make` false, a value that the cache doesn't have can take the moving step of its key, and the
// result is undefined for a style with a step that the cache doesn't have.
const walk = (style: StyleProp<object>, node: CacheNode, make: boolean): CacheNode | undefined => {
  if (style === null || style === undefined || style === false || style === '') return node
  if (Array.isArray(style)) {
    let current: CacheNode | undefined = node
    for (const entry of style as ReadonlyArray<StyleProp<object>>) {
      current = walk(entry, current, make)
      if (current === undefined) return undefined
    }
    return current
  }
  // `Object.isFrozen` is true for a number, and a WeakMap throws on it.
  if (typeof style !== 'object') return undefined

  if (Object.isFrozen(style)) {
    return make ? frozenStep(node, style as FlatStyle) : node.frozen?.get(style as FlatStyle)
  }

  let current = node
  for (const name in style) {
    if (!Object.prototype.hasOwnProperty.call(style, name)) continue
    const value = (style as FlatStyle)[name]
    if (make) {
      if (!isPrimitive(value)) return undefined
      current = valueStep(current, name, value)
      continue
    }
    // No node has the step of an object, so the lookup of one finds nothing.
    let next = current.values?.get(name)?.get(value)
    if (next === undefined) {
      next = current.moving?.get(name)
      if (next === undefined) return undefined
      movedValues.push(name, value)
    }
    current = next
  }
  return current
}

export const isPrimitive = (value: unknown): boolean =>
  value === null || (typeof value !== 'object' && typeof value !== 'function')

const startAgainPastLimit = (): void => {
  if (valueNodes <= MAX_VALUE_NODES) return
  caches = [new WeakMap(), new WeakMap()]
  valueNodes = 0
}

export const leafOf = (
  style: StyleProp<object>,
  registry: StyleRegistry,
): CacheNode | undefined => {
  startAgainPastLimit()
  return walk(style, rootOf(registry, true) as CacheNode, true)
}

/** A declaration of an entry that isn't frozen, whose value moves. */
export type MovingKey = { readonly entry: FlatStyle; readonly name: string }

// Stores the template of a style. `entries` are its objects, in order, and `keys` are the
// declarations that move, in the same order. Each other value is a primitive.
export const storeTemplate = (
  entries: readonly FlatStyle[],
  keys: readonly MovingKey[],
  template: StyleTemplate,
  registry: StyleRegistry,
): void => {
  startAgainPastLimit()
  let node = rootOf(registry, true) as CacheNode
  let index = 0
  for (const entry of entries) {
    if (Object.isFrozen(entry)) {
      node = frozenStep(node, entry)
      continue
    }
    for (const name in entry) {
      if (!Object.prototype.hasOwnProperty.call(entry, name)) continue
      const key = keys[index]
      if (key?.entry === entry && key.name === name) {
        node = movingStep(node, name)
        index += 1
      } else {
        node = valueStep(node, name, entry[name])
      }
    }
  }
  node.template = template
}

// As `leafOf`, but it makes no node: undefined for a style that the cache doesn't have yet. The
// values that move are in `movedValues`.
export const foundLeaf = (
  style: StyleProp<object>,
  registry: StyleRegistry,
): CacheNode | undefined => {
  movedValues.length = 0
  const root = rootOf(registry, false)
  return root === undefined ? undefined : walk(style, root, false)
}
