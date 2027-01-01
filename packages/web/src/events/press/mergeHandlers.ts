import type { PressabilityEventHandlers } from './types'

// DOM handlers that both the app and the press responder can set. Both run, the app first, except
// for `onClick`. A press ends before its click, so the app's `onClick` runs after the press. When
// `onPress` prevents the default, that `onClick` then sees `defaultPrevented`. The link of a router
// can navigate from both handlers, and it skips a click that is already handled.
// Focus and blur aren't in the list: they reach the app through the onFocus and onBlur of the
// press config.
const sharedHandlers = [
  'onClick',
  'onContextMenu',
  'onDragStart',
  'onKeyDown',
  'onKeyUp',
  'onPointerCancel',
  'onPointerDown',
  'onPointerEnter',
  'onPointerLeave',
  'onPointerMove',
  'onPointerUp',
] as const

type Handler = (event: unknown) => void

export const mergeHandlers = (
  app: object,
  own: PressabilityEventHandlers,
): PressabilityEventHandlers => {
  const merged: Record<string, unknown> = { ...own }
  for (const key of sharedHandlers) {
    const value = (app as Record<string, unknown>)[key]
    if (typeof value !== 'function') continue
    const appHandler = value as Handler
    const ownHandler = own[key] as Handler
    const [first, second] = key === 'onClick' ? [ownHandler, appHandler] : [appHandler, ownHandler]
    merged[key] = (event: unknown) => {
      first(event)
      second(event)
    }
  }
  return merged as PressabilityEventHandlers
}
