import { act, createRef } from 'react'
import { afterEach, describe, expect, onTestFinished, test, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { LONGHAND_PRECEDENCE } from '../../style/registry'
import { cleanup, render } from '../../test/render'
import { Pressable } from '../Pressable'
import { View } from '../View'
import { Text, TextAncestorContext } from './index'
import type { HostInstance } from '../View/types'
import type { TextLayoutEvent, TextLayoutLine, TextProps } from './types'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const first = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement

const widthOf = (element: Element | null | undefined): number =>
  (element as HTMLElement).getBoundingClientRect().width

const byTestId = (id: string): HTMLElement =>
  document.querySelector(`[data-testid="${id}"]`) as HTMLElement

const touch = (element: Element, type: string): void => {
  const rect = element.getBoundingClientRect()
  act(() => {
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        clientX: rect.left + 2,
        clientY: rect.top + 2,
      }),
    )
  })
}

const user = async (action: () => Promise<void>): Promise<void> => {
  await act(action)
}

const renderBoth = (props: TextProps = {}): string[] => {
  const calls: string[] = []
  render(
    <Text
      testID="t"
      onClick={(event) => {
        event.preventDefault()
        calls.push('click')
      }}
      onPress={() => calls.push('press')}
      {...props}
    >
      Hello
    </Text>,
  )
  return calls
}

describe('Text', () => {
  test('renders a div with the native reset', () => {
    const { container } = render(<Text>Hello</Text>)
    const element = first(container)
    expect(element.tagName).toBe('DIV')
    expect(element.textContent).toBe('Hello')
    const computed = getComputedStyle(element)
    expect(computed.display).toBe('inline')
    expect(computed.fontSize).toBe('14px')
    expect(computed.color).toBe('rgb(0, 0, 0)')
    expect(computed.whiteSpace).toBe('pre-wrap')
    expect(computed.fontFamily).toContain('system-ui')
  })

  test('is a block-level flex item inside a View', () => {
    const { container } = render(
      <View>
        <Text>Hello</Text>
      </View>,
    )
    const text = first(container).firstElementChild as HTMLElement
    expect(getComputedStyle(text).display).toBe('block')
  })

  test('sibling Texts are divs, and a nested Text is a span', () => {
    const { container } = render(
      <View style={{ flexDirection: 'row' }}>
        <Text>Start</Text>
        <Text>
          End <Text>bold</Text>
        </Text>
      </View>,
    )
    const [start, end] = Array.from(first(container).children)
    expect(start?.tagName).toBe('DIV')
    expect(end?.tagName).toBe('DIV')
    expect(end?.firstElementChild?.tagName).toBe('SPAN')
  })

  test('a nested Text inherits from its parent', () => {
    const { container } = render(
      <Text style={{ color: 'red', fontSize: 20, textDecorationLine: 'underline' }}>
        a<Text>b</Text>
        <Text style={{ fontSize: 10 }}>c</Text>
      </Text>,
    )
    const [b, c] = Array.from(first(container).children) as HTMLElement[]
    expect(b?.tagName).toBe('SPAN')
    expect(getComputedStyle(b as Element).color).toBe('rgb(255, 0, 0)')
    expect(getComputedStyle(b as Element).fontSize).toBe('20px')
    expect(getComputedStyle(b as Element).textDecorationLine).toBe('underline')
    expect(getComputedStyle(c as Element).fontSize).toBe('10px')
  })

  test('a nested Text gets none of the defaults of a root Text', () => {
    const { container } = render(
      <Text>
        a<Text>b</Text>
      </Text>,
    )
    const computed = getComputedStyle(first(container).firstElementChild as Element)
    expect(computed.position).toBe('static')
    expect(computed.boxSizing).toBe('content-box')
    expect(computed.borderTopStyle).toBe('none')
  })

  test('a nested Text inherits also when the context says it is a root, as in a server component', () => {
    const { container } = render(
      <Text style={{ color: 'red', fontSize: 20 }}>
        a
        <TextAncestorContext value={false}>
          <Text>b</Text>
        </TextAncestorContext>
      </Text>,
    )
    const computed = getComputedStyle(first(container).firstElementChild as Element)
    expect(computed.color).toBe('rgb(255, 0, 0)')
    expect(computed.fontSize).toBe('20px')
  })

  test('a Text in a View in a Text starts from the defaults of a root Text, as on native', () => {
    const { container } = render(
      <Text style={{ color: 'red', fontSize: 20 }}>
        a
        <View>
          <Text>b</Text>
        </View>
      </Text>,
    )
    const view = first(container).firstElementChild as HTMLElement
    const computed = getComputedStyle(view.firstElementChild as Element)
    expect(computed.color).toBe('rgb(0, 0, 0)')
    expect(computed.fontSize).toBe('14px')
  })

  describe('numberOfLines', () => {
    test('one line truncates with an ellipsis', () => {
      const { container } = render(<Text numberOfLines={1}>Hello</Text>)
      const computed = getComputedStyle(first(container))
      expect(computed.whiteSpace).toBe('nowrap')
      expect(computed.overflow).toBe('hidden')
      expect(computed.textOverflow).toBe('ellipsis')
    })

    test('more lines clamp to that many lines', () => {
      const { container } = render(
        <View style={{ width: 60 }}>
          <Text numberOfLines={2} style={{ lineHeight: 20 }}>
            one two three four five six seven eight nine ten
          </Text>
        </View>,
      )
      const text = first(container).firstElementChild as HTMLElement
      const computed = getComputedStyle(text)
      expect(computed.webkitLineClamp).toBe('2')
      expect(computed.overflow).toBe('hidden')
      expect(text.clientHeight).toBe(40)
      expect(text.scrollHeight).toBeGreaterThan(40)
    })

    test('clip removes the ellipsis', () => {
      const { container } = render(
        <Text numberOfLines={1} ellipsizeMode="clip">
          Hello
        </Text>,
      )
      expect(getComputedStyle(first(container)).textOverflow).toBe('clip')
    })

    test('truncates a long line in a narrow parent', () => {
      const { container } = render(
        <View style={{ width: 40 }}>
          <Text numberOfLines={1}>A very long line of text that cannot fit</Text>
        </View>,
      )
      const text = first(container).firstElementChild as HTMLElement
      expect(text.scrollWidth).toBeGreaterThan(text.clientWidth)
    })

    // Yoga measures a Text at most as wide as its parent, so it truncates also when it can't shrink.
    test('truncates a long line in a narrow row with flexShrink 0, as native does', () => {
      const { container } = render(
        <View style={{ width: 40, flexDirection: 'row' }}>
          <Text numberOfLines={1} style={{ flexShrink: 0 }}>
            A very long line of text that cannot fit
          </Text>
        </View>,
      )
      const text = first(container).firstElementChild as HTMLElement
      expect(text.getBoundingClientRect().width).toBe(40)
      expect(text.scrollWidth).toBeGreaterThan(text.clientWidth)
    })

    test('a clamped Text is no wider than its parent and keeps words whole on one line', () => {
      const { container } = render(
        <>
          <Text numberOfLines={1}>One</Text>
          <Text numberOfLines={2}>Two</Text>
        </>,
      )
      const [one, two] = Array.from(container.children).map((el) => getComputedStyle(el))
      expect(one?.maxWidth).toBe('100%')
      expect(one?.overflowWrap).toBe('normal')
      expect(two?.maxWidth).toBe('100%')
      expect(two?.overflowWrap).toBe('break-word')
    })
  })

  // In a row, Yoga gives a Text `flexShrink: 0` and a minimum size of 0, and measures it at most
  // as wide as its parent. The numbers are the ones of Yoga 0.88.2 for a 300 px row.
  describe('in a row', () => {
    const words = 'word '.repeat(60).trim()
    const icon = { width: 40, height: 24 }
    const row = { width: 300, flexDirection: 'row' as const }

    test('a long text alone wraps at the width of the row', () => {
      const { container } = render(
        <View style={row}>
          <Text>{words}</Text>
        </View>,
      )
      const text = first(container).firstElementChild as HTMLElement
      expect(widthOf(text)).toBe(300)
      expect(text.getBoundingClientRect().height).toBeGreaterThan(40)
    })

    test('next to an icon, the text keeps its width, and the row overflows', () => {
      const { container } = render(
        <View style={row}>
          <View style={icon} />
          <Text>{words}</Text>
        </View>,
      )
      const parent = first(container)
      const text = parent.lastElementChild
      expect(widthOf(text)).toBe(300)
      expect(parent.scrollWidth).toBe(340)
    })

    test('flexShrink: 1 lets the text shrink to the space that is left', () => {
      const { container } = render(
        <View style={row}>
          <View style={icon} />
          <Text style={{ flexShrink: 1 }}>{words}</Text>
        </View>,
      )
      expect(widthOf(first(container).lastElementChild)).toBe(260)
    })

    // Yoga keeps 500 here. The web stops at the width of the parent.
    test('an explicit width wider than the row stops at the row', () => {
      const { container } = render(
        <View style={row}>
          <Text style={{ width: 500 }}>Wide</Text>
        </View>,
      )
      expect(widthOf(first(container).firstElementChild)).toBe(300)
    })

    test('a nested Text gets none of it', () => {
      const { container } = render(
        <Text>
          Outer <Text>inner</Text>
        </Text>,
      )
      const inner = first(container).firstElementChild as HTMLElement
      expect(getComputedStyle(inner).maxWidth).toBe('none')
      expect(getComputedStyle(first(container)).flexShrink).toBe('0')
    })
  })

  describe('selection', () => {
    test('is selectable by default', () => {
      const { container } = render(<Text>Hello</Text>)
      expect(getComputedStyle(first(container)).userSelect).toBe('auto')
    })

    test('selectable false disables selection', () => {
      const { container } = render(<Text selectable={false}>Hello</Text>)
      expect(getComputedStyle(first(container)).userSelect).toBe('none')
    })

    test('selectionColor adds a ::selection rule', () => {
      const { container } = render(<Text selectionColor="red">Hello</Text>)
      const className = Array.from(first(container).classList).find((c) => c.startsWith('rn-sel-'))
      expect(className).toBeDefined()
      const rules = Array.from(
        document.querySelectorAll<HTMLStyleElement>(
          `style[data-precedence="${LONGHAND_PRECEDENCE}"]`,
        ),
      ).flatMap((element) => Array.from(element.sheet?.cssRules ?? []).map((r) => r.cssText))
      expect(rules).toContain(`.${className}::selection { background-color: rgb(255, 0, 0); }`)
    })

    test('two custom properties as selection colors get two classes', () => {
      const { container } = render(
        <>
          <Text selectionColor="var(--a-1)">One</Text>
          <Text selectionColor="var(--a1)">Two</Text>
        </>,
      )
      const classes = Array.from(container.children).map((element) =>
        Array.from(element.classList).find((c) => c.startsWith('rn-sel-')),
      )
      expect(classes[0]).toBeDefined()
      expect(classes[0]).not.toBe(classes[1])
    })
  })

  describe('press', () => {
    test('a pressable Text shows the pointer, unless it is disabled', () => {
      const { container } = render(
        <>
          <Text>Plain</Text>
          <Text onPress={() => {}}>Pressable</Text>
          <Text onLongPress={() => {}}>Long press</Text>
          <Text onPress={() => {}} disabled>
            Disabled
          </Text>
          <Text onPress={() => {}} style={{ cursor: 'auto' }}>
            Own cursor
          </Text>
        </>,
      )
      const cursors = Array.from(container.children).map((el) => getComputedStyle(el).cursor)
      expect(cursors).toEqual(['auto', 'pointer', 'pointer', 'auto', 'auto'])
    })

    test('onPress runs on a click with no pointer press', () => {
      const onPress = vi.fn()
      const { container } = render(<Text onPress={onPress}>Hello</Text>)
      first(container).click()
      expect(onPress).toHaveBeenCalledTimes(1)
    })

    test('a pointer press calls onPressIn, onPress, and onPressOut once', async () => {
      const onPressIn = vi.fn()
      const onPress = vi.fn()
      const onPressOut = vi.fn()
      render(
        <Text testID="t" onPressIn={onPressIn} onPress={onPress} onPressOut={onPressOut}>
          Hello
        </Text>,
      )
      await user(() => userEvent.click(byTestId('t')))
      await vi.waitFor(() => expect(onPressOut).toHaveBeenCalledTimes(1))
      expect(onPressIn).toHaveBeenCalledTimes(1)
      expect(onPress).toHaveBeenCalledTimes(1)
    })

    test('onLongPress runs after 500 ms, and onPress then does not', () => {
      const onLongPress = vi.fn()
      const onPress = vi.fn()
      render(
        <Text testID="t" onLongPress={onLongPress} onPress={onPress}>
          Hello
        </Text>,
      )
      vi.useFakeTimers()
      touch(byTestId('t'), 'pointerdown')
      act(() => vi.advanceTimersByTime(499))
      expect(onLongPress).not.toHaveBeenCalled()
      act(() => vi.advanceTimersByTime(1))
      expect(onLongPress).toHaveBeenCalledTimes(1)
      touch(byTestId('t'), 'pointerup')
      expect(onPress).not.toHaveBeenCalled()
    })

    test('onPressIn alone does not make a Text pressable', async () => {
      const onPressIn = vi.fn()
      render(
        <Text testID="t" onPressIn={onPressIn}>
          Hello
        </Text>,
      )
      const element = byTestId('t')
      await user(() => userEvent.click(element))
      expect(onPressIn).not.toHaveBeenCalled()
      expect(element.hasAttribute('role')).toBe(false)
      expect(element.hasAttribute('tabindex')).toBe(false)
    })

    test('a pressable Text is a link that the keyboard can press', async () => {
      const onPress = vi.fn()
      render(
        <Text testID="t" onPress={onPress}>
          Hello
        </Text>,
      )
      const element = byTestId('t')
      expect(element.tagName).toBe('DIV')
      expect(element.getAttribute('role')).toBe('link')
      expect(element.tabIndex).toBe(0)
      act(() => element.focus())
      await user(() => userEvent.keyboard('{Enter}'))
      expect(onPress).toHaveBeenCalledTimes(1)
    })

    test('a role or an href keeps its own element', () => {
      render(
        <>
          <Text testID="button" role="button" onPress={() => {}}>
            Save
          </Text>
          <Text testID="link" href="/a" onPress={() => {}}>
            About
          </Text>
        </>,
      )
      expect(byTestId('button').tagName).toBe('BUTTON')
      expect(byTestId('button').getAttribute('role')).toBe('button')
      expect(byTestId('link').tagName).toBe('A')
      expect(byTestId('link').hasAttribute('tabindex')).toBe(false)
    })

    test('disabled: aria-disabled, no link role, and no press', async () => {
      const onPress = vi.fn()
      render(
        <Text testID="t" onPress={onPress} disabled>
          Hello
        </Text>,
      )
      const element = byTestId('t')
      await user(() => userEvent.click(element))
      expect(onPress).not.toHaveBeenCalled()
      expect(element.getAttribute('aria-disabled')).toBe('true')
      expect(element.hasAttribute('role')).toBe(false)
      expect(element.hasAttribute('tabindex')).toBe(false)
    })

    test('a disabled Text leaves the press to its parent', async () => {
      const parent = vi.fn()
      const child = vi.fn()
      render(
        <Pressable onPress={parent}>
          <Text testID="t" onPress={child} disabled>
            Hello
          </Text>
        </Pressable>,
      )
      await user(() => userEvent.click(byTestId('t')))
      expect(child).not.toHaveBeenCalled()
      expect(parent).toHaveBeenCalledTimes(1)
    })

    test.each([
      ['aria-disabled', { 'aria-disabled': true }],
      ['accessibilityState.disabled', { accessibilityState: { disabled: true } }],
    ] as const)('%s stops onPress and onLongPress', async (_name, props) => {
      const onPress = vi.fn()
      const onLongPress = vi.fn()
      render(
        <Text testID="t" onPress={onPress} onLongPress={onLongPress} {...props}>
          Hello
        </Text>,
      )
      const element = byTestId('t')
      expect(element.getAttribute('aria-disabled')).toBe('true')
      expect(element.hasAttribute('role')).toBe(false)
      expect(element.hasAttribute('tabindex')).toBe(false)
      expect(getComputedStyle(element).cursor).toBe('auto')
      await user(() => userEvent.click(element))
      expect(onPress).not.toHaveBeenCalled()

      vi.useFakeTimers()
      touch(element, 'pointerdown')
      act(() => vi.advanceTimersByTime(500))
      touch(element, 'pointerup')
      expect(onLongPress).not.toHaveBeenCalled()
      vi.useRealTimers()

      cleanup()
      const parent = vi.fn()
      render(
        <Pressable onPress={parent}>
          <Text testID="t" onPress={onPress} {...props}>
            Hello
          </Text>
        </Pressable>,
      )
      await user(() => userEvent.click(byTestId('t')))
      expect(onPress).not.toHaveBeenCalled()
      expect(parent).toHaveBeenCalledTimes(1)
    })

    test.each([
      ['disabled false over aria-disabled true', { disabled: false, 'aria-disabled': true }, true],
      [
        'disabled false over accessibilityState disabled true',
        { disabled: false, accessibilityState: { disabled: true } },
        true,
      ],
      ['disabled true over aria-disabled false', { disabled: true, 'aria-disabled': false }, false],
      [
        'disabled true over accessibilityState disabled false',
        { disabled: true, accessibilityState: { disabled: false } },
        false,
      ],
      [
        'aria-disabled false over accessibilityState disabled true',
        { 'aria-disabled': false, accessibilityState: { disabled: true } },
        true,
      ],
      [
        'aria-disabled true over accessibilityState disabled false',
        { 'aria-disabled': true, accessibilityState: { disabled: false } },
        false,
      ],
    ] as const)('precedence: %s', async (_name, props, presses) => {
      const onPress = vi.fn()
      render(
        <Text testID="t" onPress={onPress} {...props}>
          Hello
        </Text>,
      )
      const element = byTestId('t')
      expect(element.getAttribute('aria-disabled')).toBe(presses ? 'false' : 'true')
      await user(() => userEvent.click(element))
      expect(onPress).toHaveBeenCalledTimes(presses ? 1 : 0)
    })

    test('the innermost pressable Text takes the press', async () => {
      const outer = vi.fn()
      const inner = vi.fn()
      render(
        <Text onPress={outer}>
          Read the{' '}
          <Text testID="inner" onPress={inner}>
            terms
          </Text>
        </Text>,
      )
      await user(() => userEvent.click(byTestId('inner')))
      expect(inner).toHaveBeenCalledTimes(1)
      expect(outer).not.toHaveBeenCalled()
    })

    describe('with onClick', () => {
      test.each([
        ['a link', { href: '#both' }],
        ['a button', { role: 'button' }],
        ['a Text with no href', {}],
      ] as const)('a click on %s calls onClick and not onPress', async (_name, props) => {
        const calls = renderBoth(props)
        await user(() => userEvent.click(byTestId('t')))
        expect(calls).toEqual(['click'])
        act(() => byTestId('t').click())
        expect(calls).toEqual(['click', 'click'])
      })

      test('Enter on a link calls onClick and not onPress', async () => {
        const calls = renderBoth({ href: '#both' })
        byTestId('t').focus()
        await user(() => userEvent.keyboard('{Enter}'))
        expect(calls).toEqual(['click'])
      })

      test('a key on a Text that sends no click calls onPress', async () => {
        const calls = renderBoth()
        byTestId('t').focus()
        await user(() => userEvent.keyboard('{Enter}'))
        await user(() => userEvent.keyboard(' '))
        expect(calls).toEqual(['press', 'press'])
      })

      test('onPressIn and onPressOut still run', async () => {
        const onPressIn = vi.fn()
        const onPressOut = vi.fn()
        renderBoth({ onPressIn, onPressOut })
        await user(() => userEvent.click(byTestId('t')))
        expect(onPressIn).toHaveBeenCalledTimes(1)
        await vi.waitFor(() => expect(onPressOut).toHaveBeenCalledTimes(1))
      })

      test('a pressable parent does not get the press', async () => {
        const parent = vi.fn()
        render(
          <Pressable onPress={parent}>
            <Text testID="inner" onClick={() => {}} onPress={() => {}}>
              Hello
            </Text>
          </Pressable>,
        )
        await user(() => userEvent.click(byTestId('inner')))
        expect(parent).not.toHaveBeenCalled()
      })
    })

    test('onFocus and onBlur reach the app, pressable or not', () => {
      const onFocus = vi.fn()
      const onBlur = vi.fn()
      render(
        <>
          <Text testID="pressable" onPress={() => {}} onFocus={onFocus} onBlur={onBlur}>
            A
          </Text>
          <Text testID="plain" tabIndex={0} onFocus={onFocus} onBlur={onBlur}>
            B
          </Text>
        </>,
      )
      for (const id of ['pressable', 'plain']) {
        act(() => byTestId(id).focus())
        act(() => byTestId(id).blur())
      }
      expect(onFocus).toHaveBeenCalledTimes(2)
      expect(onBlur).toHaveBeenCalledTimes(2)
    })

    test('press props never reach the DOM as attributes', () => {
      const { container } = render(
        <Text onPress={() => {}} pressRetentionOffset={10} suppressHighlighting>
          Hello
        </Text>,
      )
      const element = first(container)
      for (const name of ['onpress', 'pressretentionoffset', 'suppresshighlighting']) {
        expect(element.hasAttribute(name)).toBe(false)
      }
    })
  })

  describe('semantic tags', () => {
    test('href renders an anchor with its attributes', () => {
      const { container } = render(
        <Text href="/a" target="_blank" rel="noopener" lang="fr">
          Link
        </Text>,
      )
      const a = first(container) as HTMLAnchorElement
      expect(a.tagName).toBe('A')
      expect(a.getAttribute('href')).toBe('/a')
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noopener')
      expect(a.getAttribute('lang')).toBe('fr')
    })

    test('hrefAttrs sets the attributes of the anchor, with a leading _ on the target', () => {
      const libraryProps: object = {
        hrefAttrs: { target: 'blank', rel: 'noopener', download: 'file.txt' },
      }
      const { container } = render(
        <Text href="/a" {...libraryProps}>
          Link
        </Text>,
      )
      const a = first(container)
      expect(a.tagName).toBe('A')
      expect(a.getAttribute('target')).toBe('_blank')
      expect(a.getAttribute('rel')).toBe('noopener')
      expect(a.getAttribute('download')).toBe('file.txt')
    })

    test('heading role renders a heading element', () => {
      const { container } = render(
        <Text role="heading" aria-level={3}>
          Title
        </Text>,
      )
      expect(first(container).tagName).toBe('H3')
      expect(first(container).hasAttribute('aria-level')).toBe(false)
    })

    test('a button role renders a button that does not submit a form', () => {
      const { container } = render(<Text role="button">Go</Text>)
      expect((first(container) as HTMLButtonElement).type).toBe('button')
    })

    test('a separator with text is a div with the role', () => {
      const { container } = render(<Text role="separator">·</Text>)
      expect(first(container).tagName).toBe('DIV')
      expect(first(container).getAttribute('role')).toBe('separator')
    })

    test.each([
      ['role', { role: 'separator' }],
      ['accessibilityRole', { accessibilityRole: 'separator' }],
      ['null as the child', { role: 'separator', children: null }],
      ['allowFontScaling', { role: 'separator', allowFontScaling: false }],
      ['maxFontSizeMultiplier', { role: 'separator', maxFontSizeMultiplier: 1.5 }],
    ] as const)('an empty separator is an <hr>, also inside a Text: %s', (_name, props) => {
      const { container } = render(
        <>
          <Text {...props} />
          <Text>
            a<Text {...props} />
          </Text>
        </>,
      )
      const lines = container.querySelectorAll('[role="separator"]')
      expect([...lines].map((line) => line.tagName)).toEqual(['HR', 'HR'])
    })

    test('a separator that gets text and loses it changes its element', () => {
      const { container, rerender } = render(<Text role="separator" />)
      expect(first(container).tagName).toBe('HR')
      rerender(<Text role="separator">or</Text>)
      expect(first(container).tagName).toBe('DIV')
      expect(first(container).textContent).toBe('or')
      rerender(<Text role="separator" />)
      expect(first(container).tagName).toBe('HR')
    })
  })

  test('ref is the DOM element', () => {
    const ref = createRef<HostInstance>()
    const { container } = render(<Text ref={ref}>Hello</Text>)
    expect(ref.current).toBe(first(container))
  })

  test('React Native props never reach the DOM', () => {
    const { container } = render(
      <Text numberOfLines={2} selectable ellipsizeMode="tail" testID="t">
        Hello
      </Text>,
    )
    const element = first(container)
    expect(element.getAttribute('data-testid')).toBe('t')
    for (const name of ['numberoflines', 'selectable', 'ellipsizemode']) {
      expect(element.hasAttribute(name)).toBe(false)
    }
  })
})

const linesOf = (handler: ReturnType<typeof vi.fn>, call = 0): TextLayoutLine[] => {
  const event = handler.mock.calls[call]?.[0] as TextLayoutEvent | undefined
  return event?.nativeEvent.lines ?? []
}

describe('onTextLayout', () => {
  const font = { fontFamily: 'monospace', fontSize: 10, lineHeight: 20 }
  test('fires after mount with each line, relative to the content box', async () => {
    const warn = vi.spyOn(console, 'warn')
    onTestFinished(() => warn.mockRestore())
    const onTextLayout = vi.fn()
    const { container } = render(
      <View style={{ width: 200, alignItems: 'flex-start' }}>
        <Text onTextLayout={onTextLayout} style={[font, { padding: 5, borderWidth: 3 }]}>
          {'One\nTwo three'}
        </Text>
      </View>,
    )
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(1))

    const lines = linesOf(onTextLayout)
    expect(lines.map((line) => line.text)).toEqual(['One\n', 'Two three'])
    lines.forEach((line, index) => {
      expect(line.x).toBeCloseTo(0, 5)
      expect(line.y).toBeCloseTo(index * 20, 5)
      expect(line.height).toBe(20)
    })
    const [one, two] = lines as [TextLayoutLine, TextLayoutLine]
    expect(two.width).toBeCloseTo((one.width / 3) * 9, 0)
    for (const line of lines) {
      expect(line.ascender + line.descender).toBeCloseTo(20, 5)
      expect(line.ascender).toBeGreaterThan(line.descender)
      expect(line.capHeight).toBeGreaterThan(line.xHeight)
      expect(line.xHeight).toBeGreaterThan(0)
    }
    const element = first(first(container))
    expect(element.getAttributeNames().filter((name) => /textlayout/i.test(name))).toEqual([])
    expect(warn).not.toHaveBeenCalled()
  })

  test('follows a new element: `href` makes the Text an `<a>`', async () => {
    const onTextLayout = vi.fn()
    const box = (width: number, href?: string) => (
      <View style={{ width, alignItems: 'flex-start' }}>
        <Text href={href} onTextLayout={onTextLayout} style={font}>
          {'one two three four five six'}
        </Text>
      </View>
    )
    const { container, rerender } = render(box(300))
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(1))
    expect(linesOf(onTextLayout, 0)).toHaveLength(1)

    rerender(box(300, '#x'))
    expect(container.querySelector('a')).not.toBeNull()
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(2))

    // A box too narrow for the text: the lines of the new element change.
    rerender(box(60, '#x'))
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(3))
    expect(linesOf(onTextLayout, 2).length).toBeGreaterThan(1)
  })

  // Without the shift to the content box, these sizes put each line 0.5 px too high.
  test.each([
    ['monospace', 11, 20],
    ['monospace', 10, 21],
    ['System', 13, 23],
    ['serif', 15, 20],
  ])('the first line starts at y 0: %s %i/%i', async (fontFamily, fontSize, lineHeight) => {
    const onTextLayout = vi.fn()
    render(
      <View style={{ width: 300, alignItems: 'flex-start' }}>
        <Text onTextLayout={onTextLayout} style={{ fontFamily, fontSize, lineHeight }}>
          {'One\nTwo\nThree'}
        </Text>
      </View>,
    )
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(1))
    expect(linesOf(onTextLayout).map((line) => line.y)).toEqual([0, lineHeight, lineHeight * 2])
  })

  test('splits a wrapped text into its lines, with all its characters', async () => {
    const onTextLayout = vi.fn()
    const text = 'The quick brown fox jumps over the lazy dog, again and again 😀 and again.'
    render(
      <View style={{ width: 120 }}>
        <Text onTextLayout={onTextLayout} style={font}>
          {text}
        </Text>
      </View>,
    )
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(1))

    const lines = linesOf(onTextLayout)
    expect(lines.length).toBeGreaterThan(3)
    expect(lines.map((line) => line.text).join('')).toBe(text)
    lines.forEach((line, index) => {
      // y comes from the box of the characters. In Firefox, the fallback font of the emoji moves
      // its line by half a pixel.
      expect(Math.abs(line.y - index * 20)).toBeLessThanOrEqual(1)
      expect(line.width).toBeLessThanOrEqual(120)
      // The width doesn't count the space at the end of the line. An emoji is wider than a
      // character of the monospace font.
      if (!line.text.includes('😀')) {
        expect(line.width).toBeCloseTo(
          (line.text.trimEnd().length * lines[0]!.width) / lines[0]!.text.trimEnd().length,
          0,
        )
      }
    })
  })

  test('gives only the lines that numberOfLines shows', async () => {
    const onTextLayout = vi.fn()
    render(
      <View>
        <Text numberOfLines={2} onTextLayout={onTextLayout} style={font}>
          {'a\nb\nc\nd'}
        </Text>
      </View>,
    )
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(1))
    expect(linesOf(onTextLayout).map((line) => line.text)).toEqual(['a\n', 'b\n'])
  })

  test('a line holds the text of nested Texts, which have no lines of their own', async () => {
    const outer = vi.fn()
    const inner = vi.fn()
    render(
      <View style={{ alignItems: 'flex-start' }}>
        <Text onTextLayout={outer} style={{ fontSize: 10 }}>
          a
          <Text onTextLayout={inner} style={{ fontSize: 30 }}>
            B
          </Text>
          c
        </Text>
      </View>,
    )
    await vi.waitFor(() => expect(outer).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => requestAnimationFrame(resolve))

    const lines = linesOf(outer)
    expect(lines.map((line) => line.text)).toEqual(['aBc'])
    expect(lines[0]!.height).toBeGreaterThan(30)
    expect(inner).not.toHaveBeenCalled()
  })

  test('fires again when the lines change, and not when they stay the same', async () => {
    const onTextLayout = vi.fn()
    const view = (text: string, color: string) => (
      <View style={{ width: 200, alignItems: 'flex-start' }}>
        <Text onTextLayout={onTextLayout} style={[font, { color }]}>
          {text}
        </Text>
      </View>
    )
    const { rerender } = render(view('abc', 'red'))
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(1))

    rerender(view('abc', 'blue'))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(onTextLayout).toHaveBeenCalledTimes(1)

    // The same width: only the text tells the change.
    rerender(view('xyz', 'blue'))
    await vi.waitFor(() => expect(onTextLayout).toHaveBeenCalledTimes(2))
    expect(linesOf(onTextLayout, 1).map((line) => line.text)).toEqual(['xyz'])
  })

  test('without ResizeObserver, as in jsdom, mounts and does not fire', async () => {
    vi.stubGlobal('ResizeObserver', undefined)
    onTestFinished(() => {
      vi.unstubAllGlobals()
    })
    const onTextLayout = vi.fn()
    render(<Text onTextLayout={onTextLayout}>abc</Text>)
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(onTextLayout).not.toHaveBeenCalled()
  })
})

// A user's font-size setting of 20 px: a scale of 1.25. An app can set its own font unit.
const scaleFonts = (unit?: string): void => {
  const root = document.documentElement
  if (unit !== undefined) root.style.setProperty('--rn-font-unit', unit)
  root.style.fontSize = '20px'
  onTestFinished(() => {
    root.style.removeProperty('--rn-font-unit')
    root.style.fontSize = ''
  })
}

const px = (element: Element, property: 'fontSize' | 'lineHeight'): number =>
  parseFloat(getComputedStyle(element)[property])

const byText = (container: HTMLElement, text: string): HTMLElement =>
  Array.from(container.querySelectorAll('.rn-text')).find(
    (element) => element.firstChild?.textContent === text,
  ) as HTMLElement

describe('font scaling', () => {
  test('with --rn-font-unit: 1px, the sizes stay in px', () => {
    scaleFonts('1px')
    const { container } = render(
      <View>
        <Text style={{ fontSize: 16, lineHeight: 20 }}>a</Text>
        <Text>b</Text>
      </View>,
    )
    expect(px(byText(container, 'a'), 'fontSize')).toBe(16)
    expect(px(byText(container, 'a'), 'lineHeight')).toBe(20)
    expect(px(byText(container, 'b'), 'fontSize')).toBe(14)
  })

  test.each([
    ['by default', undefined],
    ['with --rn-font-unit: 0.0625rem', '0.0625rem'],
  ])('%s, fontSize, lineHeight, and the default size follow the setting', (_, unit) => {
    scaleFonts(unit)
    const { container } = render(
      <View>
        <Text style={{ fontSize: 16, lineHeight: 20, letterSpacing: 2 }}>a</Text>
        <Text>b</Text>
      </View>,
    )
    const a = byText(container, 'a')
    expect(px(a, 'fontSize')).toBe(20)
    expect(px(a, 'lineHeight')).toBe(25)
    // As on iOS, letterSpacing doesn't scale.
    expect(getComputedStyle(a).letterSpacing).toBe('2px')
    expect(px(byText(container, 'b'), 'fontSize')).toBe(17.5)
  })

  test('allowFontScaling false keeps the size, also the default', () => {
    scaleFonts()
    const { container } = render(
      <View>
        <Text allowFontScaling={false} style={{ fontSize: 16, lineHeight: 20 }}>
          a
        </Text>
        <Text allowFontScaling={false}>b</Text>
      </View>,
    )
    expect(px(byText(container, 'a'), 'fontSize')).toBe(16)
    expect(px(byText(container, 'a'), 'lineHeight')).toBe(20)
    expect(px(byText(container, 'b'), 'fontSize')).toBe(14)
  })

  test('maxFontSizeMultiplier caps the scale; below 1 it has no effect, as on native', () => {
    scaleFonts()
    const { container } = render(
      <View>
        <Text maxFontSizeMultiplier={1.1} style={{ fontSize: 20, lineHeight: 30 }}>
          a
        </Text>
        <Text maxFontSizeMultiplier={1.1}>b</Text>
        <Text maxFontSizeMultiplier={1.5} style={{ fontSize: 20 }}>
          c
        </Text>
        <Text maxFontSizeMultiplier={0.5} style={{ fontSize: 20 }}>
          d
        </Text>
      </View>,
    )
    expect(px(byText(container, 'a'), 'fontSize')).toBeCloseTo(22, 5)
    expect(px(byText(container, 'a'), 'lineHeight')).toBeCloseTo(33, 5)
    // Firefox rounds a font size to 1/64 px.
    expect(px(byText(container, 'b'), 'fontSize')).toBeCloseTo(15.4, 1)
    expect(px(byText(container, 'c'), 'fontSize')).toBe(25)
    expect(px(byText(container, 'd'), 'fontSize')).toBe(25)
  })

  test('a nested Text inherits both props, and its own value wins', () => {
    scaleFonts()
    const { container } = render(
      <View>
        <Text allowFontScaling={false} style={{ fontSize: 10 }}>
          a<Text style={{ fontSize: 12 }}>b</Text>
          <Text allowFontScaling style={{ fontSize: 12 }}>
            c
          </Text>
        </Text>
        <Text maxFontSizeMultiplier={1.1}>
          d<Text style={{ fontSize: 20 }}>e</Text>
        </Text>
      </View>,
    )
    expect(px(byText(container, 'a'), 'fontSize')).toBe(10)
    expect(px(byText(container, 'b'), 'fontSize')).toBe(12)
    expect(px(byText(container, 'c'), 'fontSize')).toBe(15)
    expect(px(byText(container, 'e'), 'fontSize')).toBeCloseTo(22, 5)
  })
})
