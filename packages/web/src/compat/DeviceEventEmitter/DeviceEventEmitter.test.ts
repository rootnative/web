import { afterEach, describe, expect, test, vi } from 'vitest'

import { DeviceEventEmitter } from './index'

afterEach(() => {
  DeviceEventEmitter.removeAllListeners()
})

describe('DeviceEventEmitter', () => {
  test('calls each listener of a type with the arguments and the context', () => {
    const context = { name: 'context' }
    const first = vi.fn()
    const second = vi.fn(function (this: unknown) {
      return this
    })
    DeviceEventEmitter.addListener('ping', first)
    DeviceEventEmitter.addListener('ping', second, context)
    DeviceEventEmitter.addListener('other', first)

    DeviceEventEmitter.emit('ping', 1, 'two')

    expect(first).toHaveBeenCalledExactlyOnceWith(1, 'two')
    expect(second).toHaveBeenCalledExactlyOnceWith(1, 'two')
    expect(second.mock.results[0]?.value).toBe(context)
  })

  test('remove, listenerCount, and removeAllListeners', () => {
    const listener = vi.fn()
    const subscription = DeviceEventEmitter.addListener('ping', listener)
    DeviceEventEmitter.addListener('ping', listener)
    DeviceEventEmitter.addListener('other', listener)
    expect(DeviceEventEmitter.listenerCount('ping')).toBe(2)

    subscription.remove()
    expect(DeviceEventEmitter.listenerCount('ping')).toBe(1)
    DeviceEventEmitter.removeAllListeners('ping')
    expect(DeviceEventEmitter.listenerCount('ping')).toBe(0)
    expect(DeviceEventEmitter.listenerCount('other')).toBe(1)
    DeviceEventEmitter.removeAllListeners()
    expect(DeviceEventEmitter.listenerCount('other')).toBe(0)
  })

  test('a listener that an earlier one removes during an emit still runs', () => {
    const later = vi.fn()
    let laterSubscription: { remove: () => void } | undefined
    DeviceEventEmitter.addListener('ping', () => laterSubscription?.remove())
    laterSubscription = DeviceEventEmitter.addListener('ping', later)

    DeviceEventEmitter.emit('ping')
    DeviceEventEmitter.emit('ping')

    expect(later).toHaveBeenCalledOnce()
  })

  test('throws for a listener that is not a function', () => {
    // @ts-expect-error A listener from JavaScript can be any value.
    expect(() => DeviceEventEmitter.addListener('ping', 'not a function')).toThrow(
      '2nd argument must be a function',
    )
  })
})
