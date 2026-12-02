import type { EventSubscription } from '../../events/types'

// React Native types the arguments of an event as `any`, so a listener can declare its own types.
// oxlint-disable-next-line typescript/no-explicit-any
type EventArgs = any[]
// React Native's names of events are the keys of a record: strings and numbers.
type EventType = string | number
type Listener = (...args: EventArgs) => unknown
type Registration = EventSubscription & { context: unknown; listener: Listener }

type DeviceEventEmitterStatic = {
  addListener(eventType: EventType, listener: Listener, context?: unknown): EventSubscription
  emit(eventType: EventType, ...args: EventArgs): void
  removeAllListeners(eventType?: EventType | null): void
  listenerCount(eventType: EventType): number
}

class EventEmitter implements DeviceEventEmitterStatic {
  #registry = new Map<EventType, Set<Registration>>()

  addListener(eventType: EventType, listener: Listener, context?: unknown): EventSubscription {
    if (typeof listener !== 'function') {
      throw new TypeError('EventEmitter.addListener(...): 2nd argument must be a function.')
    }
    let listeners = this.#registry.get(eventType)
    if (listeners === undefined) {
      listeners = new Set()
      this.#registry.set(eventType, listeners)
    }
    const registration: Registration = {
      context,
      listener,
      remove: () => {
        listeners.delete(registration)
      },
    }
    listeners.add(registration)
    return registration
  }

  // A listener that an earlier listener removes during the same emit still runs, as in React
  // Native: the emit works on a copy of the list.
  emit(eventType: EventType, ...args: EventArgs): void {
    const listeners = this.#registry.get(eventType)
    if (listeners === undefined) return
    for (const { context, listener } of Array.from(listeners)) listener.apply(context, args)
  }

  removeAllListeners(eventType?: EventType | null): void {
    if (eventType === undefined || eventType === null) this.#registry.clear()
    else this.#registry.delete(eventType)
  }

  listenerCount(eventType: EventType): number {
    return this.#registry.get(eventType)?.size ?? 0
  }
}

/**
 * Compat export. React Native's shared emitter of events by name. Each `NativeEventEmitter` puts
 * its listeners on it, as in React Native and react-native-web. A browser has no native side, so
 * only JavaScript emits events on it.
 */
export const DeviceEventEmitter: DeviceEventEmitterStatic = new EventEmitter()
