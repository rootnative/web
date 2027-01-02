import {
  Children,
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Key,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
  type UIEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react'

import { AnimatedValue } from '../../apis/Animated/nodes/AnimatedValue'
import { Keyboard } from '../../apis/Keyboard'
import { Platform } from '../../apis/Platform'
import { StyleSheet } from '../../apis/StyleSheet'
import { clearPersistTaps, setPersistTaps } from '../../events/keyboardTaps'
import type { StyleRegistry } from '../../style/registry'
import { splitLayoutProps } from '../../style/splitLayoutProps'
import { useStyleRegistry } from '../../style/StyleRegistryContext'
import { webStyle } from '../../style/webStyle'
import { hasDOM } from '../../utils/env'
import { withoutResponderProps } from '../../events/useResponder'
import { useViewElement, View } from '../View'
import type { LayoutChangeEvent } from '../View/types'
import { describeScroll } from './describeScroll'
import { HORIZONTAL, ScrollViewContext, VERTICAL } from './ScrollViewContext'
import { snapPositions, snapTarget, type SnapAlignment, type SnapConfig } from './snap'
import type { HostInstance } from '../View/types'
import type {
  ScrollEvent,
  ScrollToOptions,
  ScrollViewInstance,
  ScrollViewProps,
  ScrollViewStickyHeaderInstance,
} from './types'

export type {
  NativeScrollEvent,
  NativeScrollPoint,
  NativeScrollRectangle,
  NativeScrollSize,
  ScrollEvent,
  ScrollToOptions,
  ScrollViewInstance,
  ScrollViewProps,
  ScrollViewStickyHeaderInstance,
  ScrollViewStickyHeaderProps,
} from './types'

const scrollerStyle = webStyle({
  flexGrow: 1,
  flexShrink: 1,
  overflowX: 'hidden',
  overflowY: 'auto',
  WebkitOverflowScrolling: 'touch',
})

const horizontalScrollerStyle = webStyle({
  flexDirection: 'row',
  overflowX: 'auto',
  overflowY: 'hidden',
})

const disabledScrollerStyle = webStyle({ overflowX: 'hidden', overflowY: 'hidden' })

// With maintainVisibleContentPosition, the ScrollView moves the scroll offset itself, so the
// scroll anchoring of the browser must not move it too.
const noScrollAnchorStyle = webStyle({ overflowAnchor: 'none' })

// The base of the box that wraps the scroller, as React Native's on Android.
const refreshAreaStyle = Object.freeze({ flexGrow: 1, flexShrink: 1 })

const horizontalContentStyle = Object.freeze({ flexDirection: 'row' })

const centerContentStyle = Object.freeze({ flexGrow: 1, justifyContent: 'center' })

// Children.toArray prefixes every key, which remounts non-sticky siblings when the first sticky
// header comes or goes. A flat array with no empty items keeps its original keys.
const stickyChildren = (children: ReactNode): ReactNode[] =>
  Array.isArray(children) &&
  children.every((child) => child != null && typeof child !== 'boolean' && !Array.isArray(child))
    ? children
    : Children.toArray(children)

const stickyStyle = webStyle({ position: 'sticky', top: 0, zIndex: 10 })

const invertedStickyStyle = webStyle({ position: 'sticky', bottom: 0, zIndex: 10 })

const hiddenScrollbarClass = (registry: StyleRegistry): string =>
  registry.staticClass('rn-scrollbar-none', [
    '.rn-scrollbar-none{scrollbar-width:none;-ms-overflow-style:none}',
    '.rn-scrollbar-none::-webkit-scrollbar{display:none}',
  ])

const supportsScrollEnd = hasDOM() && 'onscrollend' in window

// For browsers without the scrollend event.
const SCROLL_END_DELAY = 150

// A mouse wheel scrolls in steps, and the browser can fire scrollend after each step. So a scroll
// with the wheel ends only when no wheel event came for this long, and a spin snaps once.
const WHEEL_END_DELAY = 150

const behaviorFor = (animated: boolean | undefined): ScrollBehavior =>
  animated !== false && !Platform.isDisableAnimations ? 'smooth' : 'auto'

const isReactNativeScrollTo = (value: unknown): value is ScrollToOptions =>
  typeof value === 'object' &&
  value !== null &&
  ('x' in value || 'y' in value || 'animated' in value)

const domScrollTo = (element: HTMLElement, options: ScrollToOptions): void => {
  const init: globalThis.ScrollToOptions = { behavior: behaviorFor(options.animated) }
  if (options.x !== undefined) init.left = options.x
  if (options.y !== undefined) init.top = options.y
  element.scrollTo(init)
}

type Phase = 'idle' | 'drag' | 'released' | 'momentum'

type FlowAxis = { horizontal: boolean; rtl: boolean }

// The offset of a child from the start of the flow: from the top, from the left, or from the
// right in a right-to-left row.
const flowStart = (child: HTMLElement, content: HTMLElement, axis: FlowAxis): number => {
  if (!axis.horizontal) return child.offsetTop
  return axis.rtl ? content.offsetWidth - child.offsetLeft - child.offsetWidth : child.offsetLeft
}

const flowLength = (child: HTMLElement, axis: FlowAxis): number =>
  axis.horizontal ? child.offsetWidth : child.offsetHeight

// A right-to-left scroller has scrollLeft of 0 or less (CSSOM View).
const scrollFlow = (scroller: HTMLElement, axis: FlowAxis): number => {
  if (!axis.horizontal) return scroller.scrollTop
  return axis.rtl ? -scroller.scrollLeft : scroller.scrollLeft
}

const setScrollFlow = (scroller: HTMLElement, axis: FlowAxis, offset: number): void => {
  if (!axis.horizontal) scroller.scrollTop = offset
  else scroller.scrollLeft = axis.rtl ? -offset : offset
}

type Sequence = {
  phase: Phase
  pointerDown: boolean
  // The identifiers of the touches that started in the scroller and haven't ended.
  touches: Set<number>
  lastEvent: ScrollEvent | null
  lastOffset: number
  timer: ReturnType<typeof setTimeout> | undefined
  // The settle at the end of the snap's own scroll is skipped. A wheel or a pointer takes the
  // scroll from the snap, so it clears this, and the list snaps again after it.
  snapping: boolean
  scrolling: boolean
  lastScrollAt: number
  wheelTimer: ReturnType<typeof setTimeout> | undefined
  // The parent of the snap markers, while the browser's scroll snap is on.
  snapLayer: HTMLElement | null
}

// If a scroll event comes after the scrollend of its scroll, nothing turns `scrolling` off. So a
// scroller with no scroll event for SCROLL_END_DELAY counts as stopped.
const isScrolling = (state: Sequence): boolean =>
  state.scrolling && performance.now() - state.lastScrollAt < SCROLL_END_DELAY

const isHeld = (state: Sequence): boolean => state.pointerDown || state.touches.size > 0

type SnapProps = {
  horizontal: boolean
  pagingEnabled: boolean
  snapToInterval: number | undefined
  snapToOffsets: ReadonlyArray<number> | undefined
  snapToAlignment: SnapAlignment
  snapToStart: boolean
  snapToEnd: boolean
  disableIntervalMomentum: boolean
}

const hasSnap = (props: SnapProps): boolean =>
  props.snapToOffsets !== undefined || props.snapToInterval !== undefined || props.pagingEnabled

const flowAxis = (element: HTMLElement, horizontal: boolean): FlowAxis => ({
  horizontal,
  rtl: horizontal && getComputedStyle(element).direction === 'rtl',
})

const snapConfig = (props: SnapProps, viewport: number): SnapConfig => ({
  offsets: props.snapToOffsets,
  interval: props.pagingEnabled ? viewport : props.snapToInterval,
  alignment: props.snapToAlignment,
  snapToStart: props.snapToStart,
  snapToEnd: props.snapToEnd,
})

// The browser's scroll snap needs an element at each snap offset. A long list gets this many on
// each side of the scroll offset.
const SNAP_MARKERS_EACH_SIDE = 100

const snapMarker = (position: number, horizontal: boolean, stop: boolean): HTMLElement => {
  const marker = document.createElement('div')
  const along = horizontal ? 'inset-inline-start' : 'inset-block-start'
  const across = horizontal ? 'inset-block-start' : 'inset-inline-start'
  marker.style.cssText =
    `position:absolute;${along}:${position}px;${across}:0;width:1px;height:1px;` +
    `scroll-snap-align:start;scroll-snap-stop:${stop ? 'always' : 'normal'}`
  return marker
}

// With a finger, a pen, or the wheel, the browser's own scroll snap stops the scroll on a snap
// offset as part of the fling, as on native, so the list doesn't glide back after it stops. It's
// on only during that input: at rest, a change of the content makes the browser snap again, and
// that moves the list.
const startBrowserSnap = (element: HTMLElement, state: Sequence, props: SnapProps): void => {
  if (!hasSnap(props)) return
  const { horizontal } = props
  const viewport = horizontal ? element.clientWidth : element.clientHeight
  const positions = snapPositions(
    scrollFlow(element, flowAxis(element, horizontal)),
    viewport,
    horizontal ? element.scrollWidth : element.scrollHeight,
    snapConfig(props, viewport),
    SNAP_MARKERS_EACH_SIDE,
  )
  if (positions.length === 0) return
  const layer = state.snapLayer ?? document.createElement('div')
  layer.setAttribute('aria-hidden', 'true')
  layer.style.cssText =
    'position:absolute;inset-block-start:0;inset-inline-start:0;width:0;height:0;' +
    'pointer-events:none'
  layer.replaceChildren(
    ...positions.map((position) => snapMarker(position, horizontal, props.disableIntervalMomentum)),
  )
  if (layer.parentNode !== element) element.append(layer)
  element.style.scrollSnapType = horizontal ? 'x mandatory' : 'y mandatory'
  state.snapLayer = layer
}

const stopBrowserSnap = (element: HTMLElement, state: Sequence): void => {
  if (state.snapLayer === null) return
  state.snapLayer.remove()
  state.snapLayer = null
  element.style.scrollSnapType = ''
}

type VisibleContentPosition = NonNullable<ScrollViewProps['maintainVisibleContentPosition']>

// The child that maintainVisibleContentPosition keeps in place, and its offset when the
// ScrollView saw it last.
type ScrollAnchor = { element: HTMLElement; start: number }

type ScrollHandlers = Pick<
  ScrollViewProps,
  | 'onKeyboardDidHide'
  | 'onKeyboardDidShow'
  | 'onKeyboardWillHide'
  | 'onKeyboardWillShow'
  | 'onScroll'
  | 'onScrollBeginDrag'
  | 'onScrollEndDrag'
  | 'onMomentumScrollBegin'
  | 'onMomentumScrollEnd'
>

// React Native's ScrollView sets these four itself, so the app's do nothing.
const scrollViewOwnResponderProps = [
  'onStartShouldSetResponder',
  'onStartShouldSetResponderCapture',
  'onResponderTerminationRequest',
  'onResponderReject',
] as const

function ScrollViewComponent(props: ScrollViewProps): ReactElement {
  const {
    centerContent,
    children,
    contentContainerStyle,
    contentOffset,
    horizontal = false,
    invertStickyHeaders,
    keyboardDismissMode,
    onContentSizeChange,
    onKeyboardDidHide,
    onKeyboardDidShow,
    onKeyboardWillHide,
    onKeyboardWillShow,
    onLayout,
    onMomentumScrollBegin,
    onMomentumScrollEnd,
    onPointerDown,
    onScroll,
    onScrollBeginDrag,
    onScrollEndDrag,
    onTouchStartCapture,
    onWheel,
    pagingEnabled,
    ref,
    refreshControl,
    scrollEnabled = true,
    showsHorizontalScrollIndicator = true,
    showsVerticalScrollIndicator = true,
    snapToAlignment = 'start',
    snapToEnd = true,
    snapToInterval,
    snapToOffsets,
    snapToStart = true,
    StickyHeaderComponent,
    stickyHeaderHiddenOnScroll,
    stickyHeaderIndices,
    style,
    // Native only.
    alwaysBounceHorizontal: _alwaysBounceHorizontal,
    alwaysBounceVertical: _alwaysBounceVertical,
    automaticallyAdjustContentInsets: _automaticallyAdjustContentInsets,
    automaticallyAdjustKeyboardInsets: _automaticallyAdjustKeyboardInsets,
    automaticallyAdjustsScrollIndicatorInsets: _automaticallyAdjustsScrollIndicatorInsets,
    bounces: _bounces,
    bouncesZoom: _bouncesZoom,
    canCancelContentTouches: _canCancelContentTouches,
    contentInset: _contentInset,
    contentInsetAdjustmentBehavior: _contentInsetAdjustmentBehavior,
    decelerationRate: _decelerationRate,
    directionalLockEnabled: _directionalLockEnabled,
    disableIntervalMomentum,
    disableScrollViewPanResponder: _disableScrollViewPanResponder,
    endFillColor: _endFillColor,
    fadingEdgeLength: _fadingEdgeLength,
    indicatorStyle: _indicatorStyle,
    keyboardShouldPersistTaps,
    maintainVisibleContentPosition,
    maximumZoomScale: _maximumZoomScale,
    minimumZoomScale: _minimumZoomScale,
    nestedScrollEnabled: _nestedScrollEnabled,
    onScrollToTop: _onScrollToTop,
    overScrollMode: _overScrollMode,
    persistentScrollbar: _persistentScrollbar,
    pinchGestureEnabled: _pinchGestureEnabled,
    removeClippedSubviews: _removeClippedSubviews,
    scrollEventThrottle: _scrollEventThrottle,
    scrollIndicatorInsets: _scrollIndicatorInsets,
    scrollPerfTag: _scrollPerfTag,
    scrollToOverflowEnabled: _scrollToOverflowEnabled,
    scrollsToTop: _scrollsToTop,
    snapToIntervalMomentum: _snapToIntervalMomentum,
    zoomScale: _zoomScale,
    ...rest
  } = props

  const registry = useStyleRegistry()
  const scroller = useRef<HostInstance | null>(null)
  const content = useRef<HostInstance | null>(null)

  // The latest handlers, for the listeners an effect owns. The first value comes from the first
  // render: the browser can fire the scroll event of a scroll in a layout effect, such as the
  // initial scroll index of a list, before React runs the passive effects.
  const latestHandlers: ScrollHandlers = {
    onKeyboardDidHide,
    onKeyboardDidShow,
    onKeyboardWillHide,
    onKeyboardWillShow,
    onScroll,
    onScrollBeginDrag,
    onScrollEndDrag,
    onMomentumScrollBegin,
    onMomentumScrollEnd,
  }
  const handlers = useRef(latestHandlers)
  useEffect(() => {
    handlers.current = latestHandlers
  })

  // As on native, the four props follow the events of `Keyboard`. Only a ScrollView with one of
  // them listens: the first listener of `Keyboard` starts its watch of the page.
  const listensToKeyboard =
    onKeyboardDidHide !== undefined ||
    onKeyboardDidShow !== undefined ||
    onKeyboardWillHide !== undefined ||
    onKeyboardWillShow !== undefined
  useEffect(() => {
    if (!listensToKeyboard) return
    const subscriptions = [
      Keyboard.addListener('keyboardDidHide', (event) =>
        handlers.current.onKeyboardDidHide?.(event),
      ),
      Keyboard.addListener('keyboardDidShow', (event) =>
        handlers.current.onKeyboardDidShow?.(event),
      ),
      Keyboard.addListener('keyboardWillHide', (event) =>
        handlers.current.onKeyboardWillHide?.(event),
      ),
      Keyboard.addListener('keyboardWillShow', (event) =>
        handlers.current.onKeyboardWillShow?.(event),
      ),
    ]
    return () => {
      for (const subscription of subscriptions) subscription.remove()
    }
  }, [listensToKeyboard])

  const snap = useRef({
    horizontal,
    pagingEnabled: pagingEnabled === true,
    snapToInterval,
    snapToOffsets,
    snapToAlignment,
    snapToStart,
    snapToEnd,
    disableIntervalMomentum: disableIntervalMomentum === true,
    keyboardDismissMode,
    stickyHeaderHiddenOnScroll: stickyHeaderHiddenOnScroll === true,
  })
  useEffect(() => {
    snap.current = {
      horizontal,
      pagingEnabled: pagingEnabled === true,
      snapToInterval,
      snapToOffsets,
      snapToAlignment,
      snapToStart,
      snapToEnd,
      disableIntervalMomentum: disableIntervalMomentum === true,
      keyboardDismissMode,
      stickyHeaderHiddenOnScroll: stickyHeaderHiddenOnScroll === true,
    }
  })

  // The scroll sequence: drag, release, momentum, settle. Pointer state and
  // the phase live in refs, so a scroll frame never renders.
  const sequence = useRef<Sequence>({
    phase: 'idle',
    pointerDown: false,
    touches: new Set(),
    lastEvent: null,
    lastOffset: 0,
    timer: undefined,
    snapping: false,
    scrolling: false,
    lastScrollAt: 0,
    wheelTimer: undefined,
    snapLayer: null,
  })
  const stickyHeaders = useRef<HTMLElement[]>([])
  // For StickyHeaderComponent, as in React Native: the scroll offset as an Animated value, the
  // layout y of each header, and the ref of each header, by key.
  const [scrollValue] = useState(() => new AnimatedValue(contentOffset?.y ?? 0))
  const [headerLayoutYs, setHeaderLayoutYs] = useState<ReadonlyMap<Key, number>>(new Map())
  const headerRefs = useRef(new Map<Key, ScrollViewStickyHeaderInstance>())
  const [layoutHeight, setLayoutHeight] = useState<number | undefined>(undefined)

  // maintainVisibleContentPosition: the latest config, the axis, the sticky children, and the
  // anchor.
  const anchoring = useRef<{
    config: VisibleContentPosition | undefined
    axis: FlowAxis
    sticky: ReadonlySet<number> | undefined
    anchor: ScrollAnchor | null
  }>({ config: undefined, axis: { horizontal, rtl: false }, sticky: undefined, anchor: null })

  // React Native's rule: the first child at or after minIndexForVisible that is partly or fully
  // visible. A sticky child moves while it's stuck, so it's never the anchor.
  const captureAnchor = useCallback((): void => {
    const state = anchoring.current
    const element = scroller.current
    const contentNode = content.current
    state.anchor = null
    if (state.config === undefined || element === null || contentNode === null) return
    const offset = scrollFlow(element, state.axis)
    const childNodes = contentNode.children
    for (
      let index = Math.max(0, state.config.minIndexForVisible);
      index < childNodes.length;
      index++
    ) {
      const child = childNodes[index]
      if (!(child instanceof HTMLElement) || state.sticky?.has(index) === true) continue
      const start = flowStart(child, contentNode, state.axis)
      if (start + flowLength(child, state.axis) > offset || index === childNodes.length - 1) {
        state.anchor = { element: child, start }
        return
      }
    }
  }, [])

  // After the content changes: the scroll offset moves as far as the anchor moved.
  const keepAnchorInPlace = useCallback((): void => {
    const state = anchoring.current
    const element = scroller.current
    const contentNode = content.current
    const { anchor, config, axis } = state
    if (
      config !== undefined &&
      anchor !== null &&
      element !== null &&
      contentNode !== null &&
      anchor.element.parentElement === contentNode
    ) {
      const delta = flowStart(anchor.element, contentNode, axis) - anchor.start
      if (Math.abs(delta) > 0.5) {
        const offset = scrollFlow(element, axis)
        setScrollFlow(element, axis, offset + delta)
        // An offset that was near the start before the change goes to the start, as on native.
        const threshold = config.autoscrollToTopThreshold
        if (threshold != null && offset <= threshold) {
          domScrollTo(element, axis.horizontal ? { x: 0 } : { y: 0 })
        }
      }
    }
    captureAnchor()
  }, [captureAnchor])

  const refreshEvent = useCallback((): ScrollEvent | null => {
    const state = sequence.current
    const element = scroller.current
    if (state.lastEvent === null || element === null) return null
    Object.assign(state.lastEvent.nativeEvent, describeScroll(element))
    return state.lastEvent
  }, [])

  const settle = useCallback((): void => {
    const state = sequence.current
    const element = scroller.current
    if (element === null) return
    if (isHeld(state) && state.phase === 'drag') return

    if (state.phase === 'momentum') {
      const event = refreshEvent()
      if (event !== null) handlers.current.onMomentumScrollEnd?.(event)
    }
    state.phase = 'idle'

    if (state.snapLayer !== null) {
      // The browser snapped this scroll. A finger that is still down keeps its snap on.
      state.snapping = false
      if (isHeld(state)) return
      stopBrowserSnap(element, state)
      // If the browser's snap stopped short of a snap offset, the snap below finishes it. On a
      // snap offset, it does nothing.
    } else if (state.snapping) {
      state.snapping = false
      return
    }
    const config = snap.current
    if (!hasSnap(config)) return
    const axis = flowAxis(element, config.horizontal)
    const viewport = axis.horizontal ? element.clientWidth : element.clientHeight
    const target = snapTarget(
      scrollFlow(element, axis),
      viewport,
      axis.horizontal ? element.scrollWidth : element.scrollHeight,
      snapConfig(config, viewport),
    )
    if (target === undefined) return
    state.snapping = true
    domScrollTo(element, axis.horizontal ? { x: axis.rtl ? -target : target } : { y: target })
  }, [refreshEvent])

  const endScroll = useCallback((): void => {
    const state = sequence.current
    state.scrolling = false
    if (state.wheelTimer === undefined) settle()
  }, [settle])

  const release = useCallback((): void => {
    const state = sequence.current
    if (isHeld(state)) return
    if (state.phase === 'drag') {
      state.phase = 'released'
      const scrollEvent = refreshEvent()
      if (scrollEvent !== null) handlers.current.onScrollEndDrag?.(scrollEvent)
    }
    // After a press with no scroll, or a drag whose scroll ended while the pointer was down, no
    // scrollend comes, so nothing else settles. The browser can still snap after a touch, so
    // this waits.
    setTimeout(() => {
      const element = scroller.current
      if (element === null || isHeld(state) || isScrolling(state)) return
      if (state.phase === 'released') settle()
      else if (state.phase === 'idle') stopBrowserSnap(element, state)
    }, SCROLL_END_DELAY)
  }, [refreshEvent, settle])

  const handleScroll = (event: UIEvent<HTMLElement>): void => {
    const element = event.currentTarget
    if (event.target !== element) return
    const state = sequence.current
    const scrollEvent = event as unknown as ScrollEvent
    Object.assign(scrollEvent.nativeEvent, describeScroll(element))
    state.lastEvent = scrollEvent
    state.scrolling = true
    state.lastScrollAt = performance.now()

    const config = snap.current
    const offset = config.horizontal ? element.scrollLeft : element.scrollTop
    const delta = offset - state.lastOffset
    state.lastOffset = offset
    if (StickyHeaderComponent !== undefined && !config.horizontal) scrollValue.setValue(offset)

    if (state.phase === 'idle') {
      if (isHeld(state)) {
        state.phase = 'drag'
        handlers.current.onScrollBeginDrag?.(scrollEvent)
        if (config.keyboardDismissMode === 'on-drag') {
          const active = document.activeElement
          if (active instanceof HTMLElement && active !== document.body) active.blur()
        }
      } else {
        state.phase = 'momentum'
        handlers.current.onMomentumScrollBegin?.(scrollEvent)
      }
    } else if (state.phase === 'released') {
      state.phase = 'momentum'
      handlers.current.onMomentumScrollBegin?.(scrollEvent)
    }

    if (config.stickyHeaderHiddenOnScroll && !config.horizontal && delta !== 0) {
      const hidden = delta > 0
      for (const header of stickyHeaders.current) {
        header.style.transition = 'transform 150ms'
        header.style.transform = hidden ? 'translateY(-100%)' : ''
      }
    }

    handlers.current.onScroll?.(scrollEvent)
    if (anchoring.current.config !== undefined) captureAnchor()

    if (!supportsScrollEnd) {
      if (state.timer !== undefined) clearTimeout(state.timer)
      state.timer = setTimeout(endScroll, SCROLL_END_DELAY)
    }
  }

  const handleScrollEnd = (event: UIEvent<HTMLElement>): void => {
    if (event.target !== event.currentTarget) return
    endScroll()
  }

  const handleWheel = (event: ReactWheelEvent<HTMLElement>): void => {
    onWheel?.(event)
    const state = sequence.current
    state.snapping = false
    const element = scroller.current
    if (element !== null && state.snapLayer === null) startBrowserSnap(element, state, snap.current)
    // While the timer runs, scrollend doesn't settle, so the timer settles when the scroll stops.
    const wheelStopped = (): void => {
      if (isScrolling(state)) {
        state.wheelTimer = setTimeout(wheelStopped, SCROLL_END_DELAY)
        return
      }
      state.wheelTimer = undefined
      settle()
    }
    if (state.wheelTimer !== undefined) clearTimeout(state.wheelTimer)
    state.wheelTimer = setTimeout(wheelStopped, WHEEL_END_DELAY)
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLElement>): void => {
    onPointerDown?.(event)
    const state = sequence.current
    if (state.pointerDown) return
    state.pointerDown = true
    state.snapping = false
    const element = scroller.current
    // A mouse moves the list only on the scrollbar, and the snap after the scroll does that well.
    if (element !== null && event.pointerType !== 'mouse') {
      startBrowserSnap(element, state, snap.current)
    }

    const pointerUp = (): void => {
      window.removeEventListener('pointerup', pointerUp)
      window.removeEventListener('pointercancel', pointerUp)
      state.pointerDown = false
      release()
    }
    window.addEventListener('pointerup', pointerUp)
    window.addEventListener('pointercancel', pointerUp)
  }

  // A browser sends pointercancel when it takes a touch for its own pan, before the first scroll
  // event. So a finger stays down until its touch ends. The browser sends the end of a touch to
  // the element where it started, also when that element has left the page, so the listener goes
  // on that element.
  const handleTouchStart = (event: ReactTouchEvent<HTMLElement>): void => {
    onTouchStartCapture?.(event)
    const { touches } = sequence.current
    // A touch whose end never came here, for example because a listener stopped the event.
    const active = new Set(Array.from(event.touches, (touch) => touch.identifier))
    for (const identifier of touches) if (!active.has(identifier)) touches.delete(identifier)

    for (const { identifier, target } of Array.from(event.changedTouches)) {
      touches.add(identifier)
      const touchEnd = (ended: Event): void => {
        const { changedTouches } = ended as TouchEvent
        if (!Array.from(changedTouches).some((touch) => touch.identifier === identifier)) return
        target.removeEventListener('touchend', touchEnd)
        target.removeEventListener('touchcancel', touchEnd)
        if (touches.delete(identifier) && touches.size === 0) release()
      }
      target.addEventListener('touchend', touchEnd)
      target.addEventListener('touchcancel', touchEnd)
    }
  }

  useEffect(() => {
    const state = sequence.current
    return () => {
      if (state.timer !== undefined) clearTimeout(state.timer)
      if (state.wheelTimer !== undefined) clearTimeout(state.wheelTimer)
    }
  }, [])

  const onContentLayout =
    onContentSizeChange === undefined
      ? undefined
      : (event: LayoutChangeEvent) =>
          onContentSizeChange(event.nativeEvent.layout.width, event.nativeEvent.layout.height)

  const stickySet =
    stickyHeaderIndices !== undefined && stickyHeaderIndices.length > 0 && !horizontal
      ? new Set(stickyHeaderIndices)
      : undefined
  const setStickyHeader = useCallback((node: HTMLElement | null) => {
    const list = stickyHeaders.current
    if (node === null) return
    if (!list.includes(node)) list.push(node)
    return () => {
      const index = list.indexOf(node)
      if (index !== -1) list.splice(index, 1)
    }
  }, [])

  const childArray =
    stickyHeaderIndices !== undefined && !horizontal ? stickyChildren(children) : undefined
  let items: ReactNode = childArray ?? children
  if (stickySet !== undefined && StickyHeaderComponent !== undefined && childArray !== undefined) {
    // As in React Native: the component places each header itself, with the props below.
    const indices = stickyHeaderIndices ?? []
    const keyAt = (index: number | undefined): Key | undefined => {
      const child = index === undefined ? undefined : childArray[index]
      return isValidElement(child) && child.key !== null ? child.key : undefined
    }
    items = childArray.map((child, index) => {
      if (!stickySet.has(index) || !isValidElement(child)) return child
      const key = child.key ?? `sticky-${index}`
      const indexOfIndex = indices.indexOf(index)
      const nextKey = keyAt(indices[indexOfIndex + 1])
      return (
        <StickyHeaderComponent
          key={key}
          ref={(instance: ScrollViewStickyHeaderInstance | null) => {
            if (instance === null) headerRefs.current.delete(key)
            else headerRefs.current.set(key, instance)
          }}
          nextHeaderLayoutY={nextKey === undefined ? undefined : headerLayoutYs.get(nextKey)}
          onLayout={(event: LayoutChangeEvent) => {
            const layoutY = event.nativeEvent.layout.y
            setHeaderLayoutYs((ys) =>
              ys.get(key) === layoutY ? ys : new Map(ys).set(key, layoutY),
            )
            const previousKey = keyAt(indices[indexOfIndex - 1])
            const previous =
              previousKey === undefined ? undefined : headerRefs.current.get(previousKey)
            previous?.setNextHeaderY?.(layoutY)
          }}
          scrollAnimatedValue={scrollValue}
          inverted={invertStickyHeaders}
          hiddenOnScroll={stickyHeaderHiddenOnScroll}
          scrollViewHeight={layoutHeight}
        >
          {child}
        </StickyHeaderComponent>
      )
    })
  } else if (stickySet !== undefined && childArray !== undefined) {
    items = childArray.map((child, index) =>
      stickySet.has(index) ? (
        <View
          key={isValidElement(child) && child.key !== null ? child.key : `sticky-${index}`}
          ref={setStickyHeader}
          style={invertStickyHeaders === true ? invertedStickyStyle : stickyStyle}
        >
          {child}
        </View>
      ) : (
        child
      ),
    )
  }

  const contentElement = (
    <View
      ref={content}
      onLayout={onContentLayout}
      style={[
        horizontal && horizontalContentStyle,
        centerContent === true && centerContentStyle,
        contentContainerStyle,
      ]}
    >
      <ScrollViewContext.Provider value={horizontal ? HORIZONTAL : VERTICAL}>
        {items}
      </ScrollViewContext.Provider>
    </View>
  )

  const hideScrollbar = horizontal ? !showsHorizontalScrollIndicator : !showsVerticalScrollIndicator

  // As on Android: the refresh control wraps the scroller, so it takes the props that place the
  // box, and the scroller fills it.
  const split =
    refreshControl === undefined ? undefined : splitLayoutProps(StyleSheet.flatten(style))

  const scrollerElement = useViewElement(
    {
      ...withoutResponderProps(rest, scrollViewOwnResponderProps),
      ref: scroller,
      style: [
        scrollerStyle,
        horizontal && horizontalScrollerStyle,
        !scrollEnabled && disabledScrollerStyle,
        maintainVisibleContentPosition != null && noScrollAnchorStyle,
        split === undefined ? style : split.inner,
      ],
      // As in React Native, an inverted list gives its height to each custom sticky header.
      onLayout:
        invertStickyHeaders === true && StickyHeaderComponent !== undefined
          ? (event: LayoutChangeEvent) => {
              setLayoutHeight(event.nativeEvent.layout.height)
              onLayout?.(event)
            }
          : onLayout,
      onScroll: handleScroll,
      onScrollEnd: handleScrollEnd,
      onPointerDown: handlePointerDown,
      onTouchStartCapture: handleTouchStart,
      onWheel: handleWheel,
      children: contentElement,
    },
    hideScrollbar ? hiddenScrollbarClass(registry) : undefined,
  )

  // After useViewElement: its handle fills `scroller` in the same layout phase,
  // and layout effects run in hook order.
  useLayoutEffect(() => {
    const element = scroller.current
    if (element === null) return
    setPersistTaps(element, keyboardShouldPersistTaps)
    return () => clearPersistTaps(element)
  }, [keyboardShouldPersistTaps])

  const offsetX = contentOffset?.x
  const offsetY = contentOffset?.y
  useLayoutEffect(() => {
    const element = scroller.current
    if (element === null || (offsetX === undefined && offsetY === undefined)) return
    if (offsetX !== undefined) element.scrollLeft = offsetX
    if (offsetY !== undefined) element.scrollTop = offsetY
    sequence.current.lastOffset = horizontal ? element.scrollLeft : element.scrollTop
  }, [offsetX, offsetY, horizontal])

  // After each render: keep the anchor in place, then take the anchor again.
  useLayoutEffect(() => {
    const state = anchoring.current
    const element = scroller.current
    state.config = maintainVisibleContentPosition ?? undefined
    state.sticky = stickySet
    if (state.config === undefined) {
      state.anchor = null
      return
    }
    state.axis = {
      horizontal,
      rtl: horizontal && element !== null && getComputedStyle(element).direction === 'rtl',
    }
    keepAnchorInPlace()
  })

  // A change of the content that no render of the ScrollView makes, such as an image that loads.
  const anchoringEnabled = maintainVisibleContentPosition != null
  useEffect(() => {
    const contentNode = content.current
    if (!anchoringEnabled || contentNode === null || typeof ResizeObserver === 'undefined') {
      return
    }
    const observer = new ResizeObserver(keepAnchorInPlace)
    observer.observe(contentNode)
    return () => observer.disconnect()
  }, [anchoringEnabled, keepAnchorInPlace])

  useImperativeHandle(ref, () => {
    const element = scroller.current as HTMLElement
    // jsdom, which a Jest test uses, has no scrollTo on an element. There a scroll does nothing.
    const nativeScrollTo: HTMLElement['scrollTo'] =
      typeof element.scrollTo === 'function' ? element.scrollTo.bind(element) : () => {}
    const instance = element as ScrollViewInstance
    const methods: Pick<
      ScrollViewInstance,
      | 'scrollTo'
      | 'scrollToEnd'
      | 'flashScrollIndicators'
      | 'getScrollResponder'
      | 'getScrollableNode'
      | 'getInnerViewNode'
      | 'getInnerViewRef'
      | 'getNativeScrollRef'
    > = {
      scrollTo: ((first?: unknown, second?: unknown) => {
        if (isReactNativeScrollTo(first)) domScrollTo(element, first)
        else if (typeof first === 'number' && typeof second === 'number') {
          nativeScrollTo(first, second)
        } else nativeScrollTo(first as globalThis.ScrollToOptions)
      }) as ScrollViewInstance['scrollTo'],
      scrollToEnd: (options) => {
        const animated = options?.animated
        if (horizontal) {
          // A right-to-left scroller ends at the lowest `scrollLeft`, below 0.
          const end = element.scrollWidth - element.clientWidth
          domScrollTo(element, { x: flowAxis(element, true).rtl ? -end : end, animated })
        } else domScrollTo(element, { y: element.scrollHeight, animated })
      },
      flashScrollIndicators: () => {},
      getScrollResponder: () => instance,
      getScrollableNode: () => element,
      getInnerViewNode: () => content.current,
      getInnerViewRef: () => content.current,
      getNativeScrollRef: () => element,
    }
    return Object.assign(instance, methods)
  }, [horizontal])

  return refreshControl === undefined || split === undefined
    ? scrollerElement
    : cloneElement(
        refreshControl as ReactElement<{ style?: unknown }>,
        { style: [refreshAreaStyle, split.outer] },
        scrollerElement,
      )
}

export const ScrollView: typeof ScrollViewComponent & { Context: typeof ScrollViewContext } =
  Object.assign(ScrollViewComponent, { Context: ScrollViewContext })
