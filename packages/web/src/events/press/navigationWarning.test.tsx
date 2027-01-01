import { act } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi, type MockInstance } from 'vitest'
import { userEvent } from 'vitest/browser'

import { Pressable } from '../../components/Pressable'
import { Text } from '../../components/Text'
import { TouchableHighlight } from '../../components/TouchableHighlight'
import { TouchableOpacity } from '../../components/TouchableOpacity'
import { TouchableWithoutFeedback } from '../../components/TouchableWithoutFeedback'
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

const open = (): void => {}

const message = (): string => String(warn.mock.calls[0]?.[0])

describe('a press that navigates with no href', () => {
  test('warns with the target and how to fix it', () => {
    render(<Pressable testID="row" onPress={push('/items/42')} />)
    press()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(message()).toContain('A press navigated to /items/42')
    expect(message()).toContain('Add href="/items/42"')
    expect(message()).toContain('role="button"')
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

describe('the role link with no href', () => {
  test.each([
    [
      'Pressable',
      <Pressable key="p" role="link" onPress={open}>
        <View>
          <Text>Privacy policy</Text>
        </View>
      </Pressable>,
    ],
    [
      'Text',
      <Text key="t" role="link" onPress={open}>
        Privacy policy
      </Text>,
    ],
    [
      'TouchableOpacity',
      <TouchableOpacity key="o" role="link" onPress={open}>
        <Text>Privacy policy</Text>
      </TouchableOpacity>,
    ],
    [
      'TouchableHighlight',
      <TouchableHighlight key="h" role="link" onPress={open}>
        <Text>Privacy policy</Text>
      </TouchableHighlight>,
    ],
    [
      'TouchableWithoutFeedback',
      <TouchableWithoutFeedback key="w" onPress={open}>
        <View role="link">
          <Text>Privacy policy</Text>
        </View>
      </TouchableWithoutFeedback>,
    ],
    [
      'accessibilityRole',
      <Pressable key="a" accessibilityRole="link" onPress={open}>
        <Text>Privacy policy</Text>
      </Pressable>,
    ],
  ])('warns before a press, and names the element: %s', (_name, element) => {
    render(element)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(message()).toContain('"Privacy policy" has role="link"')
    expect(message()).toContain('role="button"')
  })

  test('names the element by its label first, and works with no name', () => {
    render(
      <Pressable role="link" aria-label="Terms" onPress={open}>
        <Text>Open</Text>
      </Pressable>,
    )
    expect(message()).toContain('"Terms" has role="link"')
    resetWarnings()
    warn.mockClear()
    render(<Pressable role="link" onPress={open} />)
    expect(message()).toContain('An element has role="link"')
  })

  test('warns one time for many elements', () => {
    render(
      <>
        {['a', 'b', 'c'].map((name) => (
          <Text key={name} role="link" onPress={open}>
            {name}
          </Text>
        ))}
      </>,
    )
    expect(warn).toHaveBeenCalledTimes(1)
  })

  test.each([
    ['an href', <Pressable key="1" role="link" href="/a" onPress={open} />],
    ['no onPress', <Pressable key="2" role="link" />],
    ['another role', <Pressable key="3" role="button" onPress={open} />],
    ['no role', <Pressable key="4" onPress={open} />],
    ['the default role of a pressable Text', <Text key="5" onPress={open} />],
    ['accessible={false}', <Pressable key="6" role="link" accessible={false} onPress={open} />],
  ])('does not warn with %s', (_name, element) => {
    render(element)
    expect(warn).not.toHaveBeenCalled()
  })

  test('does not warn in production', () => {
    vi.mocked(isProductionEnv).mockReturnValue(true)
    render(<Pressable role="link" onPress={open} />)
    vi.mocked(isProductionEnv).mockReset()
    expect(warn).not.toHaveBeenCalled()
  })
})
