import { createContext, type Context } from 'react'

// True inside a Text, so a nested Text renders inline and inherits.
export const TextAncestorContext: Context<boolean> = createContext(false)

// `allowFontScaling` and `maxFontSizeMultiplier` of the Text around, which a nested Text inherits,
// as on native.
export type TextFontScale = Readonly<{
  allow: boolean
  max: number | null | undefined
}>

export const defaultTextFontScale: TextFontScale = Object.freeze({ allow: true, max: undefined })

export const TextFontScaleContext: Context<TextFontScale> = createContext(defaultTextFontScale)
