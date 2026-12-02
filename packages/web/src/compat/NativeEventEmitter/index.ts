import type { EventSubscription } from '../../events/types'
import { DeviceEventEmitter } from '../DeviceEventEmitter'

// React Native types the arguments of an event as `any` by default, so a listener can declare its
// own types.
// oxlint-disable-next-line typescript/no-explicit-any
type DefaultEventMap = Readonly<Record<string, ReadonlyArray<any>>>
type EventMap = Readonly<Record<string, ReadonlyArray<unknown>>>
type AnyListener = (...args: ReadonlyArray<unknown>) => unknown

type NativeModule = {
  addListener(eventType: string): void
  removeListeners(count: number): void
}

/**
 * Compat export. React Native's `NativeEventEmitter`, as react-native-web has it. The listeners go
 * on the shared `DeviceEventEmitter`. A browser has no native side, so the module of the
 * constructor has no use, and only JavaScript emits events.
 */
export class NativeEventEmitter<TEventToArgsMap extends EventMap = DefaultEventMap> {
  // The parameter keeps the constructor type of React Native.
  // oxlint-disable-next-line no-useless-constructor
  constructor(_nativeModule?: NativeModule | null) {}

  addListener<TEvent extends keyof TEventToArgsMap>(
    eventType: TEvent,
    listener: (...args: TEventToArgsMap[TEvent]) => unknown,
    context?: unknown,
  ): EventSubscription {
    return DeviceEventEmitter.addListener(eventType as string, listener as AnyListener, context)
  }

  emit<TEvent extends keyof TEventToArgsMap>(
    eventType: TEvent,
    ...args: TEventToArgsMap[TEvent]
  ): void {
    DeviceEventEmitter.emit(eventType as string, ...args)
  }

  removeAllListeners<TEvent extends keyof TEventToArgsMap>(eventType?: TEvent | null): void {
    if (eventType === undefined || eventType === null) {
      throw new Error('`NativeEventEmitter.removeAllListener()` requires a non-null argument.')
    }
    DeviceEventEmitter.removeAllListeners(eventType as string)
  }

  listenerCount<TEvent extends keyof TEventToArgsMap>(eventType: TEvent): number {
    return DeviceEventEmitter.listenerCount(eventType as string)
  }
}
