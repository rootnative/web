import { createRef } from 'react'
import { afterEach, describe, expect, onTestFinished, test, vi } from 'vitest'

import { I18nManager, resetI18nManager } from '../../apis/I18nManager'
import { PlatformColor } from '../../apis/PlatformColor'
import { StyleSheet } from '../../apis/StyleSheet'
import { domEventHandlers } from '../../render/domProps'
import { Button } from '../Button'
import { Image } from '../Image'
import { Pressable } from '../Pressable'
import { ScrollView, type ScrollViewInstance } from '../ScrollView'
import { Switch } from '../Switch'
import { Text } from '../Text'
import { TextInput } from '../TextInput'
import { TouchableOpacity } from '../TouchableOpacity'
import { cleanup, render } from '../../test/render'
import { MAX_VALUES_OF_PROPERTY } from '../../style/registry'
import { resetWarnings } from '../../utils/warn'
import { View } from './index'
import type { AccessibilityActionEvent, AccessibilityActionInfo, HostInstance } from './types'

afterEach(cleanup)

const first = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement

// The distance of an element from the left and the right edge of its parent.
const edges = (element: Element, parent: Element): { left: number; right: number } => {
  const rect = element.getBoundingClientRect()
  const outer = parent.getBoundingClientRect()
  return { left: rect.left - outer.left, right: outer.right - rect.right }
}

describe('View', () => {
  test('renders a div with the native reset', () => {
    const { container } = render(<View />)
    const element = first(container)
    expect(element.tagName).toBe('DIV')
    const computed = getComputedStyle(element)
    expect(computed.display).toBe('flex')
    expect(computed.flexDirection).toBe('column')
    expect(computed.alignItems).toBe('stretch')
    expect(computed.boxSizing).toBe('border-box')
    expect(computed.position).toBe('relative')
    expect(computed.flexShrink).toBe('0')
    expect(computed.minWidth).toBe('0px')
    expect(computed.alignContent).toBe('flex-start')
  })

  // CSS `normal` stretches the lines of a wrapped container. Yoga packs them at the start.
  test('packs wrapped lines at the start, as native does', () => {
    const { container } = render(
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 40, height: 100 }}>
        <View style={{ width: 30, height: 20 }} />
        <View style={{ width: 30, height: 20 }} />
        <View style={{ width: 30, height: 20 }} />
      </View>,
    )
    const parent = first(container)
    const tops = Array.from(parent.children).map(
      (child) => child.getBoundingClientRect().top - parent.getBoundingClientRect().top,
    )
    expect(tops).toEqual([0, 20, 40])
  })

  test('alignContent in style beats the reset', () => {
    const { container } = render(<View style={{ alignContent: 'center' }} />)
    expect(getComputedStyle(first(container)).alignContent).toBe('center')
  })

  test('applies style over the reset', () => {
    const styles = StyleSheet.create({
      row: { flexDirection: 'row', padding: 4, display: 'contents' },
    })
    const { container } = render(<View style={styles.row} />)
    const computed = getComputedStyle(first(container))
    expect(computed.display).toBe('contents')
    expect(computed.flexDirection).toBe('row')
    expect(computed.paddingLeft).toBe('4px')
  })

  test('flex: 1 beats the defaults: it grows and shrinks from a size of 0', () => {
    const { container } = render(<View style={{ flex: 1 }} />)
    const computed = getComputedStyle(first(container))
    expect(computed.flexGrow).toBe('1')
    expect(computed.flexShrink).toBe('1')
    expect(computed.flexBasis).toBe('0%')
  })

  test('an explicit flexShrink or flexBasis beats flex, whatever the key order', () => {
    const { container } = render(<View style={{ flexShrink: 0, flexBasis: 10, flex: 1 }} />)
    const computed = getComputedStyle(first(container))
    expect(computed.flexGrow).toBe('1')
    expect(computed.flexShrink).toBe('0')
    expect(computed.flexBasis).toBe('10px')
  })

  test('a flex: 1 view stays inside its parent, so a ScrollView in it scrolls', () => {
    const scroller = createRef<ScrollViewInstance>()
    const { container } = render(
      <View style={{ height: 200 }}>
        <View style={{ flex: 1 }}>
          <ScrollView ref={scroller} style={{ flex: 1 }}>
            <View style={{ height: 1000 }} />
          </ScrollView>
        </View>
      </View>,
    )
    const middle = first(container).firstElementChild as HTMLElement
    expect(middle.offsetHeight).toBe(200)
    const node = scroller.current?.getScrollableNode() as HTMLElement
    expect(node.clientHeight).toBe(200)
    expect(node.scrollHeight).toBe(1000)
  })

  test('a longhand in style wins over a shorthand in the reset', () => {
    const { container } = render(<View style={{ marginLeft: 8 }} />)
    expect(getComputedStyle(first(container)).marginLeft).toBe('8px')
  })

  test('accepts an array style', () => {
    const { container } = render(<View style={[{ width: 10 }, false, { width: 20 }]} />)
    expect(getComputedStyle(first(container)).width).toBe('20px')
  })

  test('renders children', () => {
    const { container } = render(
      <View>
        <View testID="child" />
      </View>,
    )
    expect(first(container).querySelector('[data-testid="child"]')).not.toBeNull()
  })

  describe('ref', () => {
    test('is the DOM element', () => {
      const ref = createRef<HostInstance>()
      const { container } = render(<View ref={ref} />)
      expect(ref.current).toBe(first(container))
    })

    test('accepts a callback', () => {
      const ref = vi.fn()
      render(<View ref={ref} />)
      expect(ref).toHaveBeenCalledWith(expect.any(HTMLDivElement))
    })
  })

  describe('semantic tags', () => {
    test('role picks the element', () => {
      const { container } = render(
        <View role="main">
          <View role="navigation" />
          <View role="list">
            <View role="listitem" />
          </View>
          <View role="heading" aria-level={1} />
          <View role="img" />
        </View>,
      )
      const main = first(container)
      const elements = [main, ...Array.from(main.querySelectorAll('*'))]
      expect(
        elements.map((el) => `${el.tagName.toLowerCase()} ${el.getAttribute('role')}`),
      ).toEqual(['main main', 'nav navigation', 'ul list', 'li listitem', 'h1 heading', 'div img'])
    })

    test('table roles render divs with role attributes', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      const { container } = render(
        <View role="table">
          <View role="row">
            <View role="cell" />
          </View>
        </View>,
      )
      expect(container.innerHTML).toMatch(
        /^<div role="table" class="[^"]*"><div role="row" class="[^"]*"><div role="cell" class="[^"]*"><\/div><\/div><\/div>$/,
      )
      const nesting = error.mock.calls
        .map((call) => String(call[0]))
        .filter((message) => /cannot (be a child of|contain a nested)/.test(message))
      expect(nesting).toEqual([])
      error.mockRestore()
    })

    test('a separator is an <hr>, or a div with the role when it has children', () => {
      const { container } = render(
        <View>
          <View role="separator" />
          <View role="separator">{false}</View>
          <View role="separator">
            <View />
          </View>
        </View>,
      )
      const [empty, falsy, parent] = Array.from(first(container).children)
      expect(empty?.tagName).toBe('HR')
      expect(falsy?.tagName).toBe('DIV')
      expect(parent?.tagName).toBe('DIV')
      expect(parent?.getAttribute('role')).toBe('separator')
    })

    test('a button role renders a button that does not submit a form', () => {
      const { container } = render(<View role="button" />)
      expect((first(container) as HTMLButtonElement).type).toBe('button')
    })

    test('href renders an anchor', () => {
      const { container } = render(<View href="/a" role="link" />)
      const a = first(container) as HTMLAnchorElement
      expect(a.tagName).toBe('A')
      expect(a.getAttribute('href')).toBe('/a')
      expect(a.getAttribute('role')).toBe('link')
    })

    test('href with no role renders an anchor with no role attribute', () => {
      const { container } = render(<View href="/a" />)
      const a = first(container) as HTMLAnchorElement
      expect(a.tagName).toBe('A')
      expect(a.hasAttribute('role')).toBe(false)
    })

    test('an element picked by its role keeps the role attribute', () => {
      const { container } = render(<View role="button" />)
      const button = first(container)
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('role')).toBe('button')
    })

    test('hrefAttrs sets the attributes of the anchor', () => {
      const libraryProps: object = {
        hrefAttrs: { target: '_self', rel: 'nofollow', download: true },
      }
      const { container } = render(<View href="/a" {...libraryProps} />)
      const a = first(container)
      expect(a.getAttribute('target')).toBe('_self')
      expect(a.getAttribute('rel')).toBe('nofollow')
      expect(a.getAttribute('download')).toBe('')
    })

    test('hrefAttrs does nothing without href, and a direct prop wins over it', () => {
      const hrefAttrs = { target: 'blank', rel: 'nofollow' }
      const withoutHref: object = { hrefAttrs }
      const withDirect: object = { hrefAttrs, target: '_top' }
      const { container } = render(
        <View>
          <View {...withoutHref} />
          <View href="/a" {...withDirect} />
        </View>,
      )
      const [plain, a] = Array.from(first(container).children)
      expect(plain?.tagName).toBe('DIV')
      expect(plain?.hasAttribute('target')).toBe(false)
      expect(plain?.hasAttribute('rel')).toBe(false)
      expect(a?.getAttribute('target')).toBe('_top')
      expect(a?.getAttribute('rel')).toBe('nofollow')
    })
  })

  describe('props to attributes', () => {
    test('maps accessibility props', () => {
      const { container } = render(
        <View
          accessibilityLabel="Label"
          accessibilityHint="Hint"
          accessibilityLabelledBy={['a', 'b']}
          accessibilityLiveRegion="polite"
          accessibilityState={{ disabled: true, selected: false, checked: 'mixed' }}
          accessibilityValue={{ min: 0, max: 10, now: 5, text: 'five' }}
          accessibilityElementsHidden
          nativeID="native"
          testID="test"
        />,
      )
      const element = first(container)
      expect(element.getAttribute('aria-label')).toBe('Label')
      expect(element.getAttribute('aria-description')).toBe('Hint')
      expect(element.getAttribute('aria-labelledby')).toBe('a b')
      expect(element.getAttribute('aria-live')).toBe('polite')
      expect(element.getAttribute('aria-disabled')).toBe('true')
      expect(element.getAttribute('aria-selected')).toBe('false')
      expect(element.getAttribute('aria-checked')).toBe('mixed')
      expect(element.getAttribute('aria-valuemin')).toBe('0')
      expect(element.getAttribute('aria-valuemax')).toBe('10')
      expect(element.getAttribute('aria-valuenow')).toBe('5')
      expect(element.getAttribute('aria-valuetext')).toBe('five')
      expect(element.getAttribute('aria-hidden')).toBe('true')
      expect(element.id).toBe('native')
      expect(element.getAttribute('data-testid')).toBe('test')
    })

    test('aria props win over the legacy accessibility props', () => {
      const { container } = render(
        <View aria-label="Aria" accessibilityLabel="Legacy" id="id" nativeID="native" />,
      )
      expect(first(container).getAttribute('aria-label')).toBe('Aria')
      expect(first(container).id).toBe('id')
    })

    test('focusable and tabIndex', () => {
      const { container } = render(
        <View>
          <View focusable />
          <View focusable={false} />
          <View tabIndex={-1} focusable />
          <View />
        </View>,
      )
      const [a, b, c, d] = Array.from(first(container).children)
      expect(a?.getAttribute('tabindex')).toBe('0')
      expect(b?.getAttribute('tabindex')).toBe('-1')
      expect(c?.getAttribute('tabindex')).toBe('-1')
      expect(d?.hasAttribute('tabindex')).toBe(false)
    })

    test('unknown React Native props never reach the DOM', () => {
      const { container } = render(<View collapsable={false} accessible />)
      const element = first(container)
      expect(element.hasAttribute('collapsable')).toBe(false)
      expect(element.hasAttribute('accessible')).toBe(false)
    })

    test('DOM handlers pass through', () => {
      const onClick = vi.fn()
      const onPointerDown = vi.fn()
      const { container } = render(<View onClick={onClick} onPointerDown={onPointerDown} />)
      first(container).dispatchEvent(new MouseEvent('click', { bubbles: true }))
      first(container).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onPointerDown).toHaveBeenCalledTimes(1)
    })

    test('each event handler of React DOM passes through, and React knows each one', () => {
      // The setup fails the test when React logs an unknown event handler.
      const handlers = Object.fromEntries([...domEventHandlers].map((name) => [name, vi.fn()]))
      const { container } = render(<View {...handlers} />)
      first(container).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      expect(handlers['onDoubleClick']).toHaveBeenCalledTimes(1)
    })

    test('an on* prop that React DOM does not know never reaches the element', () => {
      // A library can spread its own callbacks onto its root View. React Native ignores them.
      const errors = vi.spyOn(console, 'error')
      const libraryProps: object = { onValueChange: vi.fn(), onHoverIn: vi.fn() }
      render(<View {...libraryProps} />)
      expect(errors).not.toHaveBeenCalled()
    })

    test('dataSet becomes data-* attributes, and a data-* prop wins over it', () => {
      const libraryProps: object = {
        dataSet: { entrance: 'true', fooBar: 1, direct: 'theirs', empty: null },
        'data-direct': 'mine',
      }
      const { container } = render(<View {...libraryProps} />)
      const element = first(container)
      expect(element.getAttribute('data-entrance')).toBe('true')
      expect(element.getAttribute('data-foo-bar')).toBe('1')
      expect(element.getAttribute('data-direct')).toBe('mine')
      expect(element.hasAttribute('data-empty')).toBe(false)
      expect(element.hasAttribute('dataset')).toBe(false)
    })

    test('inert passes to the element', () => {
      const { container } = render(
        <View>
          <View inert />
          <View inert={false} />
        </View>,
      )
      const [on, off] = Array.from(first(container).children) as HTMLElement[]
      expect(on?.inert).toBe(true)
      expect(off?.hasAttribute('inert')).toBe(false)
    })

    test('a flat accessibility prop of react-native-web warns once and names the aria prop', () => {
      resetWarnings()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const libraryProps: object = {
        accessibilityDisabled: true,
        accessibilityColumnCount: 3,
        accessibilityLabel: 'React Native prop',
      }
      const { container } = render(
        <View>
          <View {...libraryProps} />
          <View {...libraryProps} />
        </View>,
      )
      const element = first(container).firstElementChild
      expect(element?.hasAttribute('aria-disabled')).toBe(false)
      expect(element?.getAttribute('aria-label')).toBe('React Native prop')
      expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
        expect.stringContaining('accessibilityDisabled is a react-native-web prop'),
        expect.stringContaining(
          'Use aria-colcount. See https://rootnative.org/web/from-react-native-web/#changes-you-make',
        ),
      ])
      warn.mockRestore()
    })

    test('a native prop with no support warns once and says what to use', () => {
      resetWarnings()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      onTestFinished(() => warn.mockRestore())
      const fit: object = { adjustsFontSizeToFit: true, minimumFontScale: 0.5 }
      const noFit: object = { adjustsFontSizeToFit: false }
      const language: object = { accessibilityLanguage: 'fr' }

      render(<Text {...noFit}>a</Text>)
      expect(warn).not.toHaveBeenCalled()

      render(
        <View {...language}>
          <Text {...fit}>a</Text>
          <Text {...fit}>b</Text>
        </View>,
      )
      expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
        expect.stringMatching(/accessibilityLanguage .*Set `lang` on the Text.*#props-that-dont/),
        expect.stringMatching(/adjustsFontSizeToFit .*Set a smaller fontSize.*#props-that-dont/),
      ])
    })

    test('a prop that the package drops on purpose gives no warning', () => {
      resetWarnings()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const libraryProps: object = {
        accessibilityActions: [{ name: 'increment' }],
        onAccessibilityAction: () => {},
        renderToHardwareTextureAndroid: true,
        shouldRasterizeIOS: true,
        // The buttons of Gesture Handler always send it.
        hitSlop: { top: 10, right: 10, bottom: 10, left: 10 },
      }
      render(<View {...libraryProps} />)
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })

    test('each component takes the accessibility actions of native, and drops them', () => {
      resetWarnings()
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => {
        warn.mockRestore()
        error.mockRestore()
      })
      // Typed as in React Native, as a library such as a slider sends them.
      const actions: ReadonlyArray<AccessibilityActionInfo> = [
        { name: 'increment', label: 'More' },
        { name: 'decrement' },
        { name: 'custom' },
      ]
      const onAction = vi.fn((event: AccessibilityActionEvent) => event.nativeEvent.actionName)
      const props = { accessibilityActions: actions, onAccessibilityAction: onAction }
      const { container } = render(
        <View
          accessibilityActions={actions}
          accessibilityRole="adjustable"
          onAccessibilityAction={onAction}
        >
          <Text accessibilityActions={actions} onAccessibilityAction={onAction}>
            text
          </Text>
          <Image {...props} source={{ uri: 'data:,' }} />
          <TextInput {...props} />
          <Pressable {...props} />
          <TouchableOpacity {...props} />
          <ScrollView {...props} />
          <Switch {...props} />
          <Button {...props} title="button" />
        </View>,
      )
      const names = Array.from(container.querySelectorAll('*')).flatMap((element) =>
        element.getAttributeNames(),
      )
      expect(names.filter((name) => /accessibilityaction/i.test(name))).toEqual([])
      expect(error).not.toHaveBeenCalled()
      expect(warn).not.toHaveBeenCalled()
      expect(onAction).not.toHaveBeenCalled()
    })
  })

  describe('pointerEvents', () => {
    test('none and auto set the CSS property', () => {
      const { container } = render(
        <View>
          <View pointerEvents="none" />
          <View pointerEvents="auto" />
        </View>,
      )
      const [a, b] = Array.from(first(container).children)
      expect(getComputedStyle(a as Element).pointerEvents).toBe('none')
      expect(getComputedStyle(b as Element).pointerEvents).toBe('auto')
    })

    test('box-none and box-only apply to the element and its children', () => {
      const { container } = render(
        <View>
          <View pointerEvents="box-none">
            <View />
          </View>
          <View pointerEvents="box-only">
            <View />
          </View>
        </View>,
      )
      const [boxNone, boxOnly] = Array.from(first(container).children)
      expect(getComputedStyle(boxNone as Element).pointerEvents).toBe('none')
      expect(getComputedStyle(boxNone?.firstElementChild as Element).pointerEvents).toBe('auto')
      expect(getComputedStyle(boxOnly as Element).pointerEvents).toBe('auto')
      expect(getComputedStyle(boxOnly?.firstElementChild as Element).pointerEvents).toBe('none')
    })

    test('the style key takes the four values', () => {
      const styles = StyleSheet.create({
        none: { pointerEvents: 'none' },
        boxNone: { pointerEvents: 'box-none' },
        boxOnly: { pointerEvents: 'box-only' },
      })
      const { container } = render(
        <View>
          <View style={styles.none} />
          <View style={styles.boxNone}>
            <View />
          </View>
          <View style={styles.boxOnly}>
            <View style={{ pointerEvents: 'auto' }} />
          </View>
        </View>,
      )
      const [none, boxNone, boxOnly] = Array.from(first(container).children)
      expect(getComputedStyle(none as Element).pointerEvents).toBe('none')
      expect(getComputedStyle(boxNone as Element).pointerEvents).toBe('none')
      expect(getComputedStyle(boxNone?.firstElementChild as Element).pointerEvents).toBe('auto')
      expect(getComputedStyle(boxOnly as Element).pointerEvents).toBe('auto')
      expect(getComputedStyle(boxOnly?.firstElementChild as Element).pointerEvents).toBe('none')
    })

    test('a child of a box-none view keeps its own value', () => {
      const { container } = render(
        <View style={{ pointerEvents: 'box-none' }}>
          <View style={{ pointerEvents: 'box-none' }}>
            <View />
          </View>
          <View pointerEvents="none" />
        </View>,
      )
      const [nested, none] = Array.from(first(container).children)
      expect(getComputedStyle(nested as Element).pointerEvents).toBe('none')
      expect(getComputedStyle(nested?.firstElementChild as Element).pointerEvents).toBe('auto')
      expect(getComputedStyle(none as Element).pointerEvents).toBe('none')
    })

    test('the prop wins over the style key', () => {
      const { container } = render(
        <View pointerEvents="box-none" style={{ pointerEvents: 'auto' }} />,
      )
      expect(getComputedStyle(first(container)).pointerEvents).toBe('none')
    })
  })

  describe('left and right in a right-to-left document', () => {
    afterEach(resetI18nManager)

    const tree = (
      <View style={{ width: 200, height: 40 }}>
        <View style={{ position: 'absolute', left: 10, width: 20, height: 20 }} />
        <View style={{ marginLeft: 30, width: 20, height: 20, alignSelf: 'flex-start' }} />
        <View style={{ position: 'absolute', start: 10, width: 20, height: 20 }} />
      </View>
    )

    test('left is the left edge in a left-to-right document', () => {
      const { container } = render(tree)
      const parent = first(container)
      const [positioned, margin] = Array.from(parent.children)
      expect(edges(positioned as Element, parent).left).toBe(10)
      expect(edges(margin as Element, parent).left).toBe(30)
    })

    test('left goes to the start edge, which is the right, as Fabric swaps it', () => {
      I18nManager.forceRTL(true)
      const { container } = render(tree)
      const parent = first(container)
      const [positioned, margin, start] = Array.from(parent.children)
      expect(edges(positioned as Element, parent).right).toBe(10)
      expect(edges(margin as Element, parent).right).toBe(30)
      expect(edges(start as Element, parent).right).toBe(10)
    })

    test('left stays the left edge when the swap is off', () => {
      I18nManager.forceRTL(true)
      I18nManager.swapLeftAndRightInRTL(false)
      const { container } = render(tree)
      const parent = first(container)
      const [positioned, margin, start] = Array.from(parent.children)
      expect(edges(positioned as Element, parent).left).toBe(10)
      // A flex-start child of a right-to-left column sits at the right, and its left margin
      // has no effect on that side.
      expect(edges(margin as Element, parent).right).toBe(0)
      expect(edges(start as Element, parent).right).toBe(10)
    })
  })

  describe('onLayout', () => {
    test('fires after mount with the layout, and again after a resize', async () => {
      const onLayout = vi.fn()
      const { rerender } = render(
        <View style={{ padding: 10 }}>
          <View onLayout={onLayout} style={{ width: 50, height: 20 }} />
        </View>,
      )
      await vi.waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))
      expect(onLayout.mock.calls[0]?.[0]).toEqual({
        nativeEvent: { layout: { x: 10, y: 10, width: 50, height: 20 } },
      })

      rerender(
        <View style={{ padding: 10 }}>
          <View onLayout={onLayout} style={{ width: 70, height: 20 }} />
        </View>,
      )
      await vi.waitFor(() => expect(onLayout).toHaveBeenCalledTimes(2))
      expect(onLayout.mock.calls[1]?.[0].nativeEvent.layout.width).toBe(70)
    })

    test('follows a new element, and never reports the removed one', async () => {
      const onLayout = vi.fn()
      const { container, rerender } = render(
        <View onLayout={onLayout} style={{ width: 50, height: 20 }} />,
      )
      await vi.waitFor(() => expect(onLayout).toHaveBeenCalledTimes(1))

      // `href` makes the element an `<a>`, so React replaces it.
      rerender(<View href="#x" onLayout={onLayout} style={{ width: 50, height: 20 }} />)
      expect(container.querySelector('a')).not.toBeNull()
      await vi.waitFor(() => expect(onLayout).toHaveBeenCalledTimes(2))

      rerender(<View href="#x" onLayout={onLayout} style={{ width: 70, height: 20 }} />)
      await vi.waitFor(() => expect(onLayout).toHaveBeenCalledTimes(3))
      const widths = onLayout.mock.calls.map(([event]) => event.nativeEvent.layout.width)
      expect(widths).toEqual([50, 50, 70])
    })

    test('without ResizeObserver, as in jsdom, mounts and does not fire', async () => {
      vi.stubGlobal('ResizeObserver', undefined)
      onTestFinished(() => {
        vi.unstubAllGlobals()
      })
      const onLayout = vi.fn()
      render(<View onLayout={onLayout} style={{ width: 50, height: 20 }} />)
      await new Promise((resolve) => requestAnimationFrame(resolve))
      expect(onLayout).not.toHaveBeenCalled()
    })
  })
})

// The registry of the page makes a rule for the first values of a property only. See
// `MAX_VALUES_OF_PROPERTY`.
const fillTheCap = (): void => {
  for (let top = 0; top < MAX_VALUES_OF_PROPERTY; top += 1) {
    render(<View style={{ top: 2000 + top }} />)
  }
}

const ruleCount = (): number =>
  Array.from(document.styleSheets).reduce((total, sheet) => total + sheet.cssRules.length, 0)

describe('View with a color that only the browser resolves', () => {
  test('applies a system color from PlatformColor, a custom property, and currentColor', () => {
    const { container } = render(
      <View>
        <View
          style={{
            width: 4,
            height: 4,
            backgroundColor: PlatformColor('systemBlue', 'canvastext'),
          }}
        />
        <View style={{ width: 4, height: 4, backgroundColor: 'var(--missing, rgb(255, 0, 0))' }} />
        <View style={{ width: 4, height: 4, backgroundColor: 'currentColor' }} />
      </View>,
    )
    // `currentColor` is the inherited text color.
    first(container).style.color = 'rgb(0, 0, 255)'
    const [system, variable, current] = Array.from(first(container).children).map(
      (element) => getComputedStyle(element).backgroundColor,
    )
    const canvasText = document.createElement('div')
    canvasText.style.backgroundColor = 'canvastext'
    document.body.appendChild(canvasText)
    onTestFinished(() => canvasText.remove())
    expect(system).toBe(getComputedStyle(canvasText).backgroundColor)
    expect(variable).toBe('rgb(255, 0, 0)')
    expect(current).toBe('rgb(0, 0, 255)')
  })
})

describe('View with a style value past the cap of its property', () => {
  test('writes the value into the style attribute, and the element has it', () => {
    fillTheCap()
    const { container } = render(<View style={{ position: 'absolute', top: 7777 }} />)
    const element = first(container)

    expect(element.style.top).toBe('7777px')
    expect(getComputedStyle(element).top).toBe('7777px')
    expect(getComputedStyle(element).position).toBe('absolute')
  })

  test('a value that has its rule keeps the class in a StyleSheet style only', () => {
    fillTheCap()
    // A value with no rule puts `top` past the cap.
    render(<View style={{ top: 7778 }} />)
    const styles = StyleSheet.create({ known: { top: 2000 } })
    const { container } = render(<View style={styles.known} />)
    expect(first(container).getAttribute('style')).toBeNull()
    expect(getComputedStyle(first(container)).top).toBe('2000px')

    // In an inline style object, the value goes into the attribute, so `class` stays the same.
    const { container: moving, rerender } = render(<View style={{ top: 2000 }} />)
    const element = first(moving)
    const className = element.className
    expect(element.style.top).toBe('2000px')
    rerender(<View style={{ top: 7779 }} />)
    expect(element.className).toBe(className)
    expect(getComputedStyle(element).top).toBe('7779px')
  })

  test('the inline longhand beats a shorthand class, and a later render takes it out', () => {
    for (let margin = 0; margin < MAX_VALUES_OF_PROPERTY; margin += 1) {
      render(<View style={{ marginTop: 3000 + margin }} />)
    }
    const { container, rerender } = render(<View style={{ margin: 4, marginTop: 9999 }} />)
    const element = first(container)
    expect(element.style.marginTop).toBe('9999px')
    expect(getComputedStyle(element).marginTop).toBe('9999px')
    expect(getComputedStyle(element).marginBottom).toBe('4px')

    // Past the cap, a value of an inline style object stays inline, also one with a rule.
    rerender(<View style={{ margin: 4, marginTop: 3000 }} />)
    expect(element.style.marginTop).toBe('3000px')
    expect(getComputedStyle(element).marginTop).toBe('3000px')

    rerender(<View style={{ margin: 4 }} />)
    expect(element.style.marginTop).toBe('')
    expect(getComputedStyle(element).marginTop).toBe('4px')
  })

  test('a value that moves adds no rule after the cap', () => {
    const { container, rerender } = render(<View style={{ top: 0 }} />)
    for (let top = 1; top <= MAX_VALUES_OF_PROPERTY + 5; top += 1) {
      rerender(<View style={{ top: 5000 + top }} />)
    }
    const before = ruleCount()
    for (let top = 1; top <= 50; top += 1) rerender(<View style={{ top: 6000 + top }} />)

    expect(ruleCount()).toBe(before)
    expect(getComputedStyle(first(container)).top).toBe('6050px')
  })
})

// As on iOS and Android, `accessible={false}` makes an element no accessibility element: no role,
// no name, no description, and, in a component that you can press, no default tab stop. Its
// children stay as they are. Before 0.3.0 the web ignored the prop.
describe('accessible={false}', () => {
  test('a Pressable has no tab stop, no role, and no name', () => {
    const { container } = render(
      <Pressable accessible={false} role="button" accessibilityLabel="Wire" onPress={() => {}} />,
    )
    const element = first(container)
    expect(element.tagName).toBe('DIV')
    expect(element.tabIndex).toBe(-1)
    expect(element.hasAttribute('role')).toBe(false)
    expect(element.hasAttribute('aria-label')).toBe(false)
  })

  test('an explicit focusable keeps the tab stop, and tabIndex keeps it on a View', () => {
    const { container } = render(
      <View>
        <Pressable accessible={false} focusable onPress={() => {}} />
        <View accessible={false} tabIndex={0} />
      </View>,
    )
    const [pressable, view] = Array.from(first(container).children)
    expect(pressable?.getAttribute('tabindex')).toBe('0')
    expect(view?.getAttribute('tabindex')).toBe('0')
  })

  test('a View renders a plain element, and its children keep their own role and name', () => {
    const { container } = render(
      <View accessible={false} accessibilityRole="button" aria-label="Group">
        <Pressable accessibilityLabel="Child" onPress={() => {}} />
      </View>,
    )
    const element = first(container)
    expect(element.tagName).toBe('DIV')
    expect(element.hasAttribute('role')).toBe(false)
    expect(element.hasAttribute('aria-label')).toBe(false)
    const child = element.firstElementChild
    expect(child?.getAttribute('aria-label')).toBe('Child')
    expect(child?.getAttribute('tabindex')).toBe('0')
  })

  test('a Text that you can press is no link and no tab stop', () => {
    const { container } = render(
      <Text accessible={false} onPress={() => {}}>
        Price
      </Text>,
    )
    const element = first(container)
    expect(element.hasAttribute('role')).toBe(false)
    expect(element.tabIndex).toBe(-1)
    expect(element.textContent).toBe('Price')
  })

  test('a touchable and a Button have no tab stop and no role', () => {
    const { container } = render(
      <View>
        <TouchableOpacity accessible={false} onPress={() => {}} />
        <Button accessible={false} title="Save" onPress={() => {}} />
      </View>,
    )
    const [touchable, button] = Array.from(first(container).children)
    expect((touchable as HTMLElement).tabIndex).toBe(-1)
    expect(button?.tagName).toBe('DIV')
    expect(button?.hasAttribute('role')).toBe(false)
    expect((button as HTMLElement).tabIndex).toBe(-1)
  })

  test('accessible={true} and no prop change nothing', () => {
    const { container } = render(
      <View>
        <Pressable accessible role="button" accessibilityLabel="On" onPress={() => {}} />
        <Pressable role="button" accessibilityLabel="Default" onPress={() => {}} />
      </View>,
    )
    for (const element of Array.from(first(container).children)) {
      expect(element.getAttribute('role')).toBe('button')
      expect(element.hasAttribute('aria-label')).toBe(true)
    }
  })
})
