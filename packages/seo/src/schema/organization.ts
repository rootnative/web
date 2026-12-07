import type { JsonLd } from '../types'
import { jsonLd } from './compact'

export type OrganizationInput = {
  name: string
  url: string
  logo?: string | undefined
  /** Profile URLs on other sites. */
  sameAs?: string[] | undefined
}

export function organization(input: OrganizationInput): JsonLd {
  return jsonLd('Organization', {
    name: input.name,
    url: input.url,
    logo: input.logo,
    sameAs: input.sameAs,
  })
}
