import { isValidElement, type ReactNode } from 'react'

import type { ViewProps } from '../../components/View'
import { isProductionEnv } from '../../utils/env'
import { warnOnce } from '../../utils/warn'

// TypeScript's DOM types don't have the Navigation API. An older browser doesn't have it either,
// and then there is no warning.
type NavigationWindow = Window & { navigation?: EventTarget }
type EntryChangeEvent = Event & { navigationType?: string | null }

// A router changes the URL after `onPress` returns: up to 150 ms later in a production build, and
// later in development. A change after this time has another cause.
const NAVIGATION_WINDOW_MS = 1000

let stopWatching: (() => void) | null = null

const DOCS = 'See https://rootnative.org/web/pressable/#a-row-that-navigates'

// An app that sets another role, such as `button`, says that the press is an action and not a link.
// So a role is also the way to turn the warning off.
const canBeLink = (element: HTMLElement): boolean => {
  const role = element.getAttribute('role')
  return (role === null || role === 'link') && element.closest('a[href],area[href]') === null
}

// Development only. Warns when the press that starts now moves the page to another path, and the
// element has no `href`. The browser can't open such a row in a new tab.
export const warnIfPressNavigates = (element: HTMLElement): void => {
  if (isProductionEnv()) return
  stopWatching?.()
  const { navigation } = window as NavigationWindow
  if (navigation === undefined || !canBeLink(element)) return

  const from = location.pathname
  const stop = (): void => {
    stopWatching = null
    clearTimeout(timer)
    navigation.removeEventListener('currententrychange', onChange)
    window.removeEventListener('pointerdown', stop, true)
    window.removeEventListener('keydown', stop, true)
  }
  const onChange = (event: EntryChangeEvent): void => {
    const to = location.pathname
    // A filter or a tab can keep its state in the query.
    if (to === from) return
    stop()
    // Back and Forward are a `traverse`, and no `href` can do that.
    if (event.navigationType !== 'push' && event.navigationType !== 'replace') return
    warnOnce(
      `press-navigates-${to}`,
      `A press navigated to ${to}, but the element has no \`href\`, so the browser can't open it in a new tab. Add href="${to}". If the press is an action and not a link, set role="button". ${DOCS}`,
    )
  }
  const timer = setTimeout(stop, NAVIGATION_WINDOW_MS)
  navigation.addEventListener('currententrychange', onChange)
  // The next press or key can navigate on its own.
  window.addEventListener('pointerdown', stop, true)
  window.addEventListener('keydown', stop, true)
  stopWatching = stop
}

// The first text in the children, so the warning can name an element that has no label.
const textOf = (node: unknown): string | undefined => {
  if (typeof node === 'string') return node.trim() === '' ? undefined : node.trim()
  if (Array.isArray(node)) {
    for (const child of node) {
      const text = textOf(child)
      if (text !== undefined) return text
    }
    return undefined
  }
  return isValidElement<{ children?: ReactNode }>(node) ? textOf(node.props.children) : undefined
}

type LinkProps = Pick<
  ViewProps,
  'accessible' | 'accessibilityLabel' | 'accessibilityRole' | 'aria-label' | 'href' | 'role'
>

// Development only. Warns when the app sets the role `link` on a pressable element with no `href`.
// It warns one time, not one time for each element, because a list can have hundreds of them.
export const warnIfLinkHasNoHref = (
  props: LinkProps,
  onPress: unknown,
  children: unknown,
): void => {
  if ((props.role ?? props.accessibilityRole) !== 'link' || props.href != null) return
  if (onPress == null || props.accessible === false || isProductionEnv()) return
  const name = props['aria-label'] ?? props.accessibilityLabel ?? textOf(children)
  warnOnce(
    'link-without-href',
    `${name === undefined ? 'An element' : `"${name.slice(0, 40)}"`} has role="link" and an \`onPress\`, but no \`href\`, so the browser can't open it in a new tab. Add the \`href\` of its target. If the press is an action and not a link, set role="button". ${DOCS}`,
  )
}
