/**
 * Compat export. React Native's LogBox shows warnings and errors inside the app. In a browser they
 * go to the console, so each method does nothing, as in react-native-web.
 */
export const LogBox: {
  ignoreLogs(patterns: ReadonlyArray<string | RegExp>): void
  ignoreAllLogs(value?: boolean): void
  install(): void
  uninstall(): void
} = {
  ignoreLogs() {},
  ignoreAllLogs() {},
  install() {},
  uninstall() {},
}
