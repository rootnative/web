import { describe, expect, test } from 'vitest'

import { PlatformColor } from './index'

describe('PlatformColor', () => {
  test('returns the first name that is a CSS system color, as it is', () => {
    expect(PlatformColor('canvastext')).toBe('canvastext')
    expect(PlatformColor('label', 'CanvasText', 'linktext')).toBe('CanvasText')
    expect(PlatformColor('accentcolor')).toBe('accentcolor')
  })

  test('a native name is no CSS color: undefined, or the fallback', () => {
    expect(PlatformColor('systemBlue')).toBeUndefined()
    expect(PlatformColor('?android:attr/textColor')).toBeUndefined()
    expect(PlatformColor('systemBlue', { fallback: 'red' })).toBe('red')
    expect(PlatformColor('systemBlue', { fallback: 'var(--brand)' })).toBe('var(--brand)')
  })

  test('takes the fallback only from the last argument, and only a color', () => {
    expect(PlatformColor('systemBlue', { fallback: 'not-a-color' })).toBeUndefined()
    expect(PlatformColor({ fallback: 'red' } as never, 'systemBlue')).toBeUndefined()
    expect(PlatformColor('highlight', { fallback: 'red' })).toBe('highlight')
  })
})
