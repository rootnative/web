import { LayoutAnimation } from '../../apis/LayoutAnimation'
import type { LayoutAnimationConfig } from '../../apis/LayoutAnimation'
import type {
  MeasureInWindowOnSuccessCallback,
  MeasureLayoutOnSuccessCallback,
  MeasureOnSuccessCallback,
} from '../../components/View/types'
import { withHostMethods } from '../../render/hostMethods'

// A node is a DOM element, as `findNodeHandle` gives it. Anything else has no layout to measure.
const isElement = (node: unknown): node is HTMLElement =>
  typeof (node as { getBoundingClientRect?: unknown } | null | undefined)?.getBoundingClientRect ===
  'function'

type Focusable = { blur?: () => void; focus?: () => void }

/**
 * Compat export. The methods of react-native-web's `UIManager`, on the host methods of this
 * package. A node is the DOM element that `findNodeHandle` gives. A measure calls back at once,
 * and `updateView` writes only `style`, as `setNativeProps` does.
 */
export const UIManager: {
  blur(node: unknown): void
  focus(node: unknown): void
  measure(node: unknown, callback: MeasureOnSuccessCallback): void
  measureInWindow(node: unknown, callback: MeasureInWindowOnSuccessCallback): void
  measureLayout(
    node: unknown,
    relativeToNativeNode: unknown,
    onFail: (() => void) | null | undefined,
    onSuccess: MeasureLayoutOnSuccessCallback,
  ): void
  updateView(node: unknown, props: object): void
  configureNextLayoutAnimation(
    config: LayoutAnimationConfig,
    onAnimationDidEnd?: () => void,
    onAnimationDidFail?: () => void,
  ): void
  setLayoutAnimationEnabledExperimental(enabled?: boolean): void
} = {
  blur(node) {
    ;(node as Focusable | null | undefined)?.blur?.()
  },
  focus(node) {
    ;(node as Focusable | null | undefined)?.focus?.()
  },
  measure(node, callback) {
    if (isElement(node)) withHostMethods(node).measure(callback)
  },
  measureInWindow(node, callback) {
    if (isElement(node)) withHostMethods(node).measureInWindow(callback)
  },
  measureLayout(node, relativeToNativeNode, onFail, onSuccess) {
    if (isElement(node)) {
      withHostMethods(node).measureLayout(
        relativeToNativeNode as Element | number,
        onSuccess,
        onFail ?? undefined,
      )
    } else {
      onFail?.()
    }
  },
  updateView(node, props) {
    if (isElement(node)) withHostMethods(node).setNativeProps(props)
  },
  // react-native-web's `LayoutAnimation` calls this, so both run the one of this package.
  configureNextLayoutAnimation(config, onAnimationDidEnd, onAnimationDidFail) {
    LayoutAnimation.configureNext(config, onAnimationDidEnd, onAnimationDidFail)
  },
  setLayoutAnimationEnabledExperimental() {},
}
