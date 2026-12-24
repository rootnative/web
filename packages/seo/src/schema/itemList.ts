import type { JsonLd } from '../types'
import { jsonLd, thing } from './compact'

/** A schema.org object in a list: the result of a builder, or an object of your own. */
export type ListedThing = { '@type': string; [key: string]: unknown }

export type ItemListInput = {
  name?: string | undefined
  /**
   * The URL of the page of each item, or the items themselves. Use URLs when
   * each item has a page with its own JSON-LD.
   */
  items: string[] | ListedThing[]
}

/** A list in the order of the page. An empty URL gets no entry and no position. */
export function itemList(input: ItemListInput): JsonLd {
  const items: (string | ListedThing)[] = input.items
  return jsonLd('ItemList', {
    name: input.name,
    itemListElement: items
      .filter((item) => typeof item !== 'string' || item.trim() !== '')
      .map((item, index) => {
        const position = index + 1
        if (typeof item === 'string') return thing('ListItem', { position, url: item })
        const { '@context': _context, ...fields } = item
        return thing('ListItem', { position, item: fields })
      }),
  })
}
