import { afterEach, describe, expect, test, vi } from 'vitest'

import { DeviceEventEmitter } from '../DeviceEventEmitter'
import { NativeEventEmitter } from './index'

afterEach(() => {
  DeviceEventEmitter.removeAllListeners()
})

describe('NativeEventEmitter', () => {
  test('takes a module object, as @expo/log-box gives it, and shares the device emitter', () => {
    const emitter = new NativeEventEmitter({ addListener() {}, removeListeners() {} })
    const listener = vi.fn()
    const subscription = emitter.addListener('change', listener)

    DeviceEventEmitter.emit('change', 'from the device emitter')
    emitter.emit('change', 'from this emitter')
    expect(listener.mock.calls).toEqual([['from the device emitter'], ['from this emitter']])
    expect(emitter.listenerCount('change')).toBe(1)

    subscription.remove()
    expect(emitter.listenerCount('change')).toBe(0)
  })

  test('types the arguments of each event from its type parameter', () => {
    const emitter = new NativeEventEmitter<{ change: [value: string] }>()
    const values: string[] = []
    emitter.addListener('change', (value) => values.push(value))
    emitter.emit('change', 'typed')
    // @ts-expect-error The map has no `other` event.
    emitter.emit('other')
    expect(values).toEqual(['typed'])
  })

  test('removeAllListeners needs a type', () => {
    const emitter = new NativeEventEmitter()
    emitter.addListener('change', vi.fn())
    expect(() => emitter.removeAllListeners()).toThrow('requires a non-null argument')
    emitter.removeAllListeners('change')
    expect(emitter.listenerCount('change')).toBe(0)
  })
})
