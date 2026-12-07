import { defineSite, type PageMeta, type Site } from '@rootnative/seo'
import { movie, webSite } from '@rootnative/seo/schema'

import seo from './seo.json'

// The export check reads the same file: it writes the head of the not-found page after the
// export, because a static export doesn't call `generateMetadata` for `+not-found`.
export const site: Site = defineSite(seo.site)
export const notFoundMeta: PageMeta = seo.notFound

export const homeMeta: PageMeta = {
  title: 'Home',
  description: 'Films to watch on a long trip.',
  url: '/',
  jsonLd: [webSite({ name: site.name, url: site.url })],
}

const movies: Record<string, { title: string; overview: string; year: string }> = {
  '1': { title: 'Dune', overview: 'A family takes over a desert planet.', year: '2021' },
  '2': { title: 'Arrival', overview: 'A linguist learns the language of visitors.', year: '2016' },
}

export const movieIds: string[] = Object.keys(movies)

export function movieMeta(id: string): PageMeta | undefined {
  const entry = movies[id]
  if (entry === undefined) return undefined
  const url = `/movies/${id}`
  return {
    title: entry.title,
    description: entry.overview,
    url,
    image: `/posters/${id}.svg`,
    imageSize: { width: 400, height: 600 },
    imageAlt: `The poster of ${entry.title}`,
    type: 'video.movie',
    jsonLd: [
      movie({
        name: entry.title,
        url: `${site.url}${url}`,
        description: entry.overview,
        datePublished: entry.year,
      }),
    ],
  }
}

const i18nAlternates = [
  { lang: 'en', url: '/i18n' },
  { lang: 'de', url: '/de/i18n' },
]

export function i18nMeta(lang: 'en' | 'de'): PageMeta {
  return lang === 'en'
    ? { title: 'Languages', url: '/i18n', alternates: i18nAlternates }
    : { title: 'Sprachen', url: '/de/i18n', locale: 'de_DE', alternates: i18nAlternates }
}

export const aboutMeta: PageMeta = {
  title: 'About',
  description: 'How the site picks its films.',
  url: '/about',
}

// The head of each screen that has no `PageHead`. `RouteHead` reads it.
const routeMeta: Record<string, PageMeta> = { '/about': aboutMeta }

export function findPage(pathname: string): PageMeta | undefined {
  return routeMeta[pathname]
}
