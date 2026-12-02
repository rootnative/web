import type { ReactNode } from 'react'
import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import { describe, expect, test } from 'vitest'

import { View } from '../../components/View'
import { AppRegistry } from './index'
import { resetRules } from './resetRules'

// `getApplication` on a server, with React's own server renderer and no DOM.

const Padded = () => <View style={{ paddingTop: 7 }} />
const Empty = () => null
const Passthrough = ({ children }: { children?: ReactNode }) => children

describe('getApplication', () => {
  test('the element renders its CSS in the three style groups, in order', () => {
    AppRegistry.registerComponent('Padded', () => Padded)
    const html = renderToString(AppRegistry.getApplication('Padded').element)

    const groups = html.match(/<style data-precedence="rootnative-[a-z]+"/g) ?? []
    expect(groups.map((tag) => tag.slice(35, -1))).toEqual(['reset', 'shorthand', 'longhand'])
    expect(html).toContain('padding-top:7px')
    const classNames = html.match(/<div [^>]*class="([^"]*)"/)?.[1]?.split(' ') ?? []
    expect(classNames.length).toBeGreaterThan(0)
    for (const name of classNames) expect(html).toContain(`.${name}`)
  })

  test('keeps the CSS of one render out of the next', () => {
    AppRegistry.registerComponent('Padded', () => Padded)
    AppRegistry.registerComponent('Empty', () => Empty)
    renderToString(AppRegistry.getApplication('Padded').element)

    expect(renderToString(AppRegistry.getApplication('Empty').element)).not.toContain(
      'padding-top:7px',
    )
  })

  test('gives the reset sheet as the style element, with the id of react-native-web', () => {
    AppRegistry.registerComponent('Padded', () => Padded)
    const { getStyleElement } = AppRegistry.getApplication('Padded')

    const html = renderToStaticMarkup(
      <head>{getStyleElement({ key: 'react-native-style', nonce: 'abc' })}</head>,
    )
    expect(html).toBe(
      `<head><style nonce="abc" id="react-native-stylesheet">${resetRules.join('\n')}</style></head>`,
    )
    expect(html).toContain('body{margin:0;}')
  })

  test('the style element needs no props', () => {
    AppRegistry.registerComponent('Padded', () => Padded)
    const { getStyleElement } = AppRegistry.getApplication('Padded')

    expect(renderToStaticMarkup(getStyleElement())).toContain('id="react-native-stylesheet"')
  })

  test('passes the initial props to the component', () => {
    AppRegistry.registerComponent('Named', () => (props: { name: string }) => <p>{props.name}</p>)
    const { element } = AppRegistry.getApplication('Named', { initialProps: { name: 'Ada' } })

    expect(renderToString(element)).toContain('<p>Ada</p>')
  })

  test('wraps the root component with the wrapper of the provider', () => {
    AppRegistry.registerComponent('Wrapped', () => () => <p>app</p>)
    AppRegistry.setWrapperComponentProvider((_parameters, appKey) => {
      const Wrapper = ({ children }: { children?: ReactNode }) => (
        <section data-key={appKey}>{children}</section>
      )
      return Wrapper
    })
    try {
      expect(renderToString(AppRegistry.getApplication('Wrapped').element)).toBe(
        '<section data-key="Wrapped"><p>app</p></section>',
      )
    } finally {
      AppRegistry.setWrapperComponentProvider(() => Passthrough)
    }
  })

  test('throws for a key that is not registered, or that has only a run function', () => {
    AppRegistry.registerRunnable('Runnable', () => {})
    expect(() => AppRegistry.getApplication('Nothing')).toThrow('has not been registered')
    expect(() => AppRegistry.getApplication('Runnable')).toThrow('has not been registered')
  })
})
