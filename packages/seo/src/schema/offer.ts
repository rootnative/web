import { thing, type Compactable } from './compact'

export type OfferInput = {
  price: number | string
  /** ISO 4217 code, for example `USD`. */
  priceCurrency: string
  /** A schema.org `ItemAvailability` name, for example `InStock`. */
  availability?:
    'InStock' | 'OutOfStock' | 'PreOrder' | 'Discontinued' | 'LimitedAvailability' | undefined
  url?: string | undefined
}

/** An `Offer`. The currency is optional here, because a free app has none. */
export function offerRef(
  input: (Omit<OfferInput, 'priceCurrency'> & { priceCurrency?: string | undefined }) | undefined,
): Compactable | undefined {
  if (!input) return undefined
  return thing('Offer', {
    price: String(input.price),
    priceCurrency: input.priceCurrency,
    availability: input.availability ? `https://schema.org/${input.availability}` : undefined,
    url: input.url,
  })
}
