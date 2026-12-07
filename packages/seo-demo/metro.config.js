// Expo's Metro config with `withRootNative`, which sends each name of react-native and
// react-native-web to `@rootnative/web-expo` on the web.

const { withRootNative } = require('@rootnative/web-expo/metro.cjs')
const { getDefaultConfig } = require('expo/metro-config')

module.exports = withRootNative(getDefaultConfig(__dirname))
