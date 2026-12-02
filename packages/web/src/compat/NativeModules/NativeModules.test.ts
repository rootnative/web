import { describe, expect, test } from 'vitest'

import { UIManager } from '../UIManager'
import { NativeModules } from './index'

describe('NativeModules', () => {
  test('has no native module, so a lookup such as EXDevLauncher is undefined', () => {
    expect(NativeModules.EXDevLauncher).toBeUndefined()
    expect(NativeModules.UIManager).toBe(UIManager)
  })
})
