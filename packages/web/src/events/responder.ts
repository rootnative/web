import type { PointerEvent as ReactPointerEvent } from 'react'

import { listenForTouchMoveOn, markPanHandler, setTouchMoveDecision } from './panTouch'
import { claimPress, isPressClaimed, terminatePress } from './press/Pressability'
import type { GestureResponderEvent, NativeTouchEvent } from './types'

// React Native's responder system on pointer events. Each responder spreads its pointer handlers
// on one element. Its capture handlers ask from the root down, and its bubble handlers ask from
// the target up, as on native.

type Predicate = (event: GestureResponderEvent) => boolean
type Callback = (event: GestureResponderEvent) => void

export type ResponderConfig = {
  onStartShouldSetResponder?: Predicate | undefined
  onStartShouldSetResponderCapture?: Predicate | undefined
  onMoveShouldSetResponder?: Predicate | undefined
  onMoveShouldSetResponderCapture?: Predicate | undefined
  // `true` blocks the native scroll while the responder holds the gesture.
  onResponderGrant?: ((event: GestureResponderEvent) => boolean | void) | undefined
  onResponderReject?: Callback | undefined
  onResponderStart?: Callback | undefined
  onResponderMove?: Callback | undefined
  onResponderEnd?: Callback | undefined
  onResponderRelease?: Callback | undefined
  onResponderTerminationRequest?: Predicate | undefined
  onResponderTerminate?: Callback | undefined
}

// For a front end with its own state of the gesture, such as `PanResponder`. Each hook runs
// before the callbacks of the same event, and gets the active pointers of the gesture.
export type ResponderTracker = {
  begin: () => void
  // A pointer joined or left.
  rebase: (pointers: ReadonlyMap<number, Pointer>, time: number) => void
  move: (pointers: ReadonlyMap<number, Pointer>, time: number) => void
  grant: (pointers: ReadonlyMap<number, Pointer>, time: number) => void
  finish: () => void
}

type Handler = (event: ReactPointerEvent<HTMLElement>) => void

// Pointer handlers. Spread them on a View.
export type PointerHandlers = {
  onPointerDownCapture: Handler
  onPointerDown: Handler
  onPointerMoveCapture: Handler
  onPointerMove: Handler
  onPointerUp: Handler
  onPointerCancel: Handler
}

export type Pointer = { id: number; clientX: number; clientY: number; target: EventTarget | null }

type Responder = {
  config: ResponderConfig
  tracker: ResponderTracker | undefined
  pointers: Map<number, Pointer>
  // The element of the handlers, from the first pointer down to the end of the gesture.
  host: HTMLElement | null
  element: HTMLElement | null
  blocksNative: boolean
}

// One responder at a time, as in React Native's responder system.
let current: Responder | null = null
// The DOM event that granted the current responder, so no other responder
// asks again during the same dispatch.
let grantEvent: Event | null = null
// The responders that track a pointer.
const tracking = new Set<Responder>()

type Axis = 'x' | 'y'

// The start of the current one-finger touch, and what can scroll along each axis from its target.
let touchOrigin: { x: number; y: number; scrolls: Partial<Record<Axis, boolean>> } | null = null

const rememberTouchStart = (event: TouchEvent): void => {
  const touch = event.touches.length === 1 ? event.touches.item(0) : null
  touchOrigin = touch === null ? null : { x: touch.clientX, y: touch.clientY, scrolls: {} }
}

const scrollsAlong = (element: Element, axis: Axis): boolean => {
  const style = getComputedStyle(element)
  const overflow = axis === 'x' ? style.overflowX : style.overflowY
  if (overflow !== 'auto' && overflow !== 'scroll') return false
  return axis === 'x'
    ? element.scrollWidth > element.clientWidth
    : element.scrollHeight > element.clientHeight
}

const pageScrollsAlong = (axis: Axis): boolean => {
  const root = document.documentElement
  const overflowOf = (element: Element): string => {
    const style = getComputedStyle(element)
    return axis === 'x' ? style.overflowX : style.overflowY
  }
  // The viewport takes the overflow of <html>, or of <body> when <html> keeps the default.
  let overflow = overflowOf(root)
  if (overflow === 'visible') overflow = overflowOf(document.body)
  if (overflow === 'hidden' || overflow === 'clip') return false
  return axis === 'x' ? root.scrollWidth > root.clientWidth : root.scrollHeight > root.clientHeight
}

const canScrollAlong = (target: Element, axis: Axis): boolean => {
  // A zoomed page pans along both axes.
  if ((window.visualViewport?.scale ?? 1) > 1) return true
  for (let node: Element | null = target; node !== null; node = node.parentElement) {
    if (node === document.documentElement) break
    if (scrollsAlong(node, axis)) return true
  }
  return pageScrollsAlong(axis)
}

const asksOnMove = (config: ResponderConfig): boolean =>
  config.onMoveShouldSetResponder !== undefined ||
  config.onMoveShouldSetResponderCapture !== undefined

// On native, only a scroll view competes with a responder, so a responder can take the touch
// after any distance. A browser starts its own pan at the first `touchmove`, also where nothing
// scrolls, and the responder then gets `pointercancel`. So while a responder that asks on a move
// hasn't decided, the move is canceled, unless something can scroll along it: then the browser
// gets the touch, as a scroll view does on native. Two fingers stay with the browser, for zoom.
const holdsForUndecided = (event: TouchEvent): boolean => {
  // `touches` is missing on a plain `Event` named `touchmove`.
  const touch = event.touches?.length === 1 ? event.touches.item(0) : null
  const { target } = event
  if (touch === null || touchOrigin === null || !(target instanceof Element)) return false
  let undecided = false
  for (const responder of tracking) {
    if (responder.host?.contains(target) === true && asksOnMove(responder.config)) undecided = true
  }
  if (!undecided) return false
  const dx = Math.abs(touch.clientX - touchOrigin.x)
  const dy = Math.abs(touch.clientY - touchOrigin.y)
  const axis: Axis = dx >= dy ? 'x' : 'y'
  touchOrigin.scrolls[axis] ??= canScrollAlong(target, axis)
  return !touchOrigin.scrolls[axis]
}

// React Native stops the native scroll while a responder holds the gesture. A browser does
// that only when the page cancels `touchmove`. Else it scrolls, and the responder gets
// `pointercancel`. The listener goes on the element of each responder (`panTouch.ts`).
let listening = false

const blockNativeScroll = (event: TouchEvent): void => {
  if (!event.cancelable) return
  const block = current === null ? holdsForUndecided(event) : current.blocksNative
  if (block) event.preventDefault()
}

const listenForTouchStart = (): void => {
  if (listening || typeof document === 'undefined') return
  listening = true
  document.addEventListener('touchstart', rememberTouchStart, { passive: true })
}

const define = (target: object, fields: Record<string, unknown>): void => {
  for (const key in fields) {
    Object.defineProperty(target, key, { value: fields[key], configurable: true, writable: true })
  }
}

const touchOf = (pointer: Pointer, rect: DOMRect, timestamp: number): NativeTouchEvent => ({
  changedTouches: [],
  identifier: pointer.id,
  locationX: pointer.clientX - rect.left,
  locationY: pointer.clientY - rect.top,
  pageX: pointer.clientX + window.scrollX,
  pageY: pointer.clientY + window.scrollY,
  target: pointer.target,
  timestamp,
  touches: [],
})

// Adds the React Native touch fields to the DOM pointer event. `touches` lists
// every active pointer of this responder, `changedTouches` the one that moved.
const toResponderEvent = (
  event: ReactPointerEvent<HTMLElement>,
  responder: Responder,
  changed: Pointer,
): GestureResponderEvent => {
  const element = responder.element ?? event.currentTarget
  const rect = element.getBoundingClientRect()
  const touches = [...responder.pointers.values()].map((p) => touchOf(p, rect, event.timeStamp))
  const touch = touchOf(changed, rect, event.timeStamp)
  define(event.nativeEvent, {
    ...touch,
    force: event.pressure,
    touches,
    changedTouches: [touch],
  })
  return event as unknown as GestureResponderEvent
}

// The event of an end that React doesn't dispatch: the DOM event, with the touch fields of the
// active pointers.
const toEndEvent = (event: Event, responder: Responder): GestureResponderEvent => {
  const element = responder.element as HTMLElement
  const rect = element.getBoundingClientRect()
  const touches = [...responder.pointers.values()].map((p) => touchOf(p, rect, event.timeStamp))
  const touch = touches[0]
  define(event, { ...touch, touches, changedTouches: touch === undefined ? [] : [touch] })
  let stopped = false
  return {
    nativeEvent: event,
    currentTarget: element,
    target: event.target,
    bubbles: event.bubbles,
    cancelable: event.cancelable,
    defaultPrevented: event.defaultPrevented,
    eventPhase: event.eventPhase,
    isTrusted: event.isTrusted,
    timeStamp: event.timeStamp,
    type: event.type,
    preventDefault: () => event.preventDefault(),
    isDefaultPrevented: () => event.defaultPrevented,
    stopPropagation: () => {
      stopped = true
      event.stopPropagation()
    },
    isPropagationStopped: () => stopped,
    persist: () => {},
  } as unknown as GestureResponderEvent
}

const textField =
  'input:not([type]),input[type="text"],input[type="password"],input[type="search"],' +
  'input[type="email"],input[type="tel"],input[type="url"],input[type="number"],textarea,' +
  '[contenteditable]:not([contenteditable="false"])'

// On native, a TextInput is a responder of its own that says yes at the start, so a view above it
// isn't asked in the bubble phase. It still allows a termination, so a view that asks on a move
// can take the drag.
const startsInTextField = (event: ReactPointerEvent<HTMLElement>): boolean => {
  const { currentTarget, target } = event
  if (!(target instanceof Element)) return false
  const field = target.closest(textField)
  return field !== null && currentTarget.contains(field)
}

const pointerOf = (event: ReactPointerEvent<HTMLElement>): Pointer => ({
  id: event.pointerId,
  clientX: event.clientX,
  clientY: event.clientY,
  target: event.target,
})

const grant = (
  responder: Responder,
  event: ReactPointerEvent<HTMLElement>,
  responderEvent: GestureResponderEvent,
): void => {
  responder.tracker?.grant(responder.pointers, event.timeStamp)
  responder.element = event.currentTarget
  current = responder
  grantEvent = event.nativeEvent
  listenForEnds(true)
  // The responder owns the pointer now: a pressable above it doesn't start a press, and a
  // pressable that holds the pointer ends its press.
  claimPress(event.nativeEvent)
  terminatePress(event)
  for (const pointer of responder.pointers.values()) {
    try {
      responder.element.setPointerCapture(pointer.id)
    } catch {
      // The pointer is gone, or synthetic.
    }
  }
  responder.blocksNative = responder.config.onResponderGrant?.(responderEvent) === true
}

const releaseCapture = (responder: Responder): void => {
  const element = responder.element
  if (element === null) return
  for (const pointer of responder.pointers.values()) {
    try {
      if (element.hasPointerCapture(pointer.id)) element.releasePointerCapture(pointer.id)
    } catch {
      // Not captured.
    }
  }
}

// As in react-native-web, the browser takes the gesture on these events. The context menu and a
// scroll ask the responder first; a blur of the window doesn't. A scroll counts only on an element
// around the responder: the responder's own scroll is its own gesture.
const endOnEvent = (event: Event): void => {
  const holder = current
  const element = holder?.element
  if (holder == null || element == null) return
  if (event.type === 'blur' && event.target !== window) return
  if (event.type === 'scroll') {
    const { target } = event
    const around =
      target === document ||
      (target instanceof Node && target !== element && target.contains(element))
    if (!around) return
  }
  const responderEvent = toEndEvent(event, holder)
  if (
    event.type !== 'blur' &&
    holder.config.onResponderTerminationRequest?.(responderEvent) === false
  ) {
    return
  }
  holder.config.onResponderTerminate?.(responderEvent)
  finish(holder)
  holder.pointers.clear()
}

// Only while a responder holds a gesture, so a scroll costs nothing at other times.
let listeningForEnds = false

const listenForEnds = (on: boolean): void => {
  if (on === listeningForEnds || typeof window === 'undefined') return
  listeningForEnds = on
  if (on) {
    document.addEventListener('contextmenu', endOnEvent, true)
    document.addEventListener('scroll', endOnEvent, { capture: true, passive: true })
    window.addEventListener('blur', endOnEvent)
  } else {
    document.removeEventListener('contextmenu', endOnEvent, true)
    document.removeEventListener('scroll', endOnEvent, true)
    window.removeEventListener('blur', endOnEvent)
  }
}

const finish = (responder: Responder): void => {
  releaseCapture(responder)
  if (current === responder) {
    current = null
    listenForEnds(false)
  }
  tracking.delete(responder)
  responder.host = null
  responder.element = null
  responder.tracker?.finish()
}

// Asks a should-set callback and, on yes, negotiates with the current responder. True when the
// responder gets the gesture.
const negotiate = (
  responder: Responder,
  event: ReactPointerEvent<HTMLElement>,
  responderEvent: GestureResponderEvent,
  predicate: Predicate | undefined,
): boolean => {
  if (current === responder) return false
  if (current !== null && grantEvent === event.nativeEvent) return false
  if (predicate === undefined || !predicate(responderEvent)) return false

  if (current !== null) {
    const holder = current
    if (holder.config.onResponderTerminationRequest?.(responderEvent) === false) {
      responder.config.onResponderReject?.(responderEvent)
      return false
    }
    holder.config.onResponderTerminate?.(responderEvent)
    finish(holder)
  }
  grant(responder, event, responderEvent)
  return true
}

const createHandlers = (responder: Responder): PointerHandlers => {
  const down = (event: ReactPointerEvent<HTMLElement>, capture: boolean): void => {
    // Only the primary button starts a responder, as in Pressability.
    if (event.button !== 0) return
    const pointer = pointerOf(event)
    const first = responder.pointers.size === 0
    if (capture) {
      if (first) {
        responder.tracker?.begin()
        responder.host = event.currentTarget
        tracking.add(responder)
        // A host that isn't a View or a Text gets the listener with its first touch.
        listenForTouchMoveOn(event.currentTarget)
      }
      responder.pointers.set(pointer.id, pointer)
      responder.tracker?.rebase(responder.pointers, event.timeStamp)
    }
    const responderEvent = toResponderEvent(event, responder, pointer)
    const { config } = responder
    if (current === responder) {
      if (capture) config.onResponderStart?.(responderEvent)
      return
    }
    // A pressable or a text field below took the start, as the deepest responder does on native.
    if (!capture && (isPressClaimed(event.nativeEvent) || startsInTextField(event))) return
    const granted = negotiate(
      responder,
      event,
      responderEvent,
      capture ? config.onStartShouldSetResponderCapture : config.onStartShouldSetResponder,
    )
    // As on native, the event that grants goes on to the new responder: a start as a start.
    if (granted) config.onResponderStart?.(responderEvent)
  }

  const move = (event: ReactPointerEvent<HTMLElement>, capture: boolean): void => {
    const pointer = responder.pointers.get(event.pointerId)
    if (pointer === undefined) return
    if (capture) {
      pointer.clientX = event.clientX
      pointer.clientY = event.clientY
      responder.tracker?.move(responder.pointers, event.timeStamp)
    }
    const responderEvent = toResponderEvent(event, responder, pointer)
    const { config } = responder
    if (current === responder) {
      if (capture) config.onResponderMove?.(responderEvent)
      return
    }
    const granted = negotiate(
      responder,
      event,
      responderEvent,
      capture ? config.onMoveShouldSetResponderCapture : config.onMoveShouldSetResponder,
    )
    // A move that grants is a move of the new responder, not a start.
    if (granted) config.onResponderMove?.(responderEvent)
  }

  const end = (event: ReactPointerEvent<HTMLElement>, cancel: boolean): void => {
    const pointer = responder.pointers.get(event.pointerId)
    if (pointer === undefined) return
    const responderEvent = toResponderEvent(event, responder, pointer)
    responder.pointers.delete(event.pointerId)
    const { config } = responder
    const responding = current === responder
    if (responding && cancel) {
      config.onResponderTerminate?.(responderEvent)
      responder.pointers.clear()
      finish(responder)
      return
    }
    if (responding) config.onResponderEnd?.(responderEvent)
    if (responder.pointers.size === 0) {
      if (responding) config.onResponderRelease?.(responderEvent)
      finish(responder)
    } else {
      responder.tracker?.rebase(responder.pointers, event.timeStamp)
    }
  }

  return {
    onPointerDownCapture: markPanHandler((event: ReactPointerEvent<HTMLElement>) =>
      down(event, true),
    ),
    onPointerDown: (event) => down(event, false),
    onPointerMoveCapture: (event) => move(event, true),
    onPointerMove: (event) => move(event, false),
    onPointerUp: (event) => end(event, false),
    onPointerCancel: (event) => end(event, true),
  }
}

export const createResponder = (
  config: ResponderConfig,
  tracker?: ResponderTracker,
): PointerHandlers => {
  const responder: Responder = {
    config,
    tracker,
    pointers: new Map(),
    host: null,
    element: null,
    blocksNative: true,
  }
  listenForTouchStart()
  setTouchMoveDecision(blockNativeScroll)
  return createHandlers(responder)
}

// For tests.
export const resetResponders = (): void => {
  listenForEnds(false)
  current = null
  grantEvent = null
  tracking.clear()
  touchOrigin = null
}
