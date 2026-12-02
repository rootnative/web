import { useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'

import { fontLoader } from './fontLoader'
import { Insets } from './Insets'
import { label } from './label'
import { nativeNames } from './nativeNames'

export function App() {
  const [count, setCount] = useState(0)
  return (
    <View role="main" style={styles.screen}>
      <Text role="heading" aria-level={1}>
        Consumer check
      </Text>
      <Text testID="platform">{Platform.OS}</Text>
      <Text testID="dev">{String(__DEV__)}</Text>
      <Text testID="label">{label}</Text>
      <Insets />
      <Text testID="font-loader">{fontLoader}</Text>
      <Text testID="native-names">{nativeNames}</Text>
      <Pressable testID="press" onPress={() => setCount((value) => value + 1)}>
        <Text testID="count">{`Pressed ${count}`}</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
})
