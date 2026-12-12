import { createContext, createElement, Fragment, useContext, type ReactElement } from 'react'

import { PRECEDENCE_ORDER, type StyleLevel, type StyleRegistry } from '../style/registry'
import { isServerRender } from '../utils/env'

const anchors = PRECEDENCE_ORDER.map((precedence) =>
  createElement(
    'style',
    { key: `${precedence}-order`, href: `${precedence}-order`, precedence },
    '',
  ),
)

// The style elements of each class list, for each registry.
const cache = new WeakMap<StyleRegistry, Map<string, readonly ReactElement[]>>()

// One `<style href precedence>` element for each class, in the order reset, shorthand, longhand.
// React orders its groups by the first time it meets each one, so an empty anchor stands in for
// each group below the highest that the classes use. The first component of a page then always
// gives React the three groups in this order. React keeps one copy for each href.
const styleElementsOf = (registry: StyleRegistry, classNames: string): readonly ReactElement[] => {
  let byClassNames = cache.get(registry)
  if (byClassNames === undefined) {
    byClassNames = new Map()
    cache.set(registry, byClassNames)
  }
  let elements = byClassNames.get(classNames)
  if (elements !== undefined) return elements

  const levels: [ReactElement[], ReactElement[], ReactElement[]] = [[], [], []]
  let highest = -1
  for (const name of new Set(classNames.split(' '))) {
    const rules = registry.rulesOf(name)
    if (rules === undefined) continue
    const level: StyleLevel = rules.level
    levels[level].push(
      createElement(
        'style',
        { key: name, href: name, precedence: PRECEDENCE_ORDER[level] },
        rules.css,
      ),
    )
    highest = Math.max(highest, level)
  }
  elements = levels.flatMap((list, level) =>
    list.length === 0 && level < highest ? [anchors[level] as ReactElement] : list,
  )
  byClassNames.set(classNames, elements)
  return elements
}

const classNameOf = (element: ReactElement): string | undefined => {
  const { className } = element.props as { className?: unknown }
  return typeof className === 'string' && className !== '' ? className : undefined
}

/**
 * Internal. In a server render, puts the style elements of `element`'s `className`, and of each
 * class list of `extra`, before `element`. On the client, returns `element`: the registry writes
 * new rules into React's groups, and React doesn't hydrate the style elements of the server.
 */
export const withServerStyles = (
  registry: StyleRegistry,
  element: ReactElement,
  ...extra: ReadonlyArray<string | false | undefined>
): ReactElement => {
  if (!isServerRender()) return element
  const classNames = [classNameOf(element), ...extra]
    .filter((name) => typeof name === 'string' && name !== '')
    .join(' ')
  const styles = styleElementsOf(registry, classNames)
  if (styles.length === 0) return element
  return createElement(Fragment, { key: element.key ?? undefined }, ...styles, element)
}

// React moves a `<style href precedence>` element to `<head>` only from HTML. Inside an `<svg>`
// the element stays where it is, and the client, which has no style element there, doesn't
// hydrate the server HTML. So in a server render, each element inside the outermost `<svg>` adds
// its class names to this list, and that `<svg>` puts their style elements after itself.
const SvgContentClassNames = createContext<string[] | null>(null)

type SvgContentStylesProps = { registry: StyleRegistry; classNames: readonly string[] }

// React renders the content of the `<svg>` before this sibling, so the list is complete. A part
// of the content that suspends renders later, and its rules come from the client.
function SvgContentStyles({ registry, classNames }: SvgContentStylesProps): ReactElement {
  return createElement(Fragment, null, ...styleElementsOf(registry, classNames.join(' ')))
}

/**
 * Internal. `withServerStyles` for an element that can be an SVG element, as the elements of
 * `unstable_createElement` can. Call it on each render of the component: it reads a context.
 */
export const useServerStyles = (registry: StyleRegistry, element: ReactElement): ReactElement => {
  const svgContent = useContext(SvgContentClassNames)
  if (!isServerRender()) return element
  if (svgContent !== null) {
    const own = classNameOf(element)
    if (own !== undefined) svgContent.push(own)
    // The content of a `<foreignObject>` is HTML again.
    return element.type === 'foreignObject'
      ? createElement(SvgContentClassNames.Provider, { value: null }, element)
      : element
  }
  if (element.type !== 'svg') return withServerStyles(registry, element)
  const classNames: string[] = []
  return createElement(
    Fragment,
    null,
    createElement(
      SvgContentClassNames.Provider,
      { value: classNames },
      withServerStyles(registry, element),
    ),
    createElement(SvgContentStyles, { registry, classNames }),
  )
}
