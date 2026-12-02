// Names that React Native and react-native-web have, and that libraries import on the web, such as
// `NativeModules` in `expo-constants`. Without them, the build stops with MISSING_EXPORT.
import {
  AppRegistry,
  AssetRegistry,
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

AppRegistry.registerComponent('consumer', () => () => null)

export const nativeNames = [
  ...received,
  NativeModules.UIManager === UIManager ? 'UIManager' : 'no UIManager',
  ...AppRegistry.getAppKeys(),
  AssetRegistry.getAssetByID(1) === undefined ? 'no asset' : 'an asset',
].join(' ')
