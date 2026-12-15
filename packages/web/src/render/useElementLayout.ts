import { useEffect, useRef, type RefObject } from 'react'

import type { LayoutChangeEvent } from '../components/View/types'

const measure = (element: HTMLElement): LayoutChangeEvent => ({
  nativeEvent: {
    layout: {
      x: element.offsetLeft,
      y: element.offsetTop,
      width: element.offsetWidth,
      height: element.offsetHeight,
    },
  },
})

// Calls onLayout after mount and after each size change, as native does. `elementKey` changes
// when the component renders another element, as a `Text` that gets `href` becomes an `<a>`:
// then the observer moves to the new element.
export const useElementLayout = (
  ref: RefObject<HTMLElement | null>,
  onLayout: ((event: LayoutChangeEvent) => void) | undefined,
  elementKey?: unknown,
): void => {
  const latest = useRef(onLayout)
  useEffect(() => {
    latest.current = onLayout
  }, [onLayout])

  const enabled = onLayout !== undefined
  useEffect(() => {
    const element = ref.current
    // jsdom, which a Jest test uses, has no ResizeObserver. There onLayout doesn't fire.
    if (element === null || !enabled || typeof ResizeObserver === 'undefined') return

    // React removes an old element before this effect moves the observer, and the observer still
    // reports that element once, with a size of 0.
    const observer = new ResizeObserver(() => {
      if (element.isConnected) latest.current?.(measure(element))
    })
    observer.observe(element)
    return () => observer.disconnect()
    // A new `elementKey` means a new element in `ref`, so the effect runs on it.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [ref, enabled, elementKey])
}
