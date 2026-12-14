import { describe, expect, test } from 'vitest'

import { StyleSheet as runtimeStyleSheet } from '../../apis/StyleSheet'
import * as runtime from '../../index'
import * as facade from './index'

const { StyleSheet } = facade

describe('StyleSheet of the react-native-web module name', () => {
  test('is a function that gives no class name and the inline style, as Reanimated 4.8 reads it', () => {
    const style = { opacity: 0.5, transform: [{ translateX: 100 }] }
    const options = { writingDirection: 'ltr' }
    const call = StyleSheet as unknown as (style: object, options: object) => unknown[]

    expect(call(style, options)).toEqual(['', { opacity: '0.5', transform: 'translateX(100px)' }])
  })

  test('has the same function as resolve, as react-native-web 0.22 does', () => {
    expect(StyleSheet.resolve([{ width: 10 }, { width: 20 }])).toEqual(['', { width: '20px' }])
  })

  test('gives an empty inline style for no style', () => {
    expect(StyleSheet(null)).toEqual(['', {}])
  })

  test('keeps a start style as a logical property, so it needs no writing direction', () => {
    expect(StyleSheet({ marginStart: 8 })[1]).toEqual({ marginInlineStart: '8px' })
  })

  test('has each member of the StyleSheet of the package', () => {
    for (const name of Object.keys(runtimeStyleSheet) as (keyof typeof runtimeStyleSheet)[]) {
      expect(StyleSheet[name]).toBe(runtimeStyleSheet[name])
    }
  })

  test('the module has each export of the package, and only StyleSheet differs', () => {
    expect(new Set(Object.keys(facade))).toEqual(new Set(Object.keys(runtime)))
    const changed = Object.keys(runtime).filter(
      (name) =>
        (facade as Record<string, unknown>)[name] !== (runtime as Record<string, unknown>)[name],
    )
    expect(changed).toEqual(['StyleSheet'])
  })
})
