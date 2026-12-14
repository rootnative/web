// The bundler plugins resolve the module name `react-native-web` to this file, for a library that
// imports react-native-web by name. It has each export of the package. `StyleSheet` has the
// callable shape of react-native-web's.
export * from '../../index'
export { StyleSheet, type ResolvedStyle } from './StyleSheet'
