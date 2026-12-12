// Adds the `unstable_minWidth` style key to the style types of `react-native`, for an app
// that type-checks against that package. The key works only on this runtime. To use it:
//
//   import type {} from '@rootnative/web/unstable-min-width'
//
// An app that maps `react-native` to `@rootnative/web` in a declaration file has the key with
// no import.

declare module 'react-native' {
  interface ViewStyle {
    /**
     * Web only. The values of the style for a wider window. Each key is a window width in CSS
     * pixels, and its style applies from that width up. A larger width wins over a smaller
     * one, and each wins over the plain values of the style.
     */
    unstable_minWidth?: Readonly<Record<number, Omit<ViewStyle, 'unstable_minWidth'>>> | undefined
  }
  interface TextStyle {
    unstable_minWidth?: Readonly<Record<number, Omit<TextStyle, 'unstable_minWidth'>>> | undefined
  }
  interface ImageStyle {
    unstable_minWidth?: Readonly<Record<number, Omit<ImageStyle, 'unstable_minWidth'>>> | undefined
  }
}

// Makes this file a module, so the block above adds to the types of `react-native`.
export {}
