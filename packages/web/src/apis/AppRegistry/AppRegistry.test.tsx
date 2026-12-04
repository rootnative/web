import { act } from 'react'
import { renderToString } from 'react-dom/server.browser'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { Text } from '../../components/Text'
import { resetStyleRegistry } from '../../style/registry'
import { renderAsServer } from '../../utils/env'
import { AppRegistry, type ComponentProvider } from './index'

const containers: Element[] = []

const rootElement = (): Element => {
  const element = document.createElement('div')
  document.body.append(element)
  containers.push(element)
  return element
}

afterEach(() => {
  for (const element of containers.splice(0)) {
    act(() => AppRegistry.unmountApplicationComponentAtRootTag(element))
    element.remove()
  }
})

const Greeting = ({ name = 'World' }: { name?: string }) => <Text>{`Hello ${name}`}</Text>

describe('AppRegistry', () => {
  test('runApplication renders the root component into rootTag, with the initial props', () => {
    AppRegistry.registerComponent('Greeting', () => Greeting)
    const rootTag = rootElement()

    act(() => AppRegistry.runApplication('Greeting', { rootTag, initialProps: { name: 'Ada' } }))

    expect(rootTag.textContent).toBe('Hello Ada')
    expect(rootTag.firstElementChild?.tagName).toBe('DIV')
  })

  test('a second run on the same element renders into the same root, with no React error', () => {
    AppRegistry.registerComponent('Greeting', () => Greeting)
    const rootTag = rootElement()

    act(() => AppRegistry.runApplication('Greeting', { rootTag }))
    act(() => AppRegistry.runApplication('Greeting', { rootTag, initialProps: { name: 'again' } }))

    expect(rootTag.textContent).toBe('Hello again')
  })

  test('hydrate keeps the server HTML of rootTag', async () => {
    resetStyleRegistry()
    AppRegistry.registerComponent('Greeting', () => Greeting)
    const rootTag = rootElement()
    rootTag.innerHTML = renderAsServer(() =>
      renderToString(AppRegistry.getApplication('Greeting').element),
    )
    const serverText = rootTag.querySelector('.rn-text')

    await act(async () => AppRegistry.runApplication('Greeting', { rootTag, hydrate: true }))

    expect(serverText).not.toBeNull()
    expect(rootTag.querySelector('.rn-text')).toBe(serverText)
    expect(serverText?.textContent).toBe('Hello World')
    resetStyleRegistry()
  })

  test('unmountApplicationComponentAtRootTag unmounts the app', () => {
    AppRegistry.registerComponent('Greeting', () => Greeting)
    const rootTag = rootElement()
    act(() => AppRegistry.runApplication('Greeting', { rootTag }))

    act(() => AppRegistry.unmountApplicationComponentAtRootTag(rootTag))

    expect(rootTag.childNodes).toHaveLength(0)
    expect(() => AppRegistry.unmountApplicationComponentAtRootTag(rootTag)).not.toThrow()
  })

  test('runApplication throws for a missing rootTag and for a key that is not registered', () => {
    AppRegistry.registerComponent('Greeting', () => Greeting)
    expect(() =>
      AppRegistry.runApplication('Greeting', { rootTag: document.getElementById('none') }),
    ).toThrow('"rootTag" was not provided for appKey "Greeting"')
    expect(() => AppRegistry.runApplication('Nothing', { rootTag: rootElement() })).toThrow(
      'Application "Nothing" has not been registered',
    )
  })

  test('registerRunnable: runApplication calls the function with its parameters', () => {
    const run = vi.fn()
    expect(AppRegistry.registerRunnable('Custom', run)).toBe('Custom')
    const parameters = { rootTag: rootElement(), initialProps: { mode: 'test' } }

    AppRegistry.runApplication('Custom', parameters)

    expect(run).toHaveBeenCalledExactlyOnceWith(parameters)
  })

  test('registerConfig registers each component and each run function', () => {
    const run = vi.fn()
    AppRegistry.registerConfig([
      { appKey: 'ConfigComponent', component: () => Greeting },
      { appKey: 'ConfigRun', run },
    ])
    const rootTag = rootElement()

    act(() => AppRegistry.runApplication('ConfigComponent', { rootTag }))
    AppRegistry.runApplication('ConfigRun', { rootTag })

    expect(rootTag.textContent).toBe('Hello World')
    expect(run).toHaveBeenCalledOnce()
    expect(AppRegistry.getAppKeys()).toEqual(
      expect.arrayContaining(['Greeting', 'Custom', 'ConfigComponent', 'ConfigRun']),
    )
    expect(() => AppRegistry.registerConfig([{ appKey: 'Neither' }])).toThrow(
      '"Neither" has no component and no run',
    )
  })

  test('the instrumentation hook gives the root component from its provider', () => {
    const hook = vi.fn((provider: ComponentProvider) => {
      const Component = provider()
      return () => (
        <Text>
          <Component name="hooked" />
        </Text>
      )
    })
    AppRegistry.setComponentProviderInstrumentationHook(hook)
    try {
      AppRegistry.registerComponent('Hooked', () => Greeting)
      const rootTag = rootElement()
      act(() => AppRegistry.runApplication('Hooked', { rootTag }))

      expect(hook).toHaveBeenCalledOnce()
      expect(rootTag.textContent).toBe('Hello hooked')
    } finally {
      AppRegistry.setComponentProviderInstrumentationHook((provider) => provider())
    }
  })
})
