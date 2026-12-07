import { RouteHead } from '@rootnative/seo/expo-router'
import { SeoProvider } from '@rootnative/seo/react'
import { Stack } from 'expo-router'
import type { ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'

import { findPage, site } from '../src/pages'

// Each screen renders its own `h1`, so the stack hides the header: a header title is an `h1` too.
const screenOptions = { headerShown: false }

// One `main` around the navigator. `RouteHead` goes after the navigator, so a `PageHead` on the
// screen claims the route first.
export default function Layout(): ReactElement {
  return (
    <SeoProvider site={site}>
      <View role="main" style={styles.main}>
        <Stack screenOptions={screenOptions} />
      </View>
      <RouteHead defaults={findPage} />
    </SeoProvider>
  )
}

const styles = StyleSheet.create({ main: { flex: 1 } })
