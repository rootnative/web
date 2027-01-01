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
      `A press navigated to ${to}, but the element has no \`href\`, so the browser can't open it in a new tab. Add href="${to}". If the press is an action and not a link, set role="button". See https://rootnative.org/web/pressable/#a-row-that-navigates`,
    )
  }
  const timer = setTimeout(stop, NAVIGATION_WINDOW_MS)
  navigation.addEventListener('currententrychange', onChange)
  // The next press or key can navigate on its own.
  window.addEventListener('pointerdown', stop, true)
  window.addEventListener('keydown', stop, true)
  stopWatching = stop
}
