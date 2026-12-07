import { cleanup } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, vi } from 'vitest'

declare global {
  var seoRoute: { pathname: string; focused: boolean }
}

// Testing Library unmounts after each test by itself only when `afterEach` is a global, and these
// tests import it from `vitest`.
afterEach(() => {
  cleanup()
})

// `expo-router/head` wraps the vendored react-helmet-async `Helmet` in a focus check that needs a
// navigation container. The test wants the renderer, not the router, so the mock is the same
// `Helmet` with the focus check removed. A change in the vendored copy still reaches this test.
//
// `defer: false` makes `Helmet` write the DOM in the commit instead of the next animation frame,
// so a test can read `document.head` right after `render` with no frame to wait for.
vi.mock('expo-router/head', async () => {
  const { Helmet, HelmetProvider } = await import('expo-router-vendored-helmet')
  const Head = ({ children }: { children?: ReactNode }) =>
    createElement(Helmet, { defer: false }, children)
  Head.Provider = HelmetProvider
  return { default: Head }
})

// The router hooks `PageHead` and `RouteHead` read. A test sets the route through this global; a
// navigator is not part of what the test checks.
globalThis.seoRoute = { pathname: '/', focused: true }
vi.mock('expo-router', () => ({
  usePathname: () => globalThis.seoRoute.pathname,
  useIsFocused: () => globalThis.seoRoute.focused,
}))

// `Picture` renders `expo-image` on native only, and the real one needs the native module. The
// stub keeps the props, so a test reads them.
vi.mock('expo-image', () => ({
  Image: (props: object) => createElement('ExpoImage', props),
}))
