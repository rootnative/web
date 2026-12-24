import type { JsonLd } from '../types'
import { jsonLd, thing } from './compact'
import { offerRef, type OfferInput } from './offer'
import { aggregateRating, type RatingInput } from './rating'

export type ProductInput = {
  name: string
  url: string
  image?: string | undefined
  description?: string | undefined
  brand?: string | undefined
  sku?: string | undefined
  offers?: OfferInput | undefined
  aggregateRating?: RatingInput | undefined
}

export function product(input: ProductInput): JsonLd {
  return jsonLd('Product', {
    name: input.name,
    url: input.url,
    image: input.image,
    description: input.description,
    sku: input.sku,
    brand: input.brand ? thing('Brand', { name: input.brand }) : undefined,
    offers: offerRef(input.offers),
    aggregateRating: aggregateRating(input.aggregateRating),
  })
}
