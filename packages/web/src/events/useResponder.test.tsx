import { act, type ReactNode } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { cdp, server } from 'vitest/browser'

import { PanResponder, resetPanResponder } from '../apis/PanResponder'
import { Image } from '../components/Image'
import { Pressable } from '../components/Pressable'
import { ScrollView } from '../components/ScrollView'
import { Text } from '../components/Text'
import { TextInput } from '../components/TextInput'
import { TouchableHighlight } from '../components/TouchableHighlight'
import { TouchableOpacity } from '../components/TouchableOpacity'
import { View } from '../components/View'
import type { ResponderProps } from '../components/View/types'
import { cleanup, render } from '../test/render'
import { canTouch, sendTouch } from '../test/touch'
import { resetWarnings } from '../utils/warn'

afterEach(() => {
  cleanup()
  resetPanResponder()
})

type PointerKind = 'mouse' | 'touch' | 'pen'

const pointer = (
  element: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  x: number,
  y: number,
  pointerType: PointerKind = 'touch',
  button: number = type === 'pointerdown' ? 0 : -1,
): void => {
  act(() => {
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType,
        isPrimary: true,
        button,
        clientX: x,
        clientY: y,
      }),
    )
  })
}

const byTestId = (container: HTMLElement, id: string): HTMLElement =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement

const yes = (): boolean => true
const no = (): boolean => false
const square = { width: 100, height: 100 }

// A spy for each responder prop, in the order of the calls.
const recorder = (
  overrides: ResponderProps = {},
): {
  props: ResponderProps
  log: string[]
  calls: Record<string, number>
  terminateEvents: unknown[]
} => {
  const log: string[] = []
  const calls: Record<string, number> = {}
  const terminateEvents: unknown[] = []
  const record = (name: string, result?: () => boolean) => (): boolean | undefined => {
    log.push(name)
    calls[name] = (calls[name] ?? 0) + 1
    return result?.()
  }
  const props: Record<string, unknown> = {
    onResponderGrant: record('grant'),
    onResponderReject: record('reject'),
    onResponderStart: record('start'),
    onResponderMove: record('move'),
    onResponderEnd: record('end'),
    onResponderRelease: record('release'),
    onResponderTerminate: (event: unknown) => {
      terminateEvents.push(event)
      record('terminate')()
    },
    ...overrides,
  }
  for (const [name, value] of Object.entries(overrides)) {
    if (typeof value !== 'function') continue
    if (name.includes('Should')) props[name] = record(name, value as () => boolean)
    if (name === 'onResponderTerminationRequest') {
      props[name] = record('terminationRequest', value as () => boolean)
    }
  }
  return { props: props as ResponderProps, log, calls, terminateEvents }
}

describe('the responder props of View', () => {
  test.each<PointerKind>(['mouse', 'touch', 'pen'])(
    'a %s press: grant, start, move, end, release, in order',
    (kind) => {
      const view = recorder({ onStartShouldSetResponder: yes })
      const { container } = render(<View testID="view" style={square} {...view.props} />)
      const element = byTestId(container, 'view')
      pointer(element, 'pointerdown', 10, 10, kind)
      pointer(element, 'pointermove', 20, 10, kind)
      pointer(element, 'pointerup', 20, 10, kind)
      expect(view.log).toEqual([
        'onStartShouldSetResponder',
        'grant',
        'start',
        'move',
        'end',
        'release',
      ])
    },
  )

  test.each([
    { name: 'middle', button: 1 },
    { name: 'right', button: 2 },
  ])('a $name mouse button drag starts no responder', ({ button }) => {
    const view = recorder({
      onStartShouldSetResponder: yes,
      onStartShouldSetResponderCapture: yes,
      onMoveShouldSetResponder: yes,
      onMoveShouldSetResponderCapture: yes,
    })
    const { container } = render(<View testID="view" style={square} {...view.props} />)
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10, 'mouse', button)
    pointer(element, 'pointermove', 20, 10, 'mouse', -1)
    pointer(element, 'pointerup', 20, 10, 'mouse', button)
    expect(view.log).toEqual([])
  })

  test('the event has the touch fields of React Native', () => {
    const onResponderGrant = vi.fn()
    const { container } = render(
      <View
        testID="view"
        style={square}
        onStartShouldSetResponder={yes}
        onResponderGrant={onResponderGrant}
      />,
    )
    const element = byTestId(container, 'view')
    const rect = element.getBoundingClientRect()
    pointer(element, 'pointerdown', rect.left + 10, rect.top + 20)
    const event = onResponderGrant.mock.calls[0]?.[0] as {
      nativeEvent: { locationX: number; locationY: number; touches: unknown[] }
    }
    expect(event.nativeEvent.locationX).toBe(10)
    expect(event.nativeEvent.locationY).toBe(20)
    expect(event.nativeEvent.touches).toHaveLength(1)
    pointer(element, 'pointerup', 0, 0)
  })

  test('a move can grant, and that move is a move of the new responder', () => {
    const view = recorder({ onMoveShouldSetResponder: yes })
    const { container } = render(<View testID="view" style={square} {...view.props} />)
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    expect(view.calls['grant']).toBeUndefined()
    pointer(element, 'pointermove', 20, 10)
    expect(view.log).toEqual(['onMoveShouldSetResponder', 'grant', 'move'])
    pointer(element, 'pointerup', 20, 10)
  })

  test('a capture yes on the outer view wins, and the inner view is not asked', () => {
    const outer = recorder({ onStartShouldSetResponderCapture: yes })
    const inner = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(
      <View style={square} {...outer.props}>
        <View testID="inner" style={{ width: 50, height: 50 }} {...inner.props} />
      </View>,
    )
    pointer(byTestId(container, 'inner'), 'pointerdown', 10, 10)
    expect(outer.calls['grant']).toBe(1)
    expect(inner.log).toEqual([])
  })

  test('with no capture yes, the deepest view wins, and the outer view is not asked', () => {
    const outer = recorder({ onStartShouldSetResponder: yes })
    const inner = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(
      <View style={square} {...outer.props}>
        <View testID="inner" style={{ width: 50, height: 50 }} {...inner.props} />
      </View>,
    )
    pointer(byTestId(container, 'inner'), 'pointerdown', 10, 10)
    expect(inner.calls['grant']).toBe(1)
    expect(outer.log).toEqual([])
  })

  test.each([
    { allows: true, outcome: 'the outer view takes the gesture' },
    { allows: false, outcome: 'the inner view keeps the gesture' },
  ])('a termination request answered $allows: $outcome', ({ allows }) => {
    const outer = recorder({ onMoveShouldSetResponderCapture: yes })
    const inner = recorder({
      onStartShouldSetResponder: yes,
      onResponderTerminationRequest: () => allows,
    })
    const { container } = render(
      <View style={square} {...outer.props}>
        <View testID="inner" style={{ width: 50, height: 50 }} {...inner.props} />
      </View>,
    )
    const target = byTestId(container, 'inner')
    pointer(target, 'pointerdown', 10, 10)
    pointer(target, 'pointermove', 20, 10)
    expect(inner.calls['terminationRequest']).toBe(1)
    if (allows) {
      expect(inner.calls['terminate']).toBe(1)
      expect(outer.calls['grant']).toBe(1)
      expect(outer.calls['move']).toBe(1)
      expect(outer.calls['reject']).toBeUndefined()
    } else {
      expect(inner.calls['terminate']).toBeUndefined()
      expect(outer.calls['grant']).toBeUndefined()
      expect(outer.calls['reject']).toBe(1)
    }
    pointer(target, 'pointerup', 20, 10)
    expect((allows ? outer : inner).calls['release']).toBe(1)
  })

  test('a PanResponder inside a responder view takes the gesture from it, and the other way', () => {
    const outer = recorder({ onMoveShouldSetResponderCapture: yes })
    const panGrant = vi.fn()
    const panTerminate = vi.fn()
    const inner = PanResponder.create({
      onStartShouldSetPanResponder: yes,
      onPanResponderGrant: panGrant,
      onPanResponderTerminate: panTerminate,
    })
    const { container } = render(
      <View style={square} {...outer.props}>
        <View testID="pan" style={{ width: 50, height: 50 }} {...inner.panHandlers} />
      </View>,
    )
    const target = byTestId(container, 'pan')
    pointer(target, 'pointerdown', 10, 10)
    expect(panGrant).toHaveBeenCalledTimes(1)
    pointer(target, 'pointermove', 20, 10)
    expect(panTerminate).toHaveBeenCalledTimes(1)
    expect(outer.calls['grant']).toBe(1)
    pointer(target, 'pointerup', 20, 10)
    cleanup()
    resetPanResponder()

    const outerPan = vi.fn()
    const pan = PanResponder.create({
      onMoveShouldSetPanResponderCapture: yes,
      onPanResponderGrant: outerPan,
    })
    const view = recorder({ onStartShouldSetResponder: yes })
    const second = render(
      <View style={square} {...pan.panHandlers}>
        <View testID="view" style={{ width: 50, height: 50 }} {...view.props} />
      </View>,
    )
    const inside = byTestId(second.container, 'view')
    pointer(inside, 'pointerdown', 10, 10)
    expect(view.calls['grant']).toBe(1)
    pointer(inside, 'pointermove', 20, 10)
    expect(view.calls['terminate']).toBe(1)
    expect(outerPan).toHaveBeenCalledTimes(1)
    pointer(inside, 'pointerup', 20, 10)
  })

  test('a Pressable inside a responder view takes the tap', () => {
    const outer = recorder({ onStartShouldSetResponder: yes })
    const onPress = vi.fn()
    const { container } = render(
      <View style={square} {...outer.props}>
        <Pressable testID="button" style={{ width: 50, height: 50 }} onPress={onPress} />
      </View>,
    )
    const button = byTestId(container, 'button')
    pointer(button, 'pointerdown', 10, 10, 'mouse')
    pointer(button, 'pointerup', 10, 10, 'mouse')
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(outer.log).toEqual([])
  })

  test('a callback that changes between renders is the one that runs', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { container, rerender } = render(
      <View
        testID="view"
        style={square}
        onStartShouldSetResponder={yes}
        onResponderGrant={first}
      />,
    )
    rerender(
      <View
        testID="view"
        style={square}
        onStartShouldSetResponder={yes}
        onResponderGrant={second}
      />,
    )
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
    pointer(element, 'pointerup', 10, 10)
  })

  test("the app's own pointer handler runs too, and no prop reaches the element", () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const onPointerDown = vi.fn()
    const view = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(
      <View testID="view" style={square} onPointerDown={onPointerDown} {...view.props} />,
    )
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(view.calls['grant']).toBe(1)
    expect(element.getAttributeNames().filter((name) => /responder/i.test(name))).toEqual([])
    expect(error).not.toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    pointer(element, 'pointerup', 10, 10)
    error.mockRestore()
    warn.mockRestore()
  })

  test('panHandlers and responder props on one view: a warning, and the panHandlers win', () => {
    resetWarnings()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const panGrant = vi.fn()
    const pan = PanResponder.create({
      onStartShouldSetPanResponder: yes,
      onPanResponderGrant: panGrant,
    })
    const view = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(
      <View testID="view" style={square} {...pan.panHandlers} {...view.props} />,
    )
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    expect(panGrant).toHaveBeenCalledTimes(1)
    expect(view.log).toEqual([])
    expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([
      expect.stringContaining('A view has the panHandlers of a PanResponder and responder props'),
    ])
    pointer(element, 'pointerup', 10, 10)
    warn.mockRestore()
  })
})

describe('the responder props on other components', () => {
  test('a Text and an Image take them as a View does', () => {
    const text = recorder({ onStartShouldSetResponder: yes })
    const image = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(
      <View>
        <Text testID="text" {...text.props}>
          Drag
        </Text>
        <Image testID="image" style={square} {...image.props} />
      </View>,
    )
    pointer(byTestId(container, 'text'), 'pointerdown', 5, 5)
    pointer(byTestId(container, 'text'), 'pointerup', 5, 5)
    pointer(byTestId(container, 'image'), 'pointerdown', 5, 5)
    pointer(byTestId(container, 'image'), 'pointerup', 5, 5)
    expect(text.log).toEqual(['onStartShouldSetResponder', 'grant', 'start', 'end', 'release'])
    expect(image.log).toEqual(['onStartShouldSetResponder', 'grant', 'start', 'end', 'release'])
  })

  test('the press responder of a Pressable, a touchable, or a pressable Text sets them, so the app props do nothing', () => {
    // A capture yes asks before the press responder claims the pointer, so only the strip keeps
    // it out.
    const pressable = recorder({ onStartShouldSetResponderCapture: yes })
    const opacity = recorder({ onStartShouldSetResponderCapture: yes })
    const highlight = recorder({ onStartShouldSetResponderCapture: yes })
    const text = recorder({ onStartShouldSetResponderCapture: yes })
    const onPress = vi.fn()
    const { container } = render(
      <View>
        <Pressable testID="button" style={square} onPress={onPress} {...pressable.props} />
        <TouchableOpacity testID="opacity" style={square} onPress={onPress} {...opacity.props} />
        <TouchableHighlight
          testID="highlight"
          style={square}
          onPress={onPress}
          {...highlight.props}
        >
          <View style={square} />
        </TouchableHighlight>
        <Text testID="link" onPress={onPress} {...text.props}>
          Link
        </Text>
      </View>,
    )
    for (const id of ['button', 'opacity', 'highlight', 'link']) {
      const element = byTestId(container, id)
      const { left, top } = element.getBoundingClientRect()
      pointer(element, 'pointerdown', left + 2, top + 2, 'mouse')
      pointer(element, 'pointermove', left + 3, top + 2, 'mouse')
      pointer(element, 'pointerup', left + 3, top + 2, 'mouse')
    }
    expect(onPress).toHaveBeenCalledTimes(4)
    for (const props of [pressable, opacity, highlight, text]) expect(props.log).toEqual([])
  })

  test('a TextInput ignores them, as on native', () => {
    const field = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(<TextInput testID="field" {...(field.props as object)} />)
    const element = byTestId(container, 'field')
    pointer(element, 'pointerdown', 5, 5)
    pointer(element, 'pointerup', 5, 5)
    expect(field.log).toEqual([])
  })

  test('a ScrollView sets the start and the termination props itself, and takes the rest', () => {
    const scroll = recorder({ onStartShouldSetResponder: yes, onMoveShouldSetResponder: yes })
    const { container } = render(
      <ScrollView testID="scroll" style={square} {...scroll.props}>
        <View style={{ height: 300 }} />
      </ScrollView>,
    )
    const element = byTestId(container, 'scroll')
    pointer(element, 'pointerdown', 10, 10)
    expect(scroll.log).toEqual([])
    pointer(element, 'pointermove', 10, 20)
    expect(scroll.log).toEqual(['onMoveShouldSetResponder', 'grant', 'move'])
    pointer(element, 'pointerup', 10, 20)
  })
})

// A tap as a browser sends it: the pointer events, then the `mousedown` that moves the focus.
const tap = (target: Element): MouseEvent => {
  const touch = {
    bubbles: true,
    cancelable: true,
    pointerId: 9,
    isPrimary: true,
    pointerType: 'touch',
  }
  const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  act(() => {
    target.dispatchEvent(new PointerEvent('pointerdown', touch))
    target.dispatchEvent(new PointerEvent('pointerup', touch))
    target.dispatchEvent(down)
  })
  return down
}

describe('the touch rules of a responder view', () => {
  test("a responder view counts as a responder for keyboardShouldPersistTaps='handled'", () => {
    const view = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(
      <View>
        <TextInput testID="field" />
        <ScrollView keyboardShouldPersistTaps="handled">
          <View testID="responder" style={{ height: 40 }} {...view.props} />
          <View testID="plain" style={{ height: 40 }} />
        </ScrollView>
      </View>,
    )
    act(() => byTestId(container, 'field').focus())
    expect(tap(byTestId(container, 'responder')).defaultPrevented).toBe(true)
    expect(view.calls['grant']).toBe(1)
    expect(tap(byTestId(container, 'plain')).defaultPrevented).toBe(false)
  })

  test.skipIf(!canTouch).each([
    { blocks: true, returns: 'true' },
    { blocks: false, returns: 'nothing' },
  ])('onResponderGrant that returns $returns: the touch scroll stops $blocks', ({ blocks }) => {
    const { container } = render(
      <View
        testID="view"
        style={square}
        onStartShouldSetResponder={yes}
        onResponderGrant={() => (blocks ? true : undefined)}
      />,
    )
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    sendTouch(element, 'touchstart', 10, 10)
    pointer(element, 'pointermove', 10, 30)
    expect(sendTouch(element, 'touchmove', 10, 30).defaultPrevented).toBe(blocks)
    pointer(element, 'pointerup', 10, 30)
    sendTouch(element, 'touchend', 10, 30)
  })

  test.skipIf(!canTouch)(
    'a view that asks on a move holds the touch where nothing scrolls; a plain view never does',
    () => {
      const view = recorder({ onMoveShouldSetResponder: no })
      const { container } = render(
        <View>
          <View testID="responder" style={square} {...view.props} />
          <View testID="plain" style={square} />
        </View>,
      )
      const root = document.documentElement
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth)
      const responder = byTestId(container, 'responder')
      pointer(responder, 'pointerdown', 10, 10)
      sendTouch(responder, 'touchstart', 10, 10)
      pointer(responder, 'pointermove', 30, 12)
      expect(sendTouch(responder, 'touchmove', 30, 12).defaultPrevented).toBe(true)
      pointer(responder, 'pointerup', 30, 12)
      sendTouch(responder, 'touchend', 30, 12)

      const plain = byTestId(container, 'plain')
      pointer(plain, 'pointerdown', 10, 10)
      sendTouch(plain, 'touchstart', 10, 10)
      pointer(plain, 'pointermove', 30, 12)
      expect(sendTouch(plain, 'touchmove', 30, 12).defaultPrevented).toBe(false)
      pointer(plain, 'pointerup', 30, 12)
      sendTouch(plain, 'touchend', 30, 12)
    },
  )
})

// A text input, a multiline one, and an element with `contenteditable`.
const fields = (): ReactNode => (
  <>
    <TextInput testID="input" />
    <TextInput testID="textarea" multiline />
    <View testID="editable" ref={(node) => node?.setAttribute('contenteditable', 'true')} />
  </>
)

describe('a touch that starts in a text field', () => {
  test('a view above gets no bubble yes at the start, as above a TextInput on native', () => {
    const view = recorder({ onStartShouldSetResponder: yes })
    const { container } = render(<View {...view.props}>{fields()}</View>)
    for (const id of ['input', 'textarea', 'editable']) {
      const target = byTestId(container, id)
      pointer(target, 'pointerdown', 5, 5)
      pointer(target, 'pointerup', 5, 5)
    }
    expect(view.log).toEqual([])
  })

  test('a PanResponder above gets no bubble yes either', () => {
    const grant = vi.fn()
    const pan = PanResponder.create({
      onStartShouldSetPanResponder: yes,
      onPanResponderGrant: grant,
    })
    const { container } = render(<View {...pan.panHandlers}>{fields()}</View>)
    const target = byTestId(container, 'input')
    pointer(target, 'pointerdown', 5, 5)
    pointer(target, 'pointerup', 5, 5)
    expect(grant).not.toHaveBeenCalled()
  })

  test('a capture yes still takes it, and so does a move yes, as on native', () => {
    const capture = recorder({ onStartShouldSetResponderCapture: yes })
    const first = render(<View {...capture.props}>{fields()}</View>)
    const input = byTestId(first.container, 'input')
    pointer(input, 'pointerdown', 5, 5)
    expect(capture.calls['grant']).toBe(1)
    pointer(input, 'pointerup', 5, 5)
    cleanup()
    resetPanResponder()

    const move = recorder({ onMoveShouldSetResponder: yes })
    const second = render(<View {...move.props}>{fields()}</View>)
    const field = byTestId(second.container, 'input')
    pointer(field, 'pointerdown', 5, 5)
    expect(move.calls['grant']).toBeUndefined()
    pointer(field, 'pointermove', 15, 5)
    expect(move.log).toEqual(['onMoveShouldSetResponder', 'grant', 'move'])
    pointer(field, 'pointerup', 15, 5)
  })

  test.runIf(server.browser === 'chromium')(
    'a mouse drag in the field still selects its text in Chromium',
    async () => {
      const view = recorder({ onStartShouldSetResponder: yes })
      const { container } = render(
        <View {...view.props}>
          <TextInput testID="input" defaultValue="hello world" style={{ width: 200 }} />
        </View>,
      )
      const element = byTestId(container, 'input') as HTMLInputElement
      const rect = element.getBoundingClientRect()
      // CDP takes the point in the page of the test runner, which holds this page in a frame.
      const runner = window.frameElement?.getBoundingClientRect() ?? { left: 0, top: 0 }
      const y = runner.top + rect.top + rect.height / 2
      const session = cdp()
      const mouse = (kind: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x: number) =>
        session.send('Input.dispatchMouseEvent', {
          type: kind,
          x: runner.left + rect.left + x,
          y,
          button: 'left',
          buttons: kind === 'mouseReleased' ? 0 : 1,
          clickCount: 1,
        })
      await mouse('mousePressed', 2)
      for (let x = 20; x <= 160; x += 20) await mouse('mouseMoved', x)
      await mouse('mouseReleased', 160)
      await vi.waitFor(() =>
        expect((element.selectionEnd ?? 0) - (element.selectionStart ?? 0)).toBeGreaterThan(3),
      )
      expect(view.log).toEqual([])
    },
  )
})

describe('the web ends of a gesture, as in react-native-web', () => {
  test.each([
    { allows: true, outcome: 'ends it' },
    { allows: false, outcome: 'keeps it' },
  ])('the context menu asks first, and a yes $outcome', ({ allows }) => {
    const view = recorder({
      onStartShouldSetResponder: yes,
      onResponderTerminationRequest: () => allows,
    })
    const { container } = render(<View testID="view" style={square} {...view.props} />)
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    act(() => {
      element.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))
    })
    expect(view.calls['terminationRequest']).toBe(1)
    expect(view.calls['terminate']).toBe(allows ? 1 : undefined)
    pointer(element, 'pointermove', 20, 10)
    expect(view.calls['move']).toBe(allows ? undefined : 1)
    pointer(element, 'pointerup', 20, 10)
  })

  test('a blur of the window ends it with no request, also for a PanResponder', () => {
    const view = recorder({
      onStartShouldSetResponder: yes,
      onResponderTerminationRequest: () => false,
    })
    const { container } = render(<View testID="view" style={square} {...view.props} />)
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    act(() => {
      window.dispatchEvent(new FocusEvent('blur'))
    })
    expect(view.calls['terminationRequest']).toBeUndefined()
    expect(view.calls['terminate']).toBe(1)
    const event = view.terminateEvents[0] as { nativeEvent: { touches: unknown[] } }
    expect(event.nativeEvent.touches).toHaveLength(1)
    pointer(element, 'pointerup', 10, 10)
    cleanup()
    resetPanResponder()

    const terminate = vi.fn()
    const pan = PanResponder.create({
      onStartShouldSetPanResponder: yes,
      onPanResponderTerminate: terminate,
    })
    const second = render(<View testID="pan" style={square} {...pan.panHandlers} />)
    const panElement = byTestId(second.container, 'pan')
    pointer(panElement, 'pointerdown', 10, 10)
    act(() => {
      window.dispatchEvent(new FocusEvent('blur'))
    })
    expect(terminate).toHaveBeenCalledTimes(1)
    pointer(panElement, 'pointerup', 10, 10)
  })

  test('a scroll around the view ends it; its own scroll and a scroll beside it do not', async () => {
    const view = recorder({ onStartShouldSetResponder: yes })
    const scrollable = { height: 100, overflow: 'scroll' } as const
    const { container } = render(
      <View>
        <View testID="around" style={scrollable}>
          <View testID="view" style={[scrollable, { width: 100 }]} {...view.props}>
            <View style={{ height: 300 }} />
          </View>
          <View style={{ height: 300 }} />
        </View>
        <View testID="beside" style={scrollable}>
          <View style={{ height: 300 }} />
        </View>
      </View>,
    )
    const element = byTestId(container, 'view')
    pointer(element, 'pointerdown', 10, 10)
    const scrollOf = async (id: string): Promise<void> => {
      const target = byTestId(container, id)
      const scrolled = new Promise((resolve) =>
        target.addEventListener('scroll', resolve, { once: true }),
      )
      target.scrollTop += 20
      await scrolled
    }
    await scrollOf('view')
    await scrollOf('beside')
    expect(view.calls['terminate']).toBeUndefined()
    await scrollOf('around')
    expect(view.calls['terminate']).toBe(1)
    pointer(element, 'pointerup', 10, 10)
  })

  test('the listeners for the ends exist only while a view holds a gesture', () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    try {
      const view = recorder({ onStartShouldSetResponder: yes })
      const { container } = render(<View testID="view" style={square} {...view.props} />)
      const types = (spy: typeof add): unknown[] => spy.mock.calls.map((call) => call[0])
      expect(types(add)).not.toContain('scroll')
      const element = byTestId(container, 'view')
      pointer(element, 'pointerdown', 10, 10)
      expect(types(add)).toEqual(expect.arrayContaining(['scroll', 'contextmenu']))
      expect(types(remove)).not.toContain('scroll')
      pointer(element, 'pointerup', 10, 10)
      expect(types(remove)).toEqual(expect.arrayContaining(['scroll', 'contextmenu']))
    } finally {
      add.mockRestore()
      remove.mockRestore()
    }
  })
})
