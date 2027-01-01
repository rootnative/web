import { describe, expect, test } from 'vitest'

import { resolveTag } from './resolveTag'

describe('resolveTag', () => {
  test('uses the default tag when there is no role', () => {
    expect(resolveTag({}, 'div')).toEqual({ tag: 'div', role: undefined })
    expect(resolveTag({}, 'span')).toEqual({ tag: 'span', role: undefined })
  })

  describe('heading', () => {
    test('defaults to level 2', () => {
      expect(resolveTag({ role: 'heading' }, 'div')).toEqual({ tag: 'h2', role: 'heading' })
    })

    test('uses aria-level from 1 to 6', () => {
      for (const level of [1, 2, 3, 4, 5, 6]) {
        expect(resolveTag({ role: 'heading', 'aria-level': level }, 'div').tag).toBe(`h${level}`)
      }
    })

    test('falls back to level 2 for an invalid level', () => {
      expect(resolveTag({ role: 'heading', 'aria-level': 0 }, 'div').tag).toBe('h2')
      expect(resolveTag({ role: 'heading', 'aria-level': 7 }, 'div').tag).toBe('h2')
      expect(resolveTag({ role: 'heading', 'aria-level': 2.5 }, 'div').tag).toBe('h2')
    })

    test('maps the legacy header role', () => {
      expect(resolveTag({ accessibilityRole: 'header' }, 'span').tag).toBe('h2')
    })
  })

  describe('link', () => {
    test('is an anchor when href is set', () => {
      expect(resolveTag({ role: 'link', href: '/a' }, 'span')).toEqual({ tag: 'a', role: 'link' })
    })

    test('keeps the default tag with an explicit role when href is missing', () => {
      expect(resolveTag({ role: 'link' }, 'span')).toEqual({ tag: 'span', role: 'link' })
    })

    test('href alone makes an anchor', () => {
      expect(resolveTag({ href: '/a' }, 'span')).toEqual({ tag: 'a', role: undefined })
    })

    test.each(['tab', 'menuitem', 'option', 'switch', 'row', 'img', 'none'])(
      'href with the role %s makes an anchor that keeps the role',
      (role) => {
        expect(resolveTag({ role, href: '/a' }, 'div')).toEqual({ tag: 'a', role })
      },
    )

    test('href with a legacy role makes an anchor with its ARIA role', () => {
      const props = { accessibilityRole: 'image', href: '/a' }
      expect(resolveTag(props, 'div')).toEqual({ tag: 'a', role: 'img' })
    })

    test.each([
      ['button', 'button'],
      ['heading', 'h2'],
      ['listitem', 'li'],
      ['navigation', 'nav'],
    ])('a role with its own element wins over href: %s is <%s>', (role, tag) => {
      expect(resolveTag({ role, href: '/a' }, 'div')).toEqual({ tag, role })
    })
  })

  describe('roles with an implicit element', () => {
    test.each([
      ['article', 'article'],
      ['banner', 'header'],
      ['button', 'button'],
      ['complementary', 'aside'],
      ['contentinfo', 'footer'],
      ['figure', 'figure'],
      ['form', 'form'],
      ['list', 'ul'],
      ['listitem', 'li'],
      ['main', 'main'],
      ['navigation', 'nav'],
      ['separator', 'hr'],
    ])('%s renders <%s> and keeps the role attribute', (role, tag) => {
      expect(resolveTag({ role }, 'div')).toEqual({ tag, role })
    })
  })

  describe('void elements', () => {
    test('a separator with children keeps the default tag and the role', () => {
      expect(resolveTag({ role: 'separator' }, 'div', true)).toEqual({
        tag: 'div',
        role: 'separator',
      })
      expect(resolveTag({ role: 'separator' }, 'span', true)).toEqual({
        tag: 'span',
        role: 'separator',
      })
    })

    test('children do not change a tag that takes children', () => {
      expect(resolveTag({ role: 'list' }, 'div', true)).toEqual({ tag: 'ul', role: 'list' })
    })
  })

  describe('table roles', () => {
    test.each(['table', 'rowgroup', 'row', 'cell', 'columnheader', 'rowheader'])(
      '%s keeps the default tag and the role attribute',
      (role) => {
        expect(resolveTag({ role }, 'div')).toEqual({ tag: 'div', role })
        expect(resolveTag({ role }, 'span')).toEqual({ tag: 'span', role })
      },
    )
  })

  describe('roles without an implicit element', () => {
    test.each(['img', 'dialog', 'menu', 'tab', 'tabpanel', 'none', 'presentation', 'status'])(
      '%s keeps the default tag and the role attribute',
      (role) => {
        expect(resolveTag({ role }, 'div')).toEqual({ tag: 'div', role })
      },
    )

    test("a role outside React Native's list, such as the search landmark, passes as it is", () => {
      expect(resolveTag({ role: 'search' }, 'div')).toEqual({ tag: 'div', role: 'search' })
    })
  })

  describe('legacy accessibilityRole', () => {
    test('role wins over accessibilityRole', () => {
      expect(resolveTag({ role: 'button', accessibilityRole: 'link' }, 'div').tag).toBe('button')
    })

    test.each([
      ['image', 'div', 'img'],
      ['imagebutton', 'button', 'button'],
      ['adjustable', 'div', 'slider'],
      ['search', 'div', 'searchbox'],
      ['text', 'span', 'none'],
      ['button', 'button', 'button'],
      ['list', 'ul', 'list'],
      ['tabbar', 'div', 'tabbar'],
    ])('%s resolves to <%s> with role %s', (legacy, tag, role) => {
      const defaultTag = legacy === 'text' ? 'span' : 'div'
      expect(resolveTag({ accessibilityRole: legacy }, defaultTag)).toEqual({ tag, role })
    })
  })
})
