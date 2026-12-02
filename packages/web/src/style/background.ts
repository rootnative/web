import { toCSSColor } from './color'
import { toUnit } from './units'

type ColorStop = { color?: unknown; positions?: ReadonlyArray<unknown> }

type Gradient = {
  type?: unknown
  direction?: unknown
  shape?: unknown
  size?: unknown
  position?: unknown
  colorStops?: unknown
}

type Pair = { x?: unknown; y?: unknown }

const length = (value: unknown): string => toUnit(value, 'px')

// A string is CSS already. An array has one value for each layer. As on native, one invalid
// layer drops the whole value.
const toCSSList = (
  value: unknown,
  toCSS: (item: unknown) => string | undefined,
): string | undefined => {
  if (typeof value === 'string') return value
  if (!Array.isArray(value) || value.length === 0) return undefined
  const items: string[] = []
  for (const item of value) {
    const css = toCSS(item)
    if (css === undefined) return undefined
    items.push(css)
  }
  return items.join(', ')
}

const edge = (
  name: string,
  value: unknown,
  other: string,
  otherValue: unknown,
): string | undefined => {
  if (value !== undefined) return `${name} ${length(value)}`
  if (otherValue !== undefined) return `${other} ${length(otherValue)}`
  return undefined
}

// React Native gives an offset from one horizontal and one vertical edge, as `{ top, left }`.
const toCSSPosition = (value: unknown): string | undefined => {
  if (typeof value !== 'object' || value === null) return undefined
  const { top, left, right, bottom } = value as Record<string, unknown>
  const x = edge('left', left, 'right', right)
  const y = edge('top', top, 'bottom', bottom)
  return x === undefined || y === undefined ? undefined : `${x} ${y}`
}

const toCSSColorStops = (value: unknown): string | undefined => {
  if (!Array.isArray(value) || value.length === 0) return undefined
  const stops: string[] = []
  for (const stop of value as ColorStop[]) {
    const positions = (stop.positions ?? []).map(length)
    if (stop.color === null || stop.color === undefined) {
      // A transition hint, as the 20% in `red, 20%, blue`.
      if (positions.length !== 1) return undefined
      stops.push(positions[0] as string)
      continue
    }
    const color = toCSSColor(stop.color)
    if (color === undefined) return undefined
    if (positions.length === 0) stops.push(color)
    for (const position of positions) stops.push(`${color} ${position}`)
  }
  return stops.join(', ')
}

const toCSSRadialSize = (shape: unknown, size: unknown): string | undefined => {
  if (typeof size === 'string') return size
  if (typeof size !== 'object' || size === null) return undefined
  const { x, y } = size as Pair
  // A circle takes one radius in CSS.
  return shape === 'circle' ? length(x) : `${length(x)} ${length(y)}`
}

const toCSSGradient = (value: unknown): string | undefined => {
  if (typeof value !== 'object' || value === null) return undefined
  const gradient = value as Gradient
  const stops = toCSSColorStops(gradient.colorStops)
  if (stops === undefined) return undefined

  if (gradient.type === 'linear-gradient') {
    const direction = typeof gradient.direction === 'string' ? `${gradient.direction}, ` : ''
    return `linear-gradient(${direction}${stops})`
  }
  if (gradient.type !== 'radial-gradient') return undefined

  const parts: string[] = []
  if (typeof gradient.shape === 'string') parts.push(gradient.shape)
  if (gradient.size !== undefined) {
    const size = toCSSRadialSize(gradient.shape, gradient.size)
    if (size === undefined) return undefined
    parts.push(size)
  }
  if (gradient.position !== undefined) {
    const position = toCSSPosition(gradient.position)
    if (position === undefined) return undefined
    parts.push(`at ${position}`)
  }
  const shape = parts.length === 0 ? '' : `${parts.join(' ')}, `
  return `radial-gradient(${shape}${stops})`
}

const toCSSSize = (value: unknown): string | undefined => {
  if (typeof value !== 'object' || value === null) return undefined
  const { x, y } = value as Pair
  return `${length(x ?? 'auto')} ${length(y ?? 'auto')}`
}

const toCSSRepeat = (value: unknown): string | undefined => {
  if (typeof value !== 'object' || value === null) return undefined
  const { x, y } = value as Pair
  return typeof x === 'string' && typeof y === 'string' ? `${x} ${y}` : undefined
}

export const toCSSBackgroundImage = (value: unknown): string | undefined =>
  toCSSList(value, toCSSGradient)

export const toCSSBackgroundSize = (value: unknown): string | undefined =>
  toCSSList(value, toCSSSize)

export const toCSSBackgroundPosition = (value: unknown): string | undefined =>
  toCSSList(value, toCSSPosition)

export const toCSSBackgroundRepeat = (value: unknown): string | undefined =>
  toCSSList(value, toCSSRepeat)
