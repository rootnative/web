import type { ResponderProps } from '../../components/View/types'
import {
  createResponder,
  resetResponders,
  type Pointer,
  type PointerHandlers,
} from '../../events/responder'
import type { GestureResponderEvent } from '../../events/types'

/**
 * React Native's type of the responder props of a view, each one optional. Here `panHandlers`
 * are pointer handlers, and their type also has this one, so they fit a value of this type.
 */
export type GestureResponderHandlers = ResponderProps

export type PanResponderGestureState = {
  stateID: number
  moveX: number
  moveY: number
  x0: number
  y0: number
  dx: number
  dy: number
  vx: number
  vy: number
  numberActiveTouches: number
  _accountsForMovesUpTo: number
}

type Callback = (event: GestureResponderEvent, gestureState: PanResponderGestureState) => void
type Predicate = (event: GestureResponderEvent, gestureState: PanResponderGestureState) => boolean

export type PanResponderCallbacks = {
  onStartShouldSetPanResponder?: Predicate | undefined
  onStartShouldSetPanResponderCapture?: Predicate | undefined
  onMoveShouldSetPanResponder?: Predicate | undefined
  onMoveShouldSetPanResponderCapture?: Predicate | undefined
  onPanResponderGrant?: Callback | undefined
  onPanResponderStart?: Callback | undefined
  onPanResponderMove?: Callback | undefined
  onPanResponderEnd?: Callback | undefined
  onPanResponderRelease?: Callback | undefined
  onPanResponderReject?: Callback | undefined
  onPanResponderTerminate?: Callback | undefined
  onPanResponderTerminationRequest?: Predicate | undefined
  onShouldBlockNativeResponder?: Predicate | undefined
}

export type PanResponderInstance = {
  panHandlers: GestureResponderHandlers & PointerHandlers
  getInteractionHandle: () => number | null
}

let nextStateID = 1

const newGestureState = (): PanResponderGestureState => ({
  stateID: nextStateID++,
  moveX: 0,
  moveY: 0,
  x0: 0,
  y0: 0,
  dx: 0,
  dy: 0,
  vx: 0,
  vy: 0,
  numberActiveTouches: 0,
  _accountsForMovesUpTo: 0,
})

const centroid = (pointers: ReadonlyMap<number, Pointer>): { x: number; y: number } => {
  let x = 0
  let y = 0
  for (const pointer of pointers.values()) {
    x += pointer.clientX + window.scrollX
    y += pointer.clientY + window.scrollY
  }
  const count = pointers.size || 1
  return { x: x / count, y: y / count }
}

export const PanResponder: {
  create: (config: PanResponderCallbacks) => PanResponderInstance
} = {
  create(config) {
    let state = newGestureState()
    let last: { x: number; y: number; time: number } | null = null

    // A missing callback stays missing: the core reads that a responder doesn't ask on a move.
    const ask = (predicate: Predicate | undefined) =>
      predicate === undefined
        ? undefined
        : (event: GestureResponderEvent): boolean => predicate(event, state)
    const call = (callback: Callback | undefined) =>
      callback === undefined
        ? undefined
        : (event: GestureResponderEvent): void => callback(event, state)

    const panHandlers = createResponder(
      {
        onStartShouldSetResponder: ask(config.onStartShouldSetPanResponder),
        onStartShouldSetResponderCapture: ask(config.onStartShouldSetPanResponderCapture),
        onMoveShouldSetResponder: ask(config.onMoveShouldSetPanResponder),
        onMoveShouldSetResponderCapture: ask(config.onMoveShouldSetPanResponderCapture),
        // As in React Native, a pan responder blocks the native scroll unless it says no.
        onResponderGrant: (event) => {
          config.onPanResponderGrant?.(event, state)
          return config.onShouldBlockNativeResponder?.(event, state) !== false
        },
        onResponderReject: call(config.onPanResponderReject),
        onResponderStart: call(config.onPanResponderStart),
        onResponderMove: call(config.onPanResponderMove),
        onResponderEnd: call(config.onPanResponderEnd),
        onResponderRelease: call(config.onPanResponderRelease),
        onResponderTerminationRequest: ask(config.onPanResponderTerminationRequest),
        onResponderTerminate: call(config.onPanResponderTerminate),
      },
      {
        begin: () => {
          state = newGestureState()
        },
        // A pointer joined or left: the centroid moves, but the gesture did not.
        rebase: (pointers, time) => {
          const next = centroid(pointers)
          last = { x: next.x, y: next.y, time }
          state.numberActiveTouches = pointers.size
        },
        move: (pointers, time) => {
          const next = centroid(pointers)
          if (last !== null) {
            const dt = time - last.time
            state.dx += next.x - last.x
            state.dy += next.y - last.y
            state.vx = dt > 0 ? (next.x - last.x) / dt : 0
            state.vy = dt > 0 ? (next.y - last.y) / dt : 0
          }
          state.moveX = next.x
          state.moveY = next.y
          // The name matches the field of React Native's gesture state.
          // oxlint-disable-next-line no-underscore-dangle
          state._accountsForMovesUpTo = time
          last = { x: next.x, y: next.y, time }
        },
        grant: (pointers, time) => {
          const point = centroid(pointers)
          state.x0 = point.x
          state.y0 = point.y
          state.dx = 0
          state.dy = 0
          state.vx = 0
          state.vy = 0
          last = { x: point.x, y: point.y, time }
        },
        finish: () => {
          last = null
        },
      },
    )
    return {
      panHandlers,
      // No interaction manager on the web.
      getInteractionHandle: () => null,
    }
  },
}

// For tests.
export const resetPanResponder = (): void => {
  resetResponders()
}
