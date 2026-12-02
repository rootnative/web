import { hasDOM } from '../../utils/env'

export type ScaledSize = {
  width: number
  height: number
  scale: number
  fontScale: number
}

export type DimensionsValue = { window: ScaledSize; screen: ScaledSize }

export type DimensionsChangeHandler = (value: DimensionsValue) => void

export type EmitterSubscription = { remove: () => void }

const serverSize: ScaledSize = Object.freeze({ width: 0, height: 0, scale: 1, fontScale: 1 })

const read = (): DimensionsValue => {
  if (!hasDOM()) return { window: serverSize, screen: serverSize }

  const scale = window.devicePixelRatio || 1
  const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const fontScale = Number.isFinite(rootFontSize) && rootFontSize > 0 ? rootFontSize / 16 : 1

  return {
    window: { width: window.innerWidth, height: window.innerHeight, scale, fontScale },
    screen: { width: window.screen.width, height: window.screen.height, scale, fontScale },
  }
}

const sameSize = (a: ScaledSize, b: ScaledSize): boolean =>
  a.width === b.width && a.height === b.height && a.scale === b.scale && a.fontScale === b.fontScale

let current: DimensionsValue | null = null
const handlers = new Set<DimensionsChangeHandler>()
let listening = false

// Keeps the cached object while nothing changed, so a useSyncExternalStore
// snapshot stays the same object between reads.
const refresh = (): DimensionsValue => {
  const next = read()
  if (
    current === null ||
    !sameSize(current.window, next.window) ||
    !sameSize(current.screen, next.screen)
  ) {
    current = next
  }
  return current
}

const update = (): void => {
  const previous = current
  const value = refresh()
  if (value === previous) return
  for (const handler of handlers) handler(value)
}

let stopFontScaleWatch: (() => void) | undefined

// No event fires when the root font size changes. A probe 1rem wide resizes with it.
const watchFontScale = (): (() => void) | undefined => {
  if (typeof ResizeObserver !== 'function') return undefined
  const probe = document.createElement('div')
  probe.setAttribute('aria-hidden', 'true')
  probe.style.cssText =
    'position:fixed;top:0;left:0;width:1rem;height:0;overflow:hidden;visibility:hidden;pointer-events:none'
  const parent = document.body ?? document.documentElement
  parent.append(probe)
  const observer = new ResizeObserver(update)
  observer.observe(probe)
  return () => {
    observer.disconnect()
    probe.remove()
  }
}

const listen = (): void => {
  if (listening || !hasDOM()) return
  listening = true
  window.addEventListener('resize', update)
  stopFontScaleWatch = watchFontScale()
}

export const Dimensions: {
  get: (dimension: 'window' | 'screen') => ScaledSize
  addEventListener: (type: 'change', handler: DimensionsChangeHandler) => EmitterSubscription
} = {
  get(dimension) {
    // Only the listeners keep the cache fresh. Before they start, read again.
    const value = current === null || !listening ? refresh() : current
    return value[dimension]
  },

  addEventListener(type, handler) {
    if (type !== 'change') throw new Error(`Dimensions: unknown event "${String(type)}"`)
    refresh()
    handlers.add(handler)
    listen()
    return { remove: () => handlers.delete(handler) }
  },
}

// For tests.
export const resetDimensions = (): void => {
  current = null
  handlers.clear()
  if (listening) window.removeEventListener('resize', update)
  stopFontScaleWatch?.()
  stopFontScaleWatch = undefined
  listening = false
}
