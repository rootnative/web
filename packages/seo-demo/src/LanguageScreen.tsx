import { PageHead } from '@rootnative/seo/expo-router'
import { Heading } from '@rootnative/seo/react'
import { Link } from 'expo-router'
import type { ReactElement } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { i18nMeta } from './pages'

// One page in two languages. Each version lists both in `alternates`, itself included, so the
// head of each has the same `hreflang` set.
export function LanguageScreen({ lang }: { lang: 'en' | 'de' }): ReactElement {
  const meta = i18nMeta(lang)
  return (
    <View style={styles.page}>
      <PageHead {...meta} />
      <Heading level={1}>{meta.title}</Heading>
      {lang === 'en' ? (
        <Text>This page has a German version.</Text>
      ) : (
        <Text>Diese Seite hat eine englische Version.</Text>
      )}
      <Link href={lang === 'en' ? '/de/i18n' : '/i18n'}>
        {lang === 'en' ? 'Deutsch' : 'English'}
      </Link>
    </View>
  )
}

const styles = StyleSheet.create({ page: { gap: 12, padding: 24 } })
