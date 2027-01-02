import { describe, expect, test } from 'vitest'

import { resolveStyle } from './resolveStyle'
import { setLeftAndRightSwap } from './direction'

const valid = (property: string, value: string | undefined): boolean =>
  value !== undefined && CSS.supports(property, value)

describe('resolveStyle', () => {
  test('skips undefined and null values', () => {
    expect(resolveStyle({ width: undefined, height: null })).toEqual({})
  })

  describe('units', () => {
    test('adds px to numbers', () => {
      expect(resolveStyle({ width: 10, marginTop: 4.5 })).toEqual({
        width: '10px',
        marginTop: '4.5px',
      })
    })

    test('keeps zero without a unit', () => {
      expect(resolveStyle({ padding: 0 })).toEqual({ padding: '0' })
    })

    test('keeps strings as they are', () => {
      expect(resolveStyle({ width: '50%', height: 'auto' })).toEqual({
        width: '50%',
        height: 'auto',
      })
    })

    test('keeps unitless properties as numbers', () => {
      expect(resolveStyle({ opacity: 0.5, zIndex: 2, flexGrow: 1, aspectRatio: 1.5 })).toEqual({
        opacity: '0.5',
        zIndex: '2',
        flexGrow: '1',
        aspectRatio: '1.5',
      })
    })
  })

  describe('flex', () => {
    test('positive flex grows with a zero basis, as on native', () => {
      expect(resolveStyle({ flex: 1 })).toEqual({ flex: '1 1 0%' })
      expect(resolveStyle({ flex: 2 })).toEqual({ flex: '2 1 0%' })
    })

    test('flex 0 keeps the intrinsic size', () => {
      expect(resolveStyle({ flex: 0 })).toEqual({ flex: '0 0 auto' })
    })

    test('negative flex only shrinks', () => {
      expect(resolveStyle({ flex: -1 })).toEqual({ flex: '0 1 auto' })
    })
  })

  describe('colors', () => {
    test('normalizes named, hex, and packed colors to rgb', () => {
      expect(resolveStyle({ color: 'red' })).toEqual({ color: 'rgb(255,0,0)' })
      expect(resolveStyle({ backgroundColor: '#0f0' })).toEqual({
        backgroundColor: 'rgb(0,255,0)',
      })
      expect(resolveStyle({ borderColor: 0x0000ffff })).toEqual({ borderColor: 'rgb(0,0,255)' })
    })

    test('keeps alpha', () => {
      expect(resolveStyle({ color: 'rgba(0, 0, 0, 0.5)' })).toEqual({ color: 'rgba(0,0,0,0.502)' })
      expect(resolveStyle({ color: '#ff000080' })).toEqual({ color: 'rgba(255,0,0,0.502)' })
    })

    test('passes a color that only the browser resolves, as it is', () => {
      expect(
        resolveStyle({
          color: 'currentColor',
          backgroundColor: 'var(--brand, red)',
          borderColor: 'CanvasText',
          outlineColor: 'inherit',
        }),
      ).toEqual({
        color: 'currentColor',
        backgroundColor: 'var(--brand, red)',
        borderColor: 'CanvasText',
        outlineColor: 'inherit',
      })
    })

    test('drops an invalid color', () => {
      expect(resolveStyle({ color: 'not-a-color' })).toEqual({})
    })
  })

  describe('shorthands and renames', () => {
    test('expands horizontal and vertical margin and padding', () => {
      expect(resolveStyle({ marginHorizontal: 8, paddingVertical: '1em' })).toEqual({
        marginInlineStart: '8px',
        marginInlineEnd: '8px',
        paddingTop: '1em',
        paddingBottom: '1em',
      })
    })

    test('maps left and right to logical properties, as Fabric swaps them in RTL', () => {
      expect(
        resolveStyle({
          left: 1,
          right: 2,
          marginLeft: 3,
          paddingRight: 4,
          borderLeftWidth: 5,
          borderRightColor: 'red',
          borderTopLeftRadius: 6,
          borderBottomRightRadius: 7,
          top: 8,
        }),
      ).toEqual({
        insetInlineStart: '1px',
        insetInlineEnd: '2px',
        marginInlineStart: '3px',
        paddingInlineEnd: '4px',
        borderInlineStartWidth: '5px',
        borderInlineEndColor: 'rgb(255,0,0)',
        borderStartStartRadius: '6px',
        borderEndEndRadius: '7px',
        top: '8px',
      })
    })

    test('a start or end style wins over left or right, in any key order', () => {
      expect(resolveStyle({ start: 1, left: 2 })).toEqual({ insetInlineStart: '1px' })
      expect(resolveStyle({ marginRight: 2, marginEnd: 1 })).toEqual({ marginInlineEnd: '1px' })
      expect(resolveStyle({ paddingStart: 1, paddingHorizontal: 2 })).toEqual({
        paddingInlineStart: '1px',
        paddingInlineEnd: '2px',
      })
    })

    test('keeps left and right physical when the swap is off', () => {
      setLeftAndRightSwap(false)
      try {
        expect(resolveStyle({ left: 1, marginRight: 2, borderTopLeftRadius: 3 })).toEqual({
          left: '1px',
          marginRight: '2px',
          borderTopLeftRadius: '3px',
        })
      } finally {
        setLeftAndRightSwap(true)
      }
    })

    test('maps start and end to logical properties', () => {
      expect(
        resolveStyle({
          marginStart: 1,
          paddingEnd: 2,
          start: 3,
          end: 4,
          borderStartWidth: 5,
          borderEndColor: 'red',
          borderTopStartRadius: 6,
          borderBottomEndRadius: 7,
        }),
      ).toEqual({
        marginInlineStart: '1px',
        paddingInlineEnd: '2px',
        insetInlineStart: '3px',
        insetInlineEnd: '4px',
        borderInlineStartWidth: '5px',
        borderInlineEndColor: 'rgb(255,0,0)',
        borderStartStartRadius: '6px',
        borderEndEndRadius: '7px',
      })
    })

    test('maps writingDirection to direction', () => {
      expect(resolveStyle({ writingDirection: 'rtl' })).toEqual({ direction: 'rtl' })
    })
  })

  describe('transform', () => {
    test('builds a transform string from the array form', () => {
      expect(
        resolveStyle({
          transform: [{ translateX: 10 }, { rotate: '45deg' }, { scale: 2 }, { skewX: '10deg' }],
        }),
      ).toEqual({ transform: 'translateX(10px) rotate(45deg) scale(2) skewX(10deg)' })
    })

    test('supports matrix and translate', () => {
      expect(
        resolveStyle({ transform: [{ matrix: [1, 0, 0, 1, 0, 0] }, { translate: [1, 2] }] }),
      ).toEqual({ transform: 'matrix(1,0,0,1,0,0) translate(1px,2px)' })
    })

    test('supports a matrix of 9 numbers and a translate of 3 numbers', () => {
      expect(
        resolveStyle({
          transform: [{ matrix: [1, 0, 0, 0, 1, 0, 50, 0, 1] }, { translate: [10, 20, 0] }],
        }),
      ).toEqual({ transform: 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,50,0,0,1) translate3d(10px,20px,0)' })
    })

    test('reads a matrix of 9 numbers in column order', () => {
      expect(resolveStyle({ transform: [{ matrix: [0, 1, 0, -1, 0, 0, 0, 0, 1] }] })).toEqual({
        transform: 'matrix3d(0,1,0,0,-1,0,0,0,0,0,1,0,0,0,0,1)',
      })
    })

    test('keeps the last number of a matrix of 9 numbers', () => {
      expect(resolveStyle({ transform: [{ matrix: [1, 0, 0, 0, 1, 0, 0, 0, 2] }] })).toEqual({
        transform: 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,2)',
      })
    })

    test('keeps the string form', () => {
      expect(resolveStyle({ transform: 'rotate(1turn)' })).toEqual({ transform: 'rotate(1turn)' })
    })

    test('an empty array is none', () => {
      expect(resolveStyle({ transform: [] })).toEqual({ transform: 'none' })
    })

    test('transformOrigin accepts an array or a string', () => {
      expect(resolveStyle({ transformOrigin: [10, '50%', 0] })).toEqual({
        transformOrigin: '10px 50% 0',
      })
      expect(resolveStyle({ transformOrigin: 'top left' })).toEqual({
        transformOrigin: 'top left',
      })
    })
  })

  describe('shadows', () => {
    test('legacy shadow props become one box-shadow', () => {
      expect(
        resolveStyle({
          shadowColor: 'black',
          shadowOffset: { width: 1, height: 2 },
          shadowOpacity: 0.5,
          shadowRadius: 3,
        }),
      ).toEqual({ boxShadow: '1px 2px 3px rgba(0,0,0,0.5)' })
    })

    test('boxShadow wins over the legacy props', () => {
      expect(resolveStyle({ shadowRadius: 3, boxShadow: '0 0 1px red' })).toEqual({
        boxShadow: '0 0 1px red',
      })
    })

    test('boxShadow array form', () => {
      expect(
        resolveStyle({
          boxShadow: [
            { offsetX: 1, offsetY: 2, blurRadius: 3, spreadDistance: 4, color: 'red' },
            { offsetX: 0, offsetY: 0, inset: true },
          ],
        }),
      ).toEqual({ boxShadow: '1px 2px 3px 4px rgb(255,0,0), 0 0 0 0 rgb(0,0,0) inset' })
    })

    test('text shadow props become one text-shadow', () => {
      expect(
        resolveStyle({
          textShadowColor: 'red',
          textShadowOffset: { width: 1, height: 1 },
          textShadowRadius: 2,
        }),
      ).toEqual({ textShadow: '1px 1px 2px rgb(255,0,0)' })
    })
  })

  describe('filter', () => {
    test('builds a filter string from the array form', () => {
      expect(
        resolveStyle({
          filter: [
            { blur: 2 },
            { brightness: 1.2 },
            { hueRotate: 90 },
            { dropShadow: { offsetX: 1, offsetY: 2, standardDeviation: 3, color: 'red' } },
          ],
        }),
      ).toEqual({
        filter: 'blur(2px) brightness(1.2) hue-rotate(90deg) drop-shadow(1px 2px 3px rgb(255,0,0))',
      })
    })
  })

  describe('text', () => {
    test('maps named font weights to numbers', () => {
      expect(resolveStyle({ fontWeight: 'semibold' })).toEqual({ fontWeight: '600' })
      expect(resolveStyle({ fontWeight: 700 })).toEqual({ fontWeight: '700' })
      expect(resolveStyle({ fontWeight: 'bold' })).toEqual({ fontWeight: 'bold' })
    })

    test('joins fontVariant', () => {
      expect(resolveStyle({ fontVariant: ['small-caps', 'tabular-nums'] })).toEqual({
        fontVariant: 'small-caps tabular-nums',
      })
    })

    test('formats fontVariationSettings', () => {
      expect(resolveStyle({ fontVariationSettings: [{ axis: 'wght', value: 600 }] })).toEqual({
        fontVariationSettings: "'wght' 600",
      })
    })

    test('formats fontVariationSettings as an object of axes', () => {
      expect(resolveStyle({ fontVariationSettings: { wght: 600, wdth: 80 } })).toEqual({
        fontVariationSettings: "'wght' 600, 'wdth' 80",
      })
      expect(resolveStyle({ fontVariationSettings: {} })).toEqual({
        fontVariationSettings: 'normal',
      })
    })

    test('passes a fontVariationSettings string through', () => {
      expect(resolveStyle({ fontVariationSettings: "'opsz' 24" })).toEqual({
        fontVariationSettings: "'opsz' 24",
      })
    })

    test('lineHeight and letterSpacing are lengths', () => {
      expect(resolveStyle({ lineHeight: 20, letterSpacing: 1 })).toEqual({
        lineHeight: '20px',
        letterSpacing: '1px',
      })
    })

    test('textAlignVertical maps to verticalAlign', () => {
      expect(resolveStyle({ textAlignVertical: 'center' })).toEqual({ verticalAlign: 'middle' })
    })
  })

  describe('image', () => {
    test('resizeMode maps to objectFit, and objectFit wins', () => {
      expect(resolveStyle({ resizeMode: 'stretch' })).toEqual({ objectFit: 'fill' })
      expect(resolveStyle({ resizeMode: 'center' })).toEqual({ objectFit: 'scale-down' })
      expect(resolveStyle({ objectFit: 'contain', resizeMode: 'cover' })).toEqual({
        objectFit: 'contain',
      })
    })

    test('resizeMode none keeps the size and puts the image in the top left corner', () => {
      expect(resolveStyle({ resizeMode: 'none' })).toEqual({
        objectFit: 'none',
        objectPosition: 'left top',
      })
      expect(resolveStyle({ objectFit: 'cover', resizeMode: 'none' })).toEqual({
        objectFit: 'cover',
      })
    })
  })

  describe('background', () => {
    const red = 'rgb(255,0,0)'
    const blue = 'rgb(0,0,255)'

    test('a string passes through', () => {
      expect(resolveStyle({ backgroundImage: 'linear-gradient(red, blue)' })).toEqual({
        backgroundImage: 'linear-gradient(red, blue)',
      })
    })

    test('formats a linear gradient', () => {
      const out = resolveStyle({
        backgroundImage: [
          {
            type: 'linear-gradient',
            direction: 'to bottom right',
            colorStops: [{ color: 'red' }, { color: 'blue', positions: ['80%'] }],
          },
        ],
      })
      expect(out['backgroundImage']).toBe(`linear-gradient(to bottom right, ${red}, ${blue} 80%)`)
      expect(valid('background-image', out['backgroundImage'])).toBe(true)
    })

    test('formats a radial gradient with its shape, size, and position', () => {
      const out = resolveStyle({
        backgroundImage: [
          {
            type: 'radial-gradient',
            shape: 'circle',
            size: 'closest-side',
            position: { top: '50%', left: 20 },
            colorStops: [{ color: 'red' }, { color: 'blue' }],
          },
          {
            type: 'radial-gradient',
            shape: 'ellipse',
            size: { x: 40, y: '25%' },
            position: { bottom: 0, right: '10%' },
            colorStops: [{ color: 'red' }, { color: 'blue' }],
          },
        ],
      })
      expect(out['backgroundImage']).toBe(
        `radial-gradient(circle closest-side at left 20px top 50%, ${red}, ${blue}), ` +
          `radial-gradient(ellipse 40px 25% at right 10% bottom 0, ${red}, ${blue})`,
      )
      expect(valid('background-image', out['backgroundImage'])).toBe(true)
    })

    test('a circle with a size of x and y takes x as its radius', () => {
      const out = resolveStyle({
        backgroundImage: [
          {
            type: 'radial-gradient',
            shape: 'circle',
            size: { x: 30, y: 60 },
            position: { top: 0, left: 0 },
            colorStops: [{ color: 'red' }, { color: 'blue' }],
          },
        ],
      })
      expect(out['backgroundImage']).toBe(
        `radial-gradient(circle 30px at left 0 top 0, ${red}, ${blue})`,
      )
      expect(valid('background-image', out['backgroundImage'])).toBe(true)
    })

    test('formats a transition hint, pixel positions, and a color with two positions', () => {
      const out = resolveStyle({
        backgroundImage: [
          {
            type: 'linear-gradient',
            colorStops: [
              { color: 'red', positions: ['10%', '30%'] },
              { color: null, positions: ['50%'] },
              { color: 'blue', positions: [100 as unknown as string] },
            ],
          },
        ],
      })
      expect(out['backgroundImage']).toBe(
        `linear-gradient(${red} 10%, ${red} 30%, 50%, ${blue} 100px)`,
      )
      expect(valid('background-image', out['backgroundImage'])).toBe(true)
    })

    test('one invalid layer drops the whole value, as on native', () => {
      const gradient = { type: 'linear-gradient', colorStops: [{ color: 'red' }] } as const
      expect(
        resolveStyle({
          backgroundImage: [
            gradient,
            { type: 'linear-gradient', colorStops: [{ color: 'not-a-color' }] },
          ],
        }),
      ).toEqual({})
      expect(resolveStyle({ backgroundImage: [] })).toEqual({})
    })

    test('the experimental_ names work, and the plain name wins in any order', () => {
      const plain = [{ type: 'linear-gradient', colorStops: [{ color: 'red' }] }] as const
      const old = [{ type: 'linear-gradient', colorStops: [{ color: 'blue' }] }] as const
      expect(resolveStyle({ experimental_backgroundImage: old })).toEqual({
        backgroundImage: `linear-gradient(${blue})`,
      })
      expect(resolveStyle({ experimental_backgroundImage: old, backgroundImage: plain })).toEqual({
        backgroundImage: `linear-gradient(${red})`,
      })
      expect(resolveStyle({ backgroundImage: plain, experimental_backgroundImage: old })).toEqual({
        backgroundImage: `linear-gradient(${red})`,
      })
    })

    test('formats the size, position, and repeat of each layer', () => {
      const out = resolveStyle({
        experimental_backgroundSize: [
          { x: 20, y: 'auto' },
          { x: '50%', y: '50%' },
        ],
        backgroundPosition: [
          { top: 0, left: 10 },
          { bottom: '5%', right: 0 },
        ],
        backgroundRepeat: [
          { x: 'repeat', y: 'no-repeat' },
          { x: 'space', y: 'round' },
        ],
      })
      expect(out).toEqual({
        backgroundSize: '20px auto, 50% 50%',
        backgroundPosition: 'left 10px top 0, right 0 bottom 5%',
        backgroundRepeat: 'repeat no-repeat, space round',
      })
      expect(valid('background-size', out['backgroundSize'])).toBe(true)
      expect(valid('background-position', out['backgroundPosition'])).toBe(true)
      expect(valid('background-repeat', out['backgroundRepeat'])).toBe(true)
    })
  })

  describe('native-only properties', () => {
    test('are dropped', () => {
      expect(
        resolveStyle({
          elevation: 4,
          includeFontPadding: false,
          tintColor: 'red',
          borderCurve: 'continuous',
        }),
      ).toEqual({})
    })
  })

  test('leaves the box values of pointerEvents to the compiler', () => {
    expect(resolveStyle({ pointerEvents: 'box-none' })).toEqual({})
    expect(resolveStyle({ pointerEvents: 'box-only' })).toEqual({})
    expect(resolveStyle({ pointerEvents: 'auto' })).toEqual({ pointerEvents: 'auto' })
  })

  describe('pass-through properties', () => {
    test('keeps modern CSS values', () => {
      expect(
        resolveStyle({
          display: 'contents',
          position: 'static',
          mixBlendMode: 'multiply',
          isolation: 'isolate',
          boxSizing: 'border-box',
          userSelect: 'none',
          pointerEvents: 'none',
          cursor: 'pointer',
          gap: 8,
          inset: 0,
        }),
      ).toEqual({
        display: 'contents',
        position: 'static',
        mixBlendMode: 'multiply',
        isolation: 'isolate',
        boxSizing: 'border-box',
        userSelect: 'none',
        pointerEvents: 'none',
        cursor: 'pointer',
        gap: '8px',
        inset: '0',
      })
    })
  })
})
