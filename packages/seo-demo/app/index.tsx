import { toMetadata, type PageMetadata } from '@rootnative/seo'
import { PageHead } from '@rootnative/seo/expo-router'
import { Heading } from '@rootnative/seo/react'
import { Link } from 'expo-router'
import type { ReactElement } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { homeMeta, site } from '../src/pages'

export function generateMetadata(): PageMetadata {
  return toMetadata(site, homeMeta)
}

export default function Home(): ReactElement {
  return (
    <View style={styles.page}>
      <PageHead {...homeMeta} />
      <Heading level={1}>Trek</Heading>
      <Text>Films to watch on a long trip.</Text>
      <Link href="/movies/1">Dune</Link>
      <Link href="/movies/2">Arrival</Link>
      <Link href="/about">About</Link>
      <Link href="/i18n">Languages</Link>
    </View>
  )
}

const styles = StyleSheet.create({ page: { gap: 12, padding: 24 } })
