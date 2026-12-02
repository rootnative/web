import { describe, expect, test } from 'vitest'

import { LogBox } from './index'

describe('LogBox', () => {
  test('each method does nothing', () => {
    expect(LogBox.ignoreLogs(['a warning', /a pattern/])).toBeUndefined()
    expect(LogBox.ignoreAllLogs()).toBeUndefined()
    expect(LogBox.install()).toBeUndefined()
    expect(LogBox.uninstall()).toBeUndefined()
  })
})
