import { afterAll, afterEach, beforeEach, describe, expect, test } from 'vitest'
import { page } from 'vitest/browser'

import { StyleSheet } from '../apis/StyleSheet'
import { compileStyle, compileStyleProps } from './compile'
import {
  getStyleRegistry,
  LONGHAND_PRECEDENCE,
  MAX_VALUES_OF_PROPERTY,
  resetStyleRegistry,
  SHORTHAND_PRECEDENCE,
} from './registry'

const initial = { width: window.innerWidth, height: window.innerHeight }
const WIDTHS = [500, 700, 900] as const

const elements: HTMLElement[] = []

const elementWith = (className: string, style?: Readonly<Record<string, string>>): HTMLElement => {
  const element = document.createElement('div')
  element.className = className
  Object.assign(element.style, style)
  document.body.appendChild(element)
  elements.push(element)
  return element
}

// The computed value of `property` at each width of `WIDTHS`.
const atEachWidth = async (element: HTMLElement, property: string): Promise<string[]> => {
  const values: string[] = []
  for (const width of WIDTHS) {
    await page.viewport(width, 800)
    values.push(getComputedStyle(element).getPropertyValue(property))
  }
  return values
}

const groupRules = (precedence: string): string[] =>
  Array.from(
    document.querySelectorAll<HTMLStyleElement>(`style[data-precedence="${precedence}"]`),
  ).flatMap((element) =>
    Array.from((element.sheet as CSSStyleSheet).cssRules).map((rule) => rule.cssText),
  )

beforeEach(resetStyleRegistry)

afterEach(() => {
  for (const element of elements) element.remove()
  elements.length = 0
  resetStyleRegistry()
})

afterAll(async () => {
  await page.viewport(initial.width, initial.height)
})

describe('the rules of unstable_minWidth', () => {
  test('a value applies from its width up, and the largest width wins', async () => {
    const styles = StyleSheet.create({
      box: {
        paddingTop: 16,
        opacity: 0.5,
        unstable_minWidth: { 600: { paddingTop: 24 }, 840: { paddingTop: 32 } },
      },
    })
    const element = elementWith(compileStyle(styles.box))
    expect(await atEachWidth(element, 'padding-top')).toEqual(['16px', '24px', '32px'])
    expect(await atEachWidth(element, 'opacity')).toEqual(['0.5', '0.5', '0.5'])
  })

  test('a value with no plain value applies only from its width up', async () => {
    const element = elementWith(compileStyle({ unstable_minWidth: { 600: { paddingTop: 24 } } }))
    expect(await atEachWidth(element, 'padding-top')).toEqual(['0px', '24px', '24px'])
  })

  test('the limit of a range is the width itself', async () => {
    const element = elementWith(
      compileStyle({ paddingTop: 16, unstable_minWidth: { 600: { paddingTop: 24 } } }),
    )
    await page.viewport(599, 800)
    expect(getComputedStyle(element).paddingTop).toBe('16px')
    await page.viewport(600, 800)
    expect(getComputedStyle(element).paddingTop).toBe('24px')
  })

  test('the order in which the rules are made does not change the result', async () => {
    const wide = { unstable_minWidth: { 840: { paddingTop: 32 } } }
    const medium = { unstable_minWidth: { 600: { paddingTop: 24 } } }
    const all = {
      paddingTop: 16,
      unstable_minWidth: { 600: { paddingTop: 24 }, 840: { paddingTop: 32 } },
    }
    const results: string[][] = []
    for (const order of [
      [wide, medium, all],
      [medium, wide, all],
      [all, wide, medium],
    ]) {
      resetStyleRegistry()
      for (const style of order) compileStyle(style)
      const mediumOnly = elementWith(compileStyle(medium))
      const element = elementWith(compileStyle(all))
      results.push(await atEachWidth(element, 'padding-top'))
      expect(await atEachWidth(mediumOnly, 'padding-top')).toEqual(['0px', '24px', '24px'])
    }
    expect(results).toEqual([
      ['16px', '24px', '32px'],
      ['16px', '24px', '32px'],
      ['16px', '24px', '32px'],
    ])
  })

  test('a longhand wins over a shorthand of a width, as in one style', async () => {
    const element = elementWith(
      compileStyle({ paddingTop: 4, unstable_minWidth: { 600: { padding: 8 } } }),
    )
    expect(await atEachWidth(element, 'padding-top')).toEqual(['4px', '4px', '4px'])
    expect(await atEachWidth(element, 'padding-left')).toEqual(['0px', '8px', '8px'])
  })

  test('a longhand of a width wins over a plain shorthand', async () => {
    const element = elementWith(
      compileStyle({ padding: 8, unstable_minWidth: { 600: { paddingTop: 4 } } }),
    )
    expect(await atEachWidth(element, 'padding-top')).toEqual(['8px', '4px', '4px'])
    expect(await atEachWidth(element, 'padding-left')).toEqual(['8px', '8px', '8px'])
  })

  test('a later plain value wins at each width', async () => {
    const styles = StyleSheet.create({
      box: { paddingTop: 16, unstable_minWidth: { 600: { paddingTop: 24 } } },
    })
    const element = elementWith(compileStyle([styles.box, { paddingTop: 2 }]))
    expect(await atEachWidth(element, 'padding-top')).toEqual(['2px', '2px', '2px'])
  })

  test('a later width value wins over an earlier plain value from its width up', async () => {
    const element = elementWith(
      compileStyle([{ paddingTop: 16 }, { unstable_minWidth: { 840: { paddingTop: 32 } } }]),
    )
    expect(await atEachWidth(element, 'padding-top')).toEqual(['16px', '16px', '32px'])
  })

  test('the rules are media rules in the group of their property, one for each class', () => {
    const style = {
      paddingTop: 16,
      unstable_minWidth: { 600: { paddingTop: 24, padding: 8 } },
    }
    const classes = compileStyle(style)
    expect(compileStyle({ ...style })).toBe(classes)

    const longhand = groupRules(LONGHAND_PRECEDENCE)
    const shorthand = groupRules(SHORTHAND_PRECEDENCE)
    expect(longhand).toHaveLength(2)
    expect(longhand.every((rule) => rule.startsWith('@media'))).toBe(true)
    expect(longhand.some((rule) => rule.includes('max-width: 599.98px'))).toBe(true)
    expect(longhand.some((rule) => rule.includes('min-width: 600px'))).toBe(true)
    expect(shorthand).toHaveLength(1)
    expect(shorthand[0]).toContain('min-width: 600px')
    expect(classes.split(' ')).toHaveLength(3)
  })

  test('a declaration with the same value at each width keeps the class of a plain style', () => {
    const plain = compileStyle({ opacity: 0.5 })
    const classes = compileStyle({ opacity: 0.5, unstable_minWidth: { 600: { paddingTop: 24 } } })
    expect(classes.split(' ')).toContain(plain)
  })

  test('past the cap of a property, a value of a width range still gets a rule', async () => {
    const registry = getStyleRegistry()
    for (let index = 0; index < MAX_VALUES_OF_PROPERTY; index += 1) {
      registry.classFor('paddingTop', `${1000 + index}px`, {})
    }
    expect(compileStyleProps({ paddingTop: 3 }).style).toEqual({ paddingTop: '3px' })

    const compiled = compileStyleProps({
      paddingTop: 16,
      unstable_minWidth: { 600: { paddingTop: 24 } },
    })
    expect(compiled.style).toBeUndefined()
    const element = elementWith(compiled.className)
    expect(await atEachWidth(element, 'padding-top')).toEqual(['16px', '24px', '24px'])
  })
})
