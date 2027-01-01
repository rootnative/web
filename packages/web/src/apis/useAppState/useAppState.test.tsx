import { act } from 'react'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'

import { cleanup, render } from '../../test/render'
import { resetAppState } from '../AppState'
import { useAppState } from './index'

// Headless engines don't agree on the visibility of the test page, so each test sets it.
const setVisibility = (state: DocumentVisibilityState): void => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
}

const changeVisibility = (state: DocumentVisibilityState): void => {
  setVisibility(state)
  document.dispatchEvent(new Event('visibilitychange'))
}

function State(): React.ReactElement {
  return <span>{useAppState()}</span>
}

describe('useAppState', () => {
  beforeEach(() => {
    resetAppState()
    setVisibility('visible')
  })
  afterEach(() => {
    cleanup()
    resetAppState()
    Reflect.deleteProperty(document, 'visibilityState')
  })

  test('returns the current state', () => {
    setVisibility('hidden')
    const { container } = render(<State />)
    expect(container.textContent).toBe('background')
  })

  test('updates when the page is hidden and shown', () => {
    const { container } = render(<State />)
    expect(container.textContent).toBe('active')
    act(() => changeVisibility('hidden'))
    expect(container.textContent).toBe('background')
    act(() => changeVisibility('visible'))
    expect(container.textContent).toBe('active')
  })

  test('updates when the page unloads', () => {
    const { container } = render(<State />)
    act(() => {
      window.dispatchEvent(new Event('pagehide'))
    })
    expect(container.textContent).toBe('background')
  })
})
