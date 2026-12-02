import { createRef, type ReactElement, type Ref } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { LayoutAnimation } from '../../apis/LayoutAnimation'
import { View } from '../../components/View'
import type { HostInstance } from '../../components/View/types'
import { cleanup, render } from '../../test/render'
import { findNodeHandle } from '../findNodeHandle'
import { UIManager } from './index'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// An outer box at (30, 40) in the window, and an inner box at (10, 5) inside it.
const Boxes = ({
  outer,
  inner,
}: {
  outer?: Ref<HostInstance>
  inner: Ref<HostInstance>
}): ReactElement => (
  <View ref={outer} style={{ position: 'absolute', left: 30, top: 40, width: 200, height: 100 }}>
    <View ref={inner} style={{ marginLeft: 10, marginTop: 5, width: 50, height: 20 }} />
  </View>
)

describe('UIManager', () => {
  test('measure gives the place in the parent, the size, and the place in the window', () => {
    const inner = createRef<HostInstance>()
    render(<Boxes inner={inner} />)
    const callback = vi.fn()
    UIManager.measure(findNodeHandle(inner), callback)
    expect(callback).toHaveBeenCalledExactlyOnceWith(10, 5, 50, 20, 40, 45)
  })

  test('measureInWindow gives the place in the window and the size', () => {
    const inner = createRef<HostInstance>()
    render(<Boxes inner={inner} />)
    const callback = vi.fn()
    UIManager.measureInWindow(findNodeHandle(inner), callback)
    expect(callback).toHaveBeenCalledExactlyOnceWith(40, 45, 50, 20)
  })

  test('measureLayout gives the place in an ancestor', () => {
    const outer = createRef<HostInstance>()
    const inner = createRef<HostInstance>()
    render(<Boxes outer={outer} inner={inner} />)
    const onSuccess = vi.fn()
    const onFail = vi.fn()
    UIManager.measureLayout(findNodeHandle(inner), findNodeHandle(outer), onFail, onSuccess)
    expect(onSuccess).toHaveBeenCalledExactlyOnceWith(10, 5, 50, 20)
    expect(onFail).not.toHaveBeenCalled()
  })

  test('a node that is not an element measures nothing, and measureLayout fails', () => {
    const callback = vi.fn()
    const onFail = vi.fn()
    UIManager.measure(42, callback)
    UIManager.measureInWindow(null, callback)
    UIManager.measureLayout(undefined, null, onFail, callback)
    expect(callback).not.toHaveBeenCalled()
    expect(onFail).toHaveBeenCalledOnce()
  })

  test('updateView writes the style inline', () => {
    const ref = createRef<HostInstance>()
    render(<View ref={ref} style={{ opacity: 1 }} />)
    const element = findNodeHandle(ref) as HTMLElement
    UIManager.updateView(element, { style: { opacity: 0.5 } })
    expect(element.style.opacity).toBe('0.5')
    expect(getComputedStyle(element).opacity).toBe('0.5')
  })

  test('focus and blur move the focus of the element', () => {
    const input = document.createElement('input')
    document.body.append(input)
    UIManager.focus(input)
    expect(document.activeElement).toBe(input)
    UIManager.blur(input)
    expect(document.activeElement).not.toBe(input)
    input.remove()
    expect(() => UIManager.focus(null)).not.toThrow()
  })

  test('configureNextLayoutAnimation calls LayoutAnimation.configureNext', () => {
    const configureNext = vi.spyOn(LayoutAnimation, 'configureNext').mockImplementation(() => {})
    const config = { duration: 300 }
    const onEnd = vi.fn()
    const onFail = vi.fn()

    UIManager.configureNextLayoutAnimation(config, onEnd, onFail)

    expect(configureNext).toHaveBeenCalledExactlyOnceWith(config, onEnd, onFail)
    expect(UIManager.setLayoutAnimationEnabledExperimental(true)).toBeUndefined()
  })
})
