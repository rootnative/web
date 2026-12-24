import type { JsonLd } from '../types'
import { jsonLd } from './compact'
import { offerRef, type OfferInput } from './offer'
import { aggregateRating, type RatingInput } from './rating'

export type SoftwareOfferInput = Omit<OfferInput, 'priceCurrency'> & {
  /** ISO 4217 code, for example `USD`. A free app needs none. */
  priceCurrency?: string | undefined
}

export type SoftwareApplicationInput = {
  name: string
  url: string
  /** The default is `SoftwareApplication`. */
  type?: 'SoftwareApplication' | 'MobileApplication' | 'WebApplication' | undefined
  image?: string | undefined
  description?: string | undefined
  /** For example `GameApplication` or `FinanceApplication`. */
  applicationCategory?: string | undefined
  /** For example `['iOS', 'Android']`, written as `iOS, Android`. */
  operatingSystem?: string | string[] | undefined
  /** `{ price: 0 }` for a free app. */
  offers?: SoftwareOfferInput | undefined
  aggregateRating?: RatingInput | undefined
}

/**
 * An app. Google shows a rich result only with `offers` and an
 * `aggregateRating`; without them the object still names the app.
 */
export function softwareApplication(input: SoftwareApplicationInput): JsonLd {
  const { operatingSystem } = input
  return jsonLd(input.type ?? 'SoftwareApplication', {
    name: input.name,
    url: input.url,
    image: input.image,
    description: input.description,
    applicationCategory: input.applicationCategory,
    operatingSystem: Array.isArray(operatingSystem) ? operatingSystem.join(', ') : operatingSystem,
    offers: offerRef(input.offers),
    aggregateRating: aggregateRating(input.aggregateRating),
  })
}
