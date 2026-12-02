// The Vite plugin resolves `expo-font` to this file. The real `expo-font` loads
// `expo-modules-core`, whose JavaScript imports names that only its type files declare, such as
// `EventEmitter`, so it stops the build. The error makes this file act as a missing module: a
// library that loads `expo-font` in a `try` block, as the icon sets of `@react-native-vector-icons`
// do, goes on without it.
export {}

throw new Error(
  "expo-font doesn't run on @rootnative/web without Expo. The Vite plugin resolves it to this module. See https://rootnative.github.io/web/vite-plugin#expo-modules",
)
