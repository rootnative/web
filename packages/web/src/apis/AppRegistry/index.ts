import { createElement, type ComponentType, type ReactElement, type ReactNode } from 'react'
import { createRoot, hydrateRoot, type Root } from 'react-dom/client'

import { RESET_SHEET_ID, resetRules } from './resetRules'

// React Native types the root component as `any`, so it can take any props.
// oxlint-disable-next-line typescript/no-explicit-any
type RootComponent = ComponentType<any>

/** A function that returns the root component of an app. */
export type ComponentProvider = () => RootComponent

/** The parameters of `AppRegistry.runApplication` and `AppRegistry.getApplication`. */
export type AppParameters = {
  /** The element that `runApplication` renders into. */
  rootTag?: Element | null
  /** The props of the root component. */
  initialProps?: Readonly<Record<string, unknown>>
  /** `runApplication` hydrates the server HTML in `rootTag`, in place of a new render. */
  hydrate?: boolean
}

/** A function that `runApplication` calls in place of a render. */
export type Runnable = (appParameters: AppParameters) => unknown

/** One app for `AppRegistry.registerConfig`: a component or a run function. */
export type AppConfig = {
  appKey: string
  component?: ComponentProvider
  run?: Runnable
  /** No effect on the web. */
  section?: boolean
}

/** Returns a component that wraps the root component of each app. */
export type WrapperComponentProvider = (
  appParameters: AppParameters,
  appKey: string,
) => ComponentType<{ children?: ReactNode }>

/** Returns the root component of an app from its provider. */
export type ComponentProviderInstrumentationHook = (
  componentProvider: ComponentProvider,
) => RootComponent

/** The result of `AppRegistry.getApplication`, for a render on a server. */
export type Application = {
  element: ReactElement
  getStyleElement: (props?: Readonly<Record<string, unknown>>) => ReactElement
}

type Entry = {
  run: Runnable
  getApplication?: (appParameters: AppParameters) => Application
}

const runnables = new Map<string, Entry>()
const roots = new WeakMap<Element, Root>()
let wrapperComponentProvider: WrapperComponentProvider | undefined
let instrumentationHook: ComponentProviderInstrumentationHook = (componentProvider) =>
  componentProvider()

const notRegistered = (appKey: string): Error =>
  new Error(
    `Application "${appKey}" has not been registered. Call AppRegistry.registerComponent first.`,
  )

const appElement = (
  appKey: string,
  componentProvider: ComponentProvider,
  appParameters: AppParameters,
): ReactElement => {
  const element = createElement(instrumentationHook(componentProvider), appParameters.initialProps)
  const Wrapper = wrapperComponentProvider?.(appParameters, appKey)
  return Wrapper === undefined ? element : createElement(Wrapper, null, element)
}

// Each component renders its CSS as React 19 `<style href precedence>` elements, so a server
// render of the element has its CSS, and React puts it in `<head>`. The browser adopts the three
// style groups by their `data-precedence` on hydration. The style element gives only the reset of
// the document: with it in the server HTML, `body` has no margin before the script runs.
const getStyleElement: Application['getStyleElement'] = (props) =>
  createElement('style', {
    ...props,
    id: RESET_SHEET_ID,
    dangerouslySetInnerHTML: { __html: resetRules.join('\n') },
  })

// A second run on the same element renders into its React root, as React asks.
const render = (
  appKey: string,
  element: ReactElement,
  { rootTag, hydrate }: AppParameters,
): Root => {
  if (!rootTag) throw new Error(`"rootTag" was not provided for appKey "${appKey}".`)
  let root = roots.get(rootTag)
  if (hydrate) {
    root = hydrateRoot(rootTag, element)
  } else {
    root ??= createRoot(rootTag)
    root.render(element)
  }
  roots.set(rootTag, root)
  return root
}

const registerComponent = (appKey: string, componentProvider: ComponentProvider): string => {
  runnables.set(appKey, {
    getApplication: (appParameters) => ({
      element: appElement(appKey, componentProvider, appParameters),
      getStyleElement,
    }),
    run: (appParameters) =>
      render(appKey, appElement(appKey, componentProvider, appParameters), appParameters),
  })
  return appKey
}

const registerRunnable = (appKey: string, run: Runnable): string => {
  runnables.set(appKey, { run })
  return appKey
}

/**
 * React Native's `AppRegistry`, with the members that react-native-web has. `runApplication`
 * renders the root component into a DOM element with React DOM, with no view around it.
 * `getApplication` gives the element and the reset styles of the page for a render on a server.
 */
export const AppRegistry: {
  registerComponent(appKey: string, componentProvider: ComponentProvider): string
  registerRunnable(appKey: string, run: Runnable): string
  registerConfig(config: ReadonlyArray<AppConfig>): void
  getAppKeys(): ReadonlyArray<string>
  runApplication(appKey: string, appParameters: AppParameters): void
  unmountApplicationComponentAtRootTag(rootTag: Element): void
  getApplication(appKey: string, appParameters?: AppParameters): Application
  setWrapperComponentProvider(provider: WrapperComponentProvider): void
  setComponentProviderInstrumentationHook(hook: ComponentProviderInstrumentationHook): void
} = {
  registerComponent,
  registerRunnable,
  registerConfig(config) {
    for (const { appKey, component, run } of config) {
      if (run !== undefined) {
        registerRunnable(appKey, run)
      } else if (component !== undefined) {
        registerComponent(appKey, component)
      } else {
        throw new Error(`AppRegistry.registerConfig: "${appKey}" has no component and no run.`)
      }
    }
  },
  getAppKeys: () => [...runnables.keys()],
  // The root goes back to a caller in JavaScript, as Expo's `AppRegistry` gives it. React
  // Native's type is `void`.
  runApplication(appKey, appParameters) {
    const entry = runnables.get(appKey)
    if (entry === undefined) throw notRegistered(appKey)
    return entry.run(appParameters)
  },
  unmountApplicationComponentAtRootTag(rootTag) {
    roots.get(rootTag)?.unmount()
    roots.delete(rootTag)
  },
  getApplication(appKey, appParameters = {}) {
    const getApplication = runnables.get(appKey)?.getApplication
    if (getApplication === undefined) throw notRegistered(appKey)
    return getApplication(appParameters)
  },
  setWrapperComponentProvider(provider) {
    wrapperComponentProvider = provider
  },
  setComponentProviderInstrumentationHook(hook) {
    instrumentationHook = hook
  },
}
