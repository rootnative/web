import { useInsertionEffect, useState } from 'react'

import { warnOnce } from '../utils/warn'
import { isPanHandler } from './panTouch'
import { createResponder, type GestureResponderHandlers, type ResponderConfig } from './responder'

type ResponderPropName = keyof ResponderConfig

export const responderPropNames: ReadonlyArray<ResponderPropName> = [
  'onStartShouldSetResponder',
  'onStartShouldSetResponderCapture',
  'onMoveShouldSetResponder',
  'onMoveShouldSetResponderCapture',
  'onResponderGrant',
  'onResponderReject',
  'onResponderStart',
  'onResponderMove',
  'onResponderEnd',
  'onResponderRelease',
  'onResponderTerminationRequest',
  'onResponderTerminate',
]

const pickConfig = (props: Record<string, unknown>): ResponderConfig | null => {
  let config: Record<string, unknown> | null = null
  for (const name of responderPropNames) {
    const value = props[name]
    if (typeof value === 'function') (config ??= {})[name] = value
  }
  return config as ResponderConfig | null
}

type Instance = {
  handlers: GestureResponderHandlers
  configure: (config: ResponderConfig | null) => void
}

const createInstance = (config: ResponderConfig): Instance => {
  // The core keeps this object, and each commit replaces its callbacks.
  const held: Record<string, unknown> = { ...config }
  return {
    handlers: createResponder(held as ResponderConfig),
    configure: (next) => {
      for (const name of responderPropNames) held[name] = next?.[name]
    },
  }
}

// React Native's responder props on a host element. With no responder prop, it does nothing.
// Once a prop comes, the responder stays until unmount, and its handlers keep their identity.
export const useResponder = (props: Record<string, unknown>): GestureResponderHandlers | null => {
  let config = pickConfig(props)
  // On native, the handlers of a PanResponder are the same props, so the later ones win. Here they
  // would be two responders on one element.
  if (config !== null && isPanHandler(props['onPointerDownCapture'])) {
    warnOnce(
      'responder-props-with-pan-handlers',
      'A view has the panHandlers of a PanResponder and responder props. The panHandlers win, and the responder props do nothing. Put the callbacks in PanResponder.create.',
    )
    config = null
  }

  const [instance, setInstance] = useState(() => (config === null ? null : createInstance(config)))
  // A prop that comes later. React renders again before it commits.
  if (instance === null && config !== null) setInstance(createInstance(config))

  // A view with no responder prop has a null config and no instance, so its updates skip this.
  useInsertionEffect(() => {
    instance?.configure(config)
  }, [instance, config])

  return config === null || instance === null ? null : instance.handlers
}

// Adds the handlers of a responder to the DOM props. A handler of the app runs first.
export const attachResponder = (
  domProps: Record<string, unknown>,
  handlers: GestureResponderHandlers,
): void => {
  for (const [name, own] of Object.entries(handlers)) {
    const app = domProps[name]
    domProps[name] =
      typeof app === 'function'
        ? (event: unknown) => {
            app(event)
            own(event as never)
          }
        : own
  }
}

// The props without the responder props in `names`. The same object when it has none of them.
export const withoutResponderProps = <T extends object>(
  props: T,
  names: ReadonlyArray<ResponderPropName> = responderPropNames,
): T => {
  if (!names.some((name) => name in props)) return props
  const rest = { ...props } as Record<string, unknown>
  for (const name of names) delete rest[name]
  return rest as T
}
