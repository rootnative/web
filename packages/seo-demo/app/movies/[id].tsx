import { toMetadata, type PageMeta, type PageMetadata } from '@rootnative/seo'
import { Picture } from '@rootnative/seo/expo-image'
import { PageHead } from '@rootnative/seo/expo-router'
import { Heading } from '@rootnative/seo/react'
import { Link, useLocalSearchParams } from 'expo-router'
import type { ReactElement } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { movieIds, movieMeta, site } from '../../src/pages'

// The export also writes the route itself, with no entry. That page has no canonical URL.
const unknownMovie: PageMeta = { title: 'No such film', noindex: true }

export function generateStaticParams(): { id: string }[] {
  return movieIds.map((id) => ({ id }))
}

export function generateMetadata(_request: unknown, params: { id: string }): PageMetadata {
  return toMetadata(site, movieMeta(params.id) ?? unknownMovie)
}

export default function Movie(): ReactElement {
  const { id } = useLocalSearchParams<{ id: string }>()
  const meta = movieMeta(id)
  if (meta === undefined) {
    return (
      <View style={styles.page}>
        <PageHead {...unknownMovie} />
        <Heading level={1}>No such film</Heading>
      </View>
    )
  }
  return (
    <View style={styles.page}>
      <PageHead {...meta} />
      <Heading level={1}>{meta.title}</Heading>
      <Picture
        source={`/posters/${id}.svg`}
        alt={meta.imageAlt ?? meta.title}
        width={200}
        height={300}
      />
      <Text>{meta.description}</Text>
      <Link href="/">Home</Link>
    </View>
  )
}

const styles = StyleSheet.create({ page: { gap: 12, padding: 24 } })
