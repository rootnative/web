// Names that React Native and react-native-web have, and that libraries import on the web, such as
// `NativeModules` in `expo-constants`. Without them, the build stops with MISSING_EXPORT.
import {
  DeviceEventEmitter,
  LogBox,
  NativeEventEmitter,
  NativeModules,
  UIManager,
} from 'react-native'

LogBox.ignoreLogs(['A warning'])

const received: string[] = []
const subscription = DeviceEventEmitter.addListener('ping', (value: string) => received.push(value))
new NativeEventEmitter().emit('ping', 'event')
subscription.remove()

export const nativeNames = `${received.join(' ')} ${NativeModules.UIManager === UIManager ? 'UIManager' : 'no UIManager'}`
