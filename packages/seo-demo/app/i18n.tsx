import { toMetadata, type PageMetadata } from '@rootnative/seo'
import type { ReactElement } from 'react'

import { LanguageScreen } from '../src/LanguageScreen'
import { i18nMeta, site } from '../src/pages'

export function generateMetadata(): PageMetadata {
  return toMetadata(site, i18nMeta('en'))
}

export default function English(): ReactElement {
  return <LanguageScreen lang="en" />
}
