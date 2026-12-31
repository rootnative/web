import { boxPointerEventsClass, compileEntries, fillTemplate, NO_STYLE } from './compileEntries'
import { assignWithMinWidth, hasMinWidth, splitByWidth } from './minWidth'
import { getStyleRegistry, type StyleRegistry } from './registry'
import { resolveStyle } from './resolveStyle'
import { foundLeaf, leafOf } from './styleCache'
import type { CompiledStyle, CSSDeclarations, FlatStyle, StyleProp } from './types'

export const flattenStyle = <T extends object>(style: StyleProp<T>): T | undefined => {
  if (style === null || style === undefined || style === false || style === '') return undefined
  if (!Array.isArray(style)) return style as T

  let result: object | undefined
  for (const entry of style as ReadonlyArray<StyleProp<T>>) {
    const flat = flattenStyle(entry)
    if (flat === undefined) continue
    if (result === undefined) {
      result = { ...flat }
    } else if (hasMinWidth(result as FlatStyle) || hasMinWidth(flat as FlatStyle)) {
      assignWithMinWidth(result as Record<string, unknown>, flat as FlatStyle)
    } else {
      Object.assign(result, flat)
    }
  }
  return result as T | undefined
}

// The `pointerEvents` prop as a style. The prop wins over the same key of `style`.
export const pointerEventsStyle: Readonly<
  Record<'auto' | 'none' | 'box-none' | 'box-only', FlatStyle>
> = Object.freeze({
  auto: Object.freeze({ pointerEvents: 'auto' }),
  none: Object.freeze({ pointerEvents: 'none' }),
  'box-none': Object.freeze({ pointerEvents: 'box-none' }),
  'box-only': Object.freeze({ pointerEvents: 'box-only' }),
})

export { MAX_VALUE_NODES } from './styleCache'
export type { CompiledStyle } from './types'

// The classes of the declarations of a flat style. A declaration of a width range never goes
// into `inline`, because the `style` attribute applies at each width.
const classesOf = (flat: FlatStyle, registry: StyleRegistry, inline?: CSSDeclarations): string => {
  if (!hasMinWidth(flat)) return registry.classesFor(resolveStyle(flat), inline)

  const { base, ranges } = splitByWidth(flat, resolveStyle)
  const names: string[] = [registry.classesFor(base, inline)]
  for (const { from, below, declarations } of ranges) {
    for (const property in declarations) {
      names.push(registry.rangeClassFor(property, declarations[property] as string, from, below))
    }
  }
  return joinClassNames(...names)
}

const compileFlat = (flat: FlatStyle | undefined, registry: StyleRegistry): string =>
  flat === undefined
    ? ''
    : joinClassNames(
        classesOf(flat, registry),
        boxPointerEventsClass(flat['pointerEvents'], registry),
      )

const compileFlatWithStyle = (
  flat: FlatStyle | undefined,
  registry: StyleRegistry,
): CompiledStyle => {
  if (flat === undefined) return NO_STYLE
  const inline: CSSDeclarations = {}
  const className = joinClassNames(
    classesOf(flat, registry, inline),
    boxPointerEventsClass(flat['pointerEvents'], registry),
  )
  let hasInline = false
  for (const _ in inline) {
    hasInline = true
    break
  }
  return Object.freeze({ className, style: hasInline ? Object.freeze(inline) : undefined })
}

const isNoStyle = (style: StyleProp<object>): boolean =>
  style === null || style === undefined || style === false || style === ''

// The classes of a style, with a rule for each declaration. The components use
// `compileStyleProps`, which can put a declaration into the `style` attribute.
export const compileStyle = (
  style: StyleProp<object>,
  registry: StyleRegistry = getStyleRegistry(),
): string => {
  if (isNoStyle(style)) return ''
  const leaf = leafOf(style, registry)
  if (leaf === undefined) {
    return compileFlat(flattenStyle(style) as FlatStyle | undefined, registry)
  }
  leaf.classes ??= compileFlat(flattenStyle(style) as FlatStyle | undefined, registry)
  return leaf.classes
}

// The `className` and the `style` of the element of a component. The result of one style is one
// frozen object while the cache has it, so React sees the same `style` on each render. A style
// with an object that isn't frozen usually compiles each entry on its own (`compileEntries`). When
// only values in the `style` attribute differ from an earlier style, a template gives the rest.
export const compileStyleProps = (
  style: StyleProp<object>,
  registry: StyleRegistry = getStyleRegistry(),
): CompiledStyle => {
  if (isNoStyle(style)) return NO_STYLE
  const leaf = foundLeaf(style, registry)
  if (leaf?.compiled !== undefined) return leaf.compiled
  if (leaf?.template !== undefined) {
    const filled = fillTemplate(leaf.template)
    if (filled !== undefined) return filled
  }
  return compileEntries(style, registry) ?? compileFlattened(style, registry)
}

// The path of `compileStyleProps` for a style that `compileEntries` can't compile. Exported for
// the test that compares the two paths.
export const compileFlattened = (
  style: StyleProp<object>,
  registry: StyleRegistry,
): CompiledStyle => {
  if (isNoStyle(style)) return NO_STYLE
  const leaf = leafOf(style, registry)
  if (leaf === undefined) {
    return compileFlatWithStyle(flattenStyle(style) as FlatStyle | undefined, registry)
  }
  leaf.compiled ??= compileFlatWithStyle(flattenStyle(style) as FlatStyle | undefined, registry)
  return leaf.compiled
}

/**
 * The class of a component's default style, in the reset sheet. Any style of the app beats it,
 * as any style beats the defaults of native layout.
 */
export const compileReset = (
  className: string,
  style: FlatStyle,
  registry: StyleRegistry = getStyleRegistry(),
): string =>
  // Each render of each component calls this, so the style resolves only for a new class.
  registry.hasClass(className) ? className : registry.resetClass(className, resolveStyle(style))

/**
 * As `compileReset`, with one rule for each selector, for a default that depends on the parent
 * element. Each selector starts with `.className` and adds no weight to it.
 */
export const compileResetRules = (
  className: string,
  rules: ReadonlyArray<readonly [selector: string, style: FlatStyle]>,
  registry: StyleRegistry = getStyleRegistry(),
): string =>
  registry.hasClass(className)
    ? className
    : registry.resetClassRules(
        className,
        rules.map(([selector, style]) => [selector, resolveStyle(style)] as const),
      )

// Joins class names and skips the empty ones.
export const joinClassNames = (...names: ReadonlyArray<string | false | undefined>): string =>
  names.filter((name) => typeof name === 'string' && name !== '').join(' ')
