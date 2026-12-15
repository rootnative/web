import { useEffect, useRef, type RefObject } from 'react'

import type { TextLayoutEvent, TextLayoutLine } from './types'

type FontMetrics = { ascent: number; descent: number; capHeight: number; xHeight: number }

// A run of text on one line: a part of one text node.
type Run = {
  text: string
  top: number
  bottom: number
  left: number
  right: number
  baseline: number
  metrics: FontMetrics
}

const fontMetrics = new Map<string, FontMetrics>()
let context: CanvasRenderingContext2D | null | undefined

// The ascent and descent of the font, and the height of "T" and "x", as Android measures them.
const metricsOf = (style: CSSStyleDeclaration): FontMetrics => {
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
  let metrics = fontMetrics.get(font)
  if (metrics !== undefined) return metrics
  if (context === undefined) context = document.createElement('canvas').getContext('2d')
  const size = parseFloat(style.fontSize) || 0
  if (context === null) {
    metrics = {
      ascent: size * 0.8,
      descent: size * 0.2,
      capHeight: size * 0.7,
      xHeight: size * 0.5,
    }
  } else {
    context.font = font
    const box = context.measureText('Tx')
    metrics = {
      ascent: box.fontBoundingBoxAscent,
      descent: box.fontBoundingBoxDescent,
      capHeight: context.measureText('T').actualBoundingBoxAscent,
      xHeight: context.measureText('x').actualBoundingBoxAscent,
    }
  }
  fontMetrics.set(font, metrics)
  return metrics
}

const range = (): Range => document.createRange()

// The first box of a part of a text node. A collapsed space has none.
const boxOf = (node: Text, start: number, end: number): DOMRect | undefined => {
  const part = range()
  part.setStart(node, start)
  part.setEnd(node, end)
  for (const box of part.getClientRects()) if (box.height > 0) return box
  return undefined
}

// The extent of a part of a text node on one line.
const extentOf = (node: Text, start: number, end: number): DOMRect | undefined => {
  const part = range()
  part.setStart(node, start)
  part.setEnd(node, end)
  const boxes = [...part.getClientRects()].filter((box) => box.height > 0)
  if (boxes.length === 0) return undefined
  const left = Math.min(...boxes.map((box) => box.left))
  const right = Math.max(...boxes.map((box) => box.right))
  return new DOMRect(left, boxes[0]!.top, right - left, boxes[0]!.height)
}

// The end of a character, so that a range never splits a surrogate pair.
const charEnd = (text: string, index: number): number => {
  const code = text.charCodeAt(index)
  return code >= 0xd800 && code <= 0xdbff && index + 1 < text.length ? index + 2 : index + 1
}

// The top of the box of the character at `index`. A character with no box, such as a collapsed
// space, belongs to the line of the character before it.
const topAt = (node: Text, index: number): number | undefined => {
  for (let i = index; i >= 0; i--) {
    const box = boxOf(node, i, charEnd(node.data, i))
    if (box !== undefined) return box.top
  }
  return undefined
}

// Splits a text node into its lines. A binary search finds the last character of each line, so
// the cost grows with the number of lines, not of characters.
const runsOf = (node: Text, runs: Run[]): void => {
  const text = node.data
  const parent = node.parentElement
  if (text.length === 0 || parent === null) return
  const style = getComputedStyle(parent)
  const metrics = metricsOf(style)
  const lineHeight = parseFloat(style.lineHeight)

  let start = 0
  while (start < text.length) {
    let first = start
    let top: number | undefined
    while (
      first < text.length &&
      (top = boxOf(node, first, charEnd(text, first))?.top) === undefined
    ) {
      first = charEnd(text, first)
    }
    if (top === undefined) {
      // Only collapsed spaces are left. They belong to the last line.
      const last = runs[runs.length - 1]
      if (last !== undefined) last.text += text.slice(start)
      return
    }
    const box = boxOf(node, first, charEnd(text, first))!
    const tolerance = box.height / 2
    let low = first
    let high = text.length - 1
    while (low < high) {
      const middle = Math.ceil((low + high) / 2)
      const at = topAt(node, middle)
      if (at !== undefined && Math.abs(at - top) < tolerance) low = middle
      else high = middle - 1
    }
    const end = charEnd(text, low)
    const part = text.slice(start, end)
    const trimmed = part.trimEnd().length
    const extent =
      (trimmed > 0 ? extentOf(node, start, start + trimmed) : undefined) ??
      extentOf(node, first, end)
    const left = extent?.left ?? box.left
    const right = trimmed > 0 ? (extent?.right ?? box.right) : left
    // The content box of the text is centred in its line box, as CSS centres the leading.
    const centre = box.top + box.height / 2
    const height = Number.isFinite(lineHeight) ? lineHeight : box.height
    runs.push({
      text: part,
      top: centre - height / 2,
      bottom: centre + height / 2,
      left,
      right,
      baseline: box.top + metrics.ascent * (box.height / (metrics.ascent + metrics.descent || 1)),
      metrics,
    })
    start = end
  }
}

// The lines of a Text, with the same fields as on native. The coordinates are relative to the
// content box of the Text.
export const measureLines = (element: HTMLElement, numberOfLines?: number): TextLayoutLine[] => {
  const runs: Run[] = []
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    runsOf(node as Text, runs)
  }

  const style = getComputedStyle(element)
  const bounds = element.getBoundingClientRect()
  const originX = bounds.left + element.clientLeft + parseFloat(style.paddingLeft)
  const originY = bounds.top + element.clientTop + parseFloat(style.paddingTop)

  const lines: Run[] = []
  for (const run of runs) {
    const line = lines[lines.length - 1]
    // A run is on the line when the two overlap by half the smaller height, or more. A line of
    // a big font holds a run of a small one, and two lines that touch don't overlap.
    const overlap =
      line === undefined ? 0 : Math.min(run.bottom, line.bottom) - Math.max(run.top, line.top)
    if (
      line !== undefined &&
      overlap >= Math.min(run.bottom - run.top, line.bottom - line.top) / 2
    ) {
      line.text += run.text
      line.top = Math.min(line.top, run.top)
      line.bottom = Math.max(line.bottom, run.bottom)
      line.left = Math.min(line.left, run.left)
      line.right = Math.max(line.right, run.right)
    } else {
      lines.push({ ...run })
    }
  }

  // The top of a line is an estimate from the box of its characters, and a font with rounded
  // metrics moves that box by up to half a pixel. In a block, the first line starts at the top of
  // the content box, so that difference moves each line back.
  const first = lines[0]
  const shift = first !== undefined && style.display !== 'inline' ? first.top - originY : 0

  const visible =
    numberOfLines !== undefined && numberOfLines >= 1 ? lines.slice(0, numberOfLines) : lines
  return visible.map((line) => ({
    x: line.left - originX,
    y: line.top - originY - shift,
    width: line.right - line.left,
    height: line.bottom - line.top,
    ascender: line.baseline - line.top,
    descender: line.bottom - line.baseline,
    capHeight: line.metrics.capHeight,
    xHeight: line.metrics.xHeight,
    text: line.text,
  }))
}

const sameLines = (a: readonly TextLayoutLine[], b: readonly TextLayoutLine[]): boolean =>
  a.length === b.length &&
  a.every((line, index) => {
    const other = b[index]!
    return (
      line.text === other.text &&
      line.x === other.x &&
      line.y === other.y &&
      line.width === other.width &&
      line.height === other.height &&
      line.ascender === other.ascender &&
      line.descender === other.descender &&
      line.capHeight === other.capHeight &&
      line.xHeight === other.xHeight
    )
  })

// Calls onTextLayout after mount, and after each change of the lines, as native does: a change of
// size, of text, of style, or a font that loads. `elementKey` is as in `useElementLayout`.
export const useTextLayout = (
  ref: RefObject<HTMLElement | null>,
  onTextLayout: ((event: TextLayoutEvent) => void) | undefined,
  numberOfLines: number | undefined,
  elementKey?: unknown,
): void => {
  const latest = useRef(onTextLayout)
  useEffect(() => {
    latest.current = onTextLayout
  }, [onTextLayout])

  const enabled = onTextLayout !== undefined
  useEffect(() => {
    const element = ref.current
    // jsdom, which a Jest test uses, has no ResizeObserver and no layout. There onTextLayout
    // doesn't fire.
    if (element === null || !enabled || typeof ResizeObserver === 'undefined') return

    let last: TextLayoutLine[] | undefined
    const update = (): void => {
      if (!element.isConnected) return
      const lines = measureLines(element, numberOfLines)
      if (last !== undefined && sameLines(last, lines)) return
      last = lines
      latest.current?.({ nativeEvent: { lines } })
    }

    const resizes = new ResizeObserver(update)
    resizes.observe(element)
    const mutations = new MutationObserver(update)
    mutations.observe(element, {
      attributeFilter: ['class', 'style'],
      characterData: true,
      childList: true,
      subtree: true,
    })
    const fonts = typeof document.fonts === 'undefined' ? undefined : document.fonts
    fonts?.addEventListener('loadingdone', update)
    return () => {
      resizes.disconnect()
      mutations.disconnect()
      fonts?.removeEventListener('loadingdone', update)
    }
    // A new `elementKey` means a new element in `ref`, so the effect runs on it.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [ref, enabled, numberOfLines, elementKey])
}
