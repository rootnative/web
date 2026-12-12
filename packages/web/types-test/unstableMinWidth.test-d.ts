// The type test of `types/unstable-min-width.d.ts`. The type check runs it, not Vitest: a
// wrong line is a type error. It has its own project, because the declaration file changes the
// types of `react-native` for each file of a project, and the parity test compares those types.

import {
  StyleSheet,
  type ImageStyle,
  type TextStyle,
  type ViewProps,
  type ViewStyle,
} from 'react-native'

function accept<T>(_value: T): void {}

accept<ViewStyle>({ gap: 16, unstable_minWidth: { 600: { gap: 24 }, 840: { gap: 32 } } })
accept<TextStyle>({ fontSize: 14, unstable_minWidth: { 600: { fontSize: 16, gap: 2 } } })
accept<ImageStyle>({ unstable_minWidth: { 600: { tintColor: 'red' } } })
accept<ViewProps>({ style: { unstable_minWidth: { 600: { flexDirection: 'row' } } } })
accept<ViewProps>({ style: [{ gap: 16 }, { unstable_minWidth: { 600: { gap: 24 } } }] })

StyleSheet.create({
  box: { gap: 16, unstable_minWidth: { 600: { gap: 24 }, 840: { flexDirection: 'row' } } },
  label: { fontSize: 14, unstable_minWidth: { 600: { fontSize: 16 } } },
})

// @ts-expect-error A view block has no text key.
accept<ViewStyle>({ unstable_minWidth: { 600: { fontSize: 16 } } })
// @ts-expect-error A value has the type of its key.
accept<ViewStyle>({ unstable_minWidth: { 600: { flexDirection: 'sideways' } } })
// @ts-expect-error A block has no width values of its own.
accept<ViewStyle>({ unstable_minWidth: { 600: { unstable_minWidth: {} } } })
// @ts-expect-error A block is a style.
accept<ViewStyle>({ unstable_minWidth: { 600: 24 } })
// @ts-expect-error The prop of a view has no text key in a block.
accept<ViewProps>({ style: { unstable_minWidth: { 600: { fontSize: 16 } } } })
