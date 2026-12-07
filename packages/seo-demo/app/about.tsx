import { toMetadata, type PageMetadata } from '@rootnative/seo'
import { Heading } from '@rootnative/seo/react'
import { Link } from 'expo-router'
import type { ReactElement } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { aboutMeta, site } from '../src/pages'

export function generateMetadata(): PageMetadata {
  return toMetadata(site, aboutMeta)
}

// No `PageHead`: after a client navigation, `RouteHead` in the layout writes the head of this
// route from `findPage`.
export default function About(): ReactElement {
  return (
    <View style={styles.page}>
      <Heading level={1}>About</Heading>
      <Text>How the site picks its films.</Text>
      <Link href="/">Home</Link>
    </View>
  )
}

const styles = StyleSheet.create({ page: { gap: 12, padding: 24 } })
