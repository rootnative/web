import { toMetadata, type PageMetadata } from '@rootnative/seo'
import { PageHead } from '@rootnative/seo/expo-router'
import { Heading } from '@rootnative/seo/react'
import { Link } from 'expo-router'
import type { ReactElement } from 'react'
import { StyleSheet, View } from 'react-native'

import { notFoundMeta, site } from '../src/pages'

// A static export doesn't call this for `+not-found`, so `rootnative-seo --not-found-title`
// writes the head into the file. A server export calls it.
export function generateMetadata(): PageMetadata {
  return toMetadata(site, notFoundMeta)
}

export default function NotFound(): ReactElement {
  return (
    <View style={styles.page}>
      <PageHead {...notFoundMeta} />
      <Heading level={1}>Page not found</Heading>
      <Link href="/">Home</Link>
    </View>
  )
}

const styles = StyleSheet.create({ page: { gap: 12, padding: 24 } })
