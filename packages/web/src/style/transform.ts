import { toUnit } from './units'

const lengthFunctions = new Set(['translateX', 'translateY', 'translateZ', 'perspective'])

export const toCSSTransform = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return undefined

  const parts: string[] = []
  for (const entry of value as ReadonlyArray<unknown>) {
    if (entry === null || typeof entry !== 'object') continue
    for (const [name, raw] of Object.entries(entry as Record<string, unknown>)) {
      const css = toTransformFunction(name, raw)
      if (css !== undefined) parts.push(css)
    }
  }
  return parts.length === 0 ? 'none' : parts.join(' ')
}

const toTransformFunction = (name: string, raw: unknown): string | undefined => {
  if (name === 'matrix' && Array.isArray(raw)) {
    if (raw.length === 16) return `matrix3d(${(raw as number[]).join(',')})`
    if (raw.length === 9) {
      // The same 4 x 4 matrix that React Native builds from the 9 numbers.
      const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = raw as number[]
      return `matrix3d(${m0},${m1},0,${m2},${m3},${m4},0,${m5},0,0,1,0,${m6},${m7},0,${m8})`
    }
    return `matrix(${(raw as number[]).join(',')})`
  }
  if (name === 'translate' && Array.isArray(raw)) {
    const values = (raw as unknown[]).map((v) => toUnit(v, 'px'))
    const fn = values.length === 3 ? 'translate3d' : 'translate'
    return `${fn}(${values.join(',')})`
  }
  if (typeof raw === 'number') {
    return lengthFunctions.has(name) ? `${name}(${raw}px)` : `${name}(${raw})`
  }
  if (typeof raw === 'string') return `${name}(${raw})`
  return undefined
}

export const toCSSTransformOrigin = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value
  if (!Array.isArray(value)) return undefined
  return (value as unknown[]).map((v) => toUnit(v, 'px')).join(' ')
}
