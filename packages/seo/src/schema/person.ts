import type { JsonLd } from '../types'
import { jsonLd, placeRef } from './compact'

export type PersonInput = {
  name: string
  url: string
  image?: string | undefined
  description?: string | undefined
  /** ISO 8601 date. */
  birthDate?: string | undefined
  deathDate?: string | undefined
  birthPlace?: string | undefined
  jobTitle?: string | undefined
  sameAs?: string[] | undefined
}

export function person(input: PersonInput): JsonLd {
  return jsonLd('Person', {
    name: input.name,
    url: input.url,
    image: input.image,
    description: input.description,
    birthDate: input.birthDate,
    deathDate: input.deathDate,
    birthPlace: placeRef(input.birthPlace),
    jobTitle: input.jobTitle,
    sameAs: input.sameAs,
  })
}
