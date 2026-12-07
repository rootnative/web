import type { JsonLd } from '../types'
import { jsonLd, personRef } from './compact'

export type ArticleInput = {
  headline: string
  url: string
  image?: string | undefined
  description?: string | undefined
  /** ISO 8601 date or date-time. */
  datePublished?: string | undefined
  dateModified?: string | undefined
  author?: string | { name: string; url?: string | undefined } | undefined
}

export function article(input: ArticleInput): JsonLd {
  return jsonLd('Article', {
    headline: input.headline,
    url: input.url,
    mainEntityOfPage: input.url,
    image: input.image,
    description: input.description,
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    author: personRef(input.author),
  })
}
