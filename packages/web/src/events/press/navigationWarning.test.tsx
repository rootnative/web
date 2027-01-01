import { act } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest'
import { userEvent } from 'vitest/browser'

import { Pressable } from '../../components/Pressable'
import { Text } from '../../components/Text'
import { View } from '../../components/View'
import { cleanup, render } from '../../test/render'
import { isProductionEnv } from '../../utils/env'
import { resetWarnings } from '../../utils/warn'

vi.mock(import('../../utils/env'), { spy: true })

let warn: MockInstance<typeof console.warn>
let start: string

beforeEach(() => {
  // Ends the watch of the test before.
  window.dispatchEvent(new KeyboardEvent('keydown'))
  resetWarnings()
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  start = location.href
})

afterEach(() => {
  vi.useRealTimers()
  cleanup()
  warn.mockRestore()
  history.replaceState(null, '', start)
})

const byTestId = (id: string): HTMLElement =>
  document.querySelector(`[data-testid="${id}"]`) as HTMLElement

const press = (id = 'row'): void => act(() => byTestId(id).click())

const push = (path: string) => (): void => history.pushState(null, '', path)

describe('a press that navigates with no href', () => {
  test('warns with the target and how to fix it', () => {
    render(<Pressable testID="row" onPress={push('/items/42')} />)
    press()
    expect(warn).toHaveBeenCalledTimes(1)
    const message = String(warn.mock.calls[0]?.[0])
    expect(message).toContain('A press navigated to /items/42')
    expect(message).toContain('Add href="/items/42"')
    expect(message).toContain('role="button"')
  })

  test('warns for a mouse click and for a key', async () => {
    let next = 0
    render(
      <Pressable
        testID="row"
        style={{ width: 50, height: 50 }}
        onPress={() => push(`/items/${(next += 1)}`)()}
      />,
    )
    await act(() => userEvent.click(byTestId('row')))
    expect(warn).toHaveBeenCalledTimes(1)
    byTestId('row').focus()
    await act(() => userEvent.keyboard('{Enter}'))
    expect(warn).toHaveBeenCalledTimes(2)
  })

  test('warns when the router changes the URL after onPress returns', async () => {
    render(<Pressable testID="row" onPress={() => setTimeout(push('/later'), 50)} />)
    press()
    expect(warn).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(1))
  })

  test('warns for a replace, and for a pressable Text', () => {
    render(
      <Text testID="row" onPress={() => history.replaceState(null, '', '/replaced')}>
        Open
      </Text>,
    )
    press()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  test('warns one time for each target', () => {
    render(
      <>
        <Pressable testID="a" onPress={push('/a')} />
        <Pressable testID="b" onPress={push('/b')} />
      </>,
    )
    press('a')
    press('b')
    press('a')
    expect(warn).toHaveBeenCalledTimes(2)
  })
})

describe('no warning', () => {
  test('with an href', () => {
    render(
      <Pressable
        testID="row"
        href="/items/42"
        onPress={(event) => {
          event.preventDefault()
          push('/items/42')()
        }}
      />,
    )
    press()
    expect(warn).not.toHaveBeenCalled()
  })

  test('inside an element with an href', () => {
    render(
      <View href="/items/42">
        <Pressable
          testID="row"
          onPress={(event) => {
            event.preventDefault()
            push('/items/42')()
          }}
        />
      </View>,
    )
    press()
    expect(warn).not.toHaveBeenCalled()
  })

  test.each(['button', 'tab', 'menuitem'] as const)('with the role %s', (role) => {
    render(<Pressable testID="row" role={role} onPress={push('/items/42')} />)
    press()
    expect(warn).not.toHaveBeenCalled()
  })

  test('when only the query or the hash changes', () => {
    render(<Pressable testID="row" onPress={push('?filter=new#top')} />)
    press()
    expect(warn).not.toHaveBeenCalled()
  })

  test('when the press goes back', async () => {
    push('/from-here')()
    render(<Pressable testID="row" onPress={() => history.back()} />)
    press()
    await vi.waitFor(() => expect(location.pathname).not.toBe('/from-here'))
    expect(warn).not.toHaveBeenCalled()
  })

  test('when the next press or key comes before the URL changes', () => {
    render(<Pressable testID="row" onPress={() => {}} />)
    for (const event of [new PointerEvent('pointerdown'), new KeyboardEvent('keydown')]) {
      press()
      window.dispatchEvent(event)
      push('/other')()
      history.replaceState(null, '', start)
    }
    expect(warn).not.toHaveBeenCalled()
  })

  test('when the URL changes more than a second later', () => {
    vi.useFakeTimers()
    render(<Pressable testID="row" onPress={() => {}} />)
    press()
    vi.advanceTimersByTime(1000)
    push('/other')()
    expect(warn).not.toHaveBeenCalled()
  })

  test('in production', () => {
    vi.mocked(isProductionEnv).mockReturnValue(true)
    render(<Pressable testID="row" onPress={push('/items/42')} />)
    press()
    vi.mocked(isProductionEnv).mockReset()
    expect(warn).not.toHaveBeenCalled()
  })

  test('in a browser with no Navigation API', () => {
    vi.stubGlobal('navigation', undefined)
    render(<Pressable testID="row" onPress={push('/items/42')} />)
    press()
    vi.unstubAllGlobals()
    expect(warn).not.toHaveBeenCalled()
  })
})
