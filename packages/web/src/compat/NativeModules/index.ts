import { UIManager } from '../UIManager'

/**
 * Compat export. A browser has no native modules. A library that looks one up, such as
 * `NativeModules.EXDevLauncher`, gets `undefined` and takes its path for a missing module. The
 * object is the one of react-native-web: only `UIManager`.
 */
export const NativeModules: {
  UIManager: typeof UIManager
  // React Native types each module as `any`.
  // oxlint-disable-next-line typescript/no-explicit-any
  [moduleName: string]: any
} = { UIManager }
