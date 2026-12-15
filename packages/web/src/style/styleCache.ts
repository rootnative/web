import { getLeftAndRightSwap } from './direction'
import type { StyleRegistry } from './registry'
import type { CompiledStyle, FlatStyle, StyleProp } from './types'

// A path through the cache. A frozen object, as from StyleSheet.create, is one step by identity.
// Any other object is one step for each of its declarations, by name and value: a component
// that makes a new style object on each render still makes the same declarations. The classes
// of a node are the classes of the steps on its path, flattened in that order.
export type CacheNode = {
  classes: string | undefined
  compiled: CompiledStyle | undefined
  frozen: WeakMap<FlatStyle, CacheNode> | undefined
  values: Map<string, Map<unknown, CacheNode>> | undefined
}

const newNode = (): CacheNode => ({
  classes: undefined,
  compiled: undefined,
  frozen: undefined,
  values: undefined,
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

// A value that changes on each render, such as an animated width, makes a new node each time.
// Past this number of such nodes, the cache starts again.
export const MAX_VALUE_NODES = 10_000
let valueNodes = 0

// The node at the end of the path of `style`, from `node`. Undefined for a style with no path:
// a value that isn't a primitive, such as a transform, or an entry that isn't an object. With
// `make` false, also undefined for a step that the cache doesn't have.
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
    let next = node.frozen?.get(style as FlatStyle)
    if (next === undefined) {
      if (!make) return undefined
      const frozen = (node.frozen ??= new WeakMap())
      next = newNode()
      frozen.set(style as FlatStyle, next)
    }
    return next
  }

  let current = node
  for (const name in style) {
    if (!Object.prototype.hasOwnProperty.call(style, name)) continue
    const value = (style as FlatStyle)[name]
    const type = typeof value
    if ((type === 'object' && value !== null) || type === 'function') return undefined
    let byValue = current.values?.get(name)
    let next = byValue?.get(value)
    if (next === undefined) {
      if (!make) return undefined
      const values = (current.values ??= new Map())
      if (byValue === undefined) {
        byValue = new Map()
        values.set(name, byValue)
      }
      next = newNode()
      byValue.set(value, next)
      valueNodes += 1
    }
    current = next
  }
  return current
}

export const leafOf = (
  style: StyleProp<object>,
  registry: StyleRegistry,
): CacheNode | undefined => {
  if (valueNodes > MAX_VALUE_NODES) {
    caches = [new WeakMap(), new WeakMap()]
    valueNodes = 0
  }
  return walk(style, rootOf(registry, true) as CacheNode, true)
}

// As `leafOf`, but it makes no node: undefined for a style that the cache doesn't have yet.
export const foundLeaf = (
  style: StyleProp<object>,
  registry: StyleRegistry,
): CacheNode | undefined => {
  const root = rootOf(registry, false)
  return root === undefined ? undefined : walk(style, root, false)
}
