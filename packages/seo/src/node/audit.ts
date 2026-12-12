import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { sameLanguage } from '../lang'
import type { PageAlternate } from '../types'
import {
  absoluteSiteUrl,
  attributesOf,
  decodeEntities,
  htmlLang,
  isRouteTemplate,
  isSpecialOrTemplate,
  isUnder,
  exportLayout,
  listHtmlFiles,
  noPagesMessage,
  pageLangOf,
  readHead,
  skipReason,
  type ExportedPage,
  type ExportLayout,
} from './export'

/**
 * One rule of `auditExport`. Pass a rule in `ignore` to skip it. A finding of
 * `description`, `duplicate`, `image` or `links` is a warning, not a problem.
 */
export type AuditRule =
  | 'title'
  | 'canonical'
  | 'h1'
  | 'main'
  | 'lang'
  | 'alt'
  | 'hreflang'
  | 'sitemap'
  | 'description'
  | 'duplicate'
  | 'image'
  | 'links'

/** Every rule of `auditExport`, the warning rules last. */
export const AUDIT_RULES: readonly AuditRule[] = [
  'title',
  'canonical',
  'h1',
  'main',
  'lang',
  'alt',
  'hreflang',
  'sitemap',
  'description',
  'duplicate',
  'image',
  'links',
]

export type AuditProblem = {
  /** The path of the page under the pages folder, or `sitemap.xml`. */
  file: string
  rule: AuditRule
  message: string
}

export type AuditExportOptions = {
  /** The export folder, for example `dist`. */
  outDir: string
  /**
   * The absolute origin and base path. The default is the canonical link of
   * `index.html`. The `sitemap` rule needs it to know which page must be in
   * the sitemap; with neither, that half of the rule is skipped.
   */
  siteUrl?: string | undefined
  /** Rules to skip. */
  ignore?: AuditRule[] | undefined
  /**
   * Paths of the domain that another deploy serves, such as `/docs`, from the
   * root of the domain as a `links` warning prints them. The `links` rule
   * doesn't check a link to such a path or below it.
   */
  external?: string[] | undefined
}

export type AuditResult = {
  /** The number of HTML files read. */
  pages: number
  /** Every failed rule, sorted by file. Empty when the export passes. */
  problems: AuditProblem[]
  /**
   * Every finding of the rules `description`, `duplicate`, `image` and
   * `links`, sorted by file. They don't fail the export: the CLI fails on
   * them only with `--strict`.
   */
  warnings: AuditProblem[]
}

const TITLE = /<title\b[^>]*>([\s\S]*?)<\/title>/gi
const H1 = /<h1[\s>]/gi
const MAIN = /<main[\s>]/gi
const IMG = /<img\b([^>]*)>/gi
const LOC = /<loc>([\s\S]*?)<\/loc>/gi
const URL_ENTRY = /<url>([\s\S]*?)<\/url>/gi
const XHTML_LINK = /<xhtml:link\b([^>]*?)\/?>/gi
/**
 * A language, then an optional script and an optional region: `en`,
 * `zh-Hant`, `en-GB`, `es-419`. Google reads ISO 639-1 and ISO 3166-1.
 */
const LANGUAGE_CODE = /^(?:x-default|[a-z]{2,3}(?:-[a-z]{4})?(?:-(?:[a-z]{2}|\d{3}))?)$/i
const META = /<meta\b([^>]*)>/gi
const ANCHOR = /<a\b([^>]*)>/gi
const SCRIPT = /<script\b[^>]*>[\s\S]*?<\/script>/gi
const FILE_EXTENSION = /\.[a-z0-9]+$/i
/** The character `clipDescription` ends a clipped text with. */
const CLIP_END = '…'

/** From Expo SDK 58 the static export writes no `PageHead` tag into the page. */
const SDK_58_HINT =
  'On Expo SDK 58 and later, the route must also export `generateMetadata` that returns `toMetadata(site, meta)`.'
/**
 * The static export skips internal routes, so it never calls the
 * `generateMetadata` of a not-found route. A server renders that head.
 */
const NOT_FOUND_HINT =
  'On Expo SDK 58 and later, a static export writes no head for a not-found route: Expo does not call its `generateMetadata`. Write the head into the file after the export, for example with `headTagsHtml(toHeadTags(site, meta))`.'
const NOT_FOUND_FILE = /(^|\/)\+not-found\.html$/

function headHint(page: AuditedPage, server: boolean): string {
  return !server && NOT_FOUND_FILE.test(page.file) ? NOT_FOUND_HINT : SDK_58_HINT
}

type AuditedPage = ExportedPage & {
  titles: string[]
  h1: number
  main: number
  lang: string | undefined
  /** The number of `<img>` tags with no `alt` attribute. */
  imgNoAlt: number
  /** The `content` of `<meta name="description">`, trimmed. */
  description: string | undefined
  /** The `content` of `<meta property="og:image">`, trimmed. */
  image: string | undefined
  /** The `href` of each `<a>` in the body, outside `<script>`, decoded. */
  links: string[]
}

function headOf(html: string): string {
  const end = html.search(/<\/head>/i)
  return end === -1 ? html : html.slice(0, end)
}

function bodyOf(html: string): string {
  const end = html.search(/<\/head>/i)
  return end === -1 ? html : html.slice(end)
}

async function readPage(outDir: string, file: string): Promise<AuditedPage> {
  const html = await readFile(join(outDir, file), 'utf8')
  const head = headOf(html)
  const titles = [...head.matchAll(TITLE)].map((match) => decodeEntities(match[1] ?? '').trim())
  let description: string | undefined
  let image: string | undefined
  for (const match of head.matchAll(META)) {
    const attributes = attributesOf(match[1] ?? '')
    const content = attributes.content?.trim() ?? ''
    if (description === undefined && attributes.name?.toLowerCase() === 'description') {
      description = content
    }
    if (image === undefined && attributes.property?.toLowerCase() === 'og:image') image = content
  }
  const links = [...bodyOf(html).replace(SCRIPT, '').matchAll(ANCHOR)]
    .map((match) => attributesOf(match[1] ?? '').href)
    .filter((href) => href !== undefined)
  const h1 = (html.match(H1) ?? []).length
  const main = (html.match(MAIN) ?? []).length
  const lang = htmlLang(html)
  const imgNoAlt = [...html.matchAll(IMG)].filter(
    (match) => !('alt' in attributesOf(match[1] ?? '')),
  ).length
  const path = file.replace(/\.html$/, '')
  const route = path === 'index' ? '/' : `/${path.replace(/\/index$/, '')}`
  return {
    file,
    route,
    ...readHead(html),
    titles,
    h1,
    main,
    lang,
    imgNoAlt,
    description,
    image,
    links,
  }
}

function count(n: number, noun: string): string {
  return `${n} <${noun}> tags`
}

function pageProblems(page: AuditedPage, rules: Set<AuditRule>, server: boolean) {
  const problems: AuditProblem[] = []
  const add = (rule: AuditRule, message: string) =>
    problems.push({ file: page.file, rule, message })
  const hint = headHint(page, server)

  if (rules.has('title')) {
    if (page.titles.length === 0) add('title', `no <title>. ${hint}`)
    else if (page.titles.length > 1)
      add('title', `${count(page.titles.length, 'title')}, expected one`)
    else if (page.titles[0] === '') add('title', 'empty <title>. Pass `title` to `PageHead`.')
  }

  if (rules.has('canonical')) {
    if (!page.canonical && !page.noindex) {
      add(
        'canonical',
        `no canonical link and no noindex. Pass \`url\` to \`PageHead\`, or \`noindex\` on a page a crawler must not index. ${hint}`,
      )
    } else if (page.canonical && !/^https?:\/\//.test(page.canonical)) {
      add('canonical', `canonical link "${page.canonical}" is not absolute`)
    }
  }

  if (rules.has('h1')) {
    if (page.h1 === 0) add('h1', 'no <h1>')
    else if (page.h1 > 1) {
      add(
        'h1',
        `${count(page.h1, 'h1')}, expected one. The AppBar title is level 1 by default; pass \`titleLevel\` to a bar inside the page.`,
      )
    }
  }

  if (rules.has('main')) {
    if (page.main === 0) {
      add(
        'main',
        'no <main>. Give the view around the screen content `role="main"`, once per page.',
      )
    } else if (page.main > 1) {
      add('main', `${count(page.main, 'main')}, expected one`)
    }
  }

  if (rules.has('lang')) {
    const own = pageLangOf(page)
    if (!page.lang) {
      add('lang', 'no lang on <html>. Set it in app/+html.tsx.')
    } else if (!server && own && !sameLanguage(page.lang, own)) {
      // A server export renders each page at request time, so no file can
      // carry the language of the page: the page sets it after hydration.
      add(
        'lang',
        `lang on <html> is "${page.lang}", but the page is in "${own}" (its hreflang link to itself, or its og:locale). Run \`rootnative-seo <outDir>\` after the export: it sets the lang of the page.`,
      )
    }
  }

  if (rules.has('alt') && page.imgNoAlt > 0) {
    add(
      'alt',
      `${page.imgNoAlt} <img> ${page.imgNoAlt === 1 ? 'tag has' : 'tags have'} no alt. Pass \`alt\` to \`Picture\`, or \`alt=""\` for a decorative image.`,
    )
  }

  return problems
}

function sitemapProblems(
  xml: string | undefined,
  pages: AuditedPage[],
  siteUrl: string | undefined,
): AuditProblem[] {
  if (xml === undefined) {
    return [
      {
        file: 'sitemap.xml',
        rule: 'sitemap',
        message: 'missing. Run `rootnative-seo <outDir>` after the export.',
      },
    ]
  }

  const locs = new Set([...xml.matchAll(LOC)].map((match) => decodeEntities(match[1] ?? '').trim()))
  const canonicals = new Set(pages.map((page) => page.canonical).filter((url) => url !== undefined))
  const problems: AuditProblem[] = []
  for (const loc of locs) {
    if (!canonicals.has(loc)) {
      problems.push({
        file: 'sitemap.xml',
        rule: 'sitemap',
        message: `lists ${loc}, and no page declares it as its canonical link`,
      })
    }
  }

  if (siteUrl === undefined) return problems
  const listed = new Set<string>()
  for (const page of pages) {
    if (skipReason(page, siteUrl, listed) !== undefined) continue
    if (page.canonical === undefined) continue
    listed.add(page.canonical)
    if (!locs.has(page.canonical)) {
      problems.push({
        file: page.file,
        rule: 'sitemap',
        message: `${page.canonical} is not in sitemap.xml`,
      })
    }
  }
  return problems
}

function alternateKey({ lang, url }: PageAlternate): string {
  return `${lang.toLowerCase()} ${url}`
}

function isDefault({ lang }: PageAlternate): boolean {
  return lang.toLowerCase() === 'x-default'
}

/**
 * The `hreflang` links of every indexable page: valid codes, absolute URLs,
 * one link per code, a link to the page itself, and the same set on every
 * page the set names. A link to a page outside the export is checked for
 * its shape only.
 */
function hreflangProblems(pages: AuditedPage[], siteUrl: string | undefined): AuditProblem[] {
  const problems: AuditProblem[] = []
  const reported = new Set<string>()
  const add = (file: string, message: string, once?: string) => {
    if (once !== undefined) {
      if (reported.has(once)) return
      reported.add(once)
    }
    problems.push({ file, rule: 'hreflang', message })
  }
  const byCanonical = new Map<string, AuditedPage>()
  for (const page of pages) {
    if (page.canonical !== undefined && !byCanonical.has(page.canonical)) {
      byCanonical.set(page.canonical, page)
    }
  }

  for (const page of pages) {
    if (page.alternates.length === 0 || page.noindex) continue
    const counts = new Map<string, number>()
    for (const { lang, url } of page.alternates) {
      if (!LANGUAGE_CODE.test(lang)) {
        add(
          page.file,
          `hreflang "${lang}" is not a language code. Use a code such as "en" or "en-US", or "x-default".`,
        )
      } else if (/-uk$/i.test(lang)) {
        add(page.file, `hreflang "${lang}": the region code of the United Kingdom is GB.`)
      }
      if (!/^https?:\/\//.test(url)) {
        add(page.file, `the hreflang "${lang}" link "${url}" is not absolute`)
      }
      const code = lang.toLowerCase()
      counts.set(code, (counts.get(code) ?? 0) + 1)
    }
    for (const [code, n] of counts) {
      if (n > 1) add(page.file, `${n} hreflang links for "${code}", expected one`)
    }

    const canonical = page.canonical
    if (canonical === undefined) continue
    const self = page.alternates.some(
      (alternate) => alternate.url === canonical && !isDefault(alternate),
    )
    if (!self) {
      add(
        page.file,
        `no hreflang link to this page (${canonical}). List every language version, this page included.`,
      )
    }

    for (const alternate of page.alternates) {
      if (alternate.url === canonical) continue
      const target = byCanonical.get(alternate.url)
      if (!target) {
        if (siteUrl !== undefined && isUnder(siteUrl, alternate.url)) {
          add(
            page.file,
            `the hreflang "${alternate.lang}" link points to ${alternate.url}, and no page declares it as its canonical link`,
          )
        }
        continue
      }
      if (target.noindex) {
        add(
          page.file,
          `the hreflang "${alternate.lang}" link points to ${alternate.url}, which has noindex`,
        )
        continue
      }
      if (target.alternates.length === 0) {
        add(
          target.file,
          `no hreflang links, and ${page.file} names this page "${alternate.lang}". Every language version lists the same links.`,
          `${target.file} none`,
        )
        continue
      }
      const theirs = new Set(target.alternates.map(alternateKey))
      const targetHasSelf = target.alternates.some(
        (link) => link.url === target.canonical && !isDefault(link),
      )
      for (const link of page.alternates) {
        const key = alternateKey(link)
        if (theirs.has(key)) continue
        // A page with no link to itself has its own problem above.
        if (link.url === target.canonical && !targetHasSelf) continue
        add(
          target.file,
          `no hreflang "${link.lang}" link to ${link.url}, and ${page.file} lists it. Every language version lists the same links.`,
          `${target.file} ${key}`,
        )
      }
    }
  }
  return problems
}

/**
 * The `xhtml:link` entries of the sitemap against the `hreflang` links of
 * the page at each `<loc>`. The sitemap may leave them out; when it lists
 * them, it lists the same set.
 */
function sitemapHreflangProblems(xml: string, pages: AuditedPage[]): AuditProblem[] {
  const problems: AuditProblem[] = []
  const add = (message: string) => problems.push({ file: 'sitemap.xml', rule: 'hreflang', message })
  let linked = false
  for (const entry of xml.matchAll(URL_ENTRY)) {
    const body = entry[1] ?? ''
    const loc = decodeEntities(body.match(/<loc>([\s\S]*?)<\/loc>/i)?.[1] ?? '').trim()
    const links: PageAlternate[] = [...body.matchAll(XHTML_LINK)].map((match) => {
      const attributes = attributesOf(match[1] ?? '')
      return { lang: attributes.hreflang ?? '', url: attributes.href ?? '' }
    })
    if (links.length === 0) continue
    linked = true
    const page = pages.find((candidate) => candidate.canonical === loc)
    if (!page) continue
    const listed = new Set(links.map(alternateKey))
    const declared = new Set(page.alternates.map(alternateKey))
    const same = listed.size === declared.size && [...listed].every((key) => declared.has(key))
    if (!same) {
      add(`the xhtml:link entries of ${loc} differ from the hreflang links of ${page.file}`)
    }
  }
  if (linked && !/xmlns:xhtml\s*=\s*["']http:\/\/www\.w3\.org\/1999\/xhtml["']/.test(xml)) {
    add('has xhtml:link entries and no xmlns:xhtml="http://www.w3.org/1999/xhtml" on <urlset>')
  }
  return problems
}

/** A page that a search result can show: no `noindex`, not a special route or a route template. */
function isIndexable(page: AuditedPage): boolean {
  return !page.noindex && !isSpecialOrTemplate(page.file)
}

/** A long value, cut to fit in one line of a message. */
function quote(value: string): string {
  return `"${value.length > 60 ? `${value.slice(0, 59)}…` : value}"`
}

/** The `description` and `image` rules of one indexable page. */
function pageWarnings(page: AuditedPage, rules: Set<AuditRule>): AuditProblem[] {
  if (!isIndexable(page)) return []
  const warnings: AuditProblem[] = []
  const add = (rule: AuditRule, message: string) =>
    warnings.push({ file: page.file, rule, message })

  if (rules.has('description')) {
    if (!page.description) {
      add(
        'description',
        'no description, so a search result shows text that the search engine picks. Pass `description` to `PageHead`.',
      )
    } else if (page.description.endsWith(CLIP_END)) {
      add(
        'description',
        `the description ends with "${CLIP_END}" after ${page.description.length} characters: \`clipDescription\` cut it at \`descriptionLimit\` (160 by default). Write a shorter one, so it ends where you choose.`,
      )
    }
  }

  if (rules.has('image')) {
    if (!page.image) {
      add(
        'image',
        'no og:image, so a link preview of the page has no picture. Pass `image` to `PageHead`.',
      )
    } else if (!/^https?:\/\//.test(page.image)) {
      add('image', `og:image ${quote(page.image)} is not absolute, so a link preview can't load it`)
    }
  }
  return warnings
}

/**
 * Two indexable pages with the same title, or the same description. A
 * language version that an `hreflang` link names, and a page with the same
 * canonical link, may share them.
 */
function duplicateWarnings(pages: AuditedPage[]): AuditProblem[] {
  const indexable = pages.filter(isIndexable)
  const warnings: AuditProblem[] = []
  const check = (kind: 'title' | 'description', valueOf: (page: AuditedPage) => string) => {
    const groups = new Map<string, AuditedPage[]>()
    for (const page of indexable) {
      const value = valueOf(page)
      if (value !== '') groups.set(value, [...(groups.get(value) ?? []), page])
    }
    for (const [value, group] of groups) {
      for (const page of group) {
        const versions = new Set(page.alternates.map((alternate) => alternate.url))
        const others = group.filter(
          (other) =>
            other !== page &&
            (other.canonical === undefined ||
              (other.canonical !== page.canonical && !versions.has(other.canonical))),
        )
        if (others.length === 0) continue
        warnings.push({
          file: page.file,
          rule: 'duplicate',
          message: `the ${kind} ${quote(value)} is also the ${kind} of ${others.map((other) => other.file).join(', ')}. Give each page its own ${kind}, so a search result shows the right page.`,
        })
      }
    }
  }
  check('title', (page) => (page.titles.length === 1 ? (page.titles[0] ?? '') : ''))
  check('description', (page) => page.description ?? '')
  return warnings
}

/** The paths a dynamic route answers: `/movies/[id]` answers `/movies/42`. */
function routePattern(route: string): RegExp {
  const source = route
    .split('/')
    .map((segment) => {
      if (/^\[\.\.\.[^\]]+\]$/.test(segment)) return '.+'
      if (/^\[[^\]]+\]$/.test(segment)) return '[^/]+'
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    })
    .join('/')
  return new RegExp(`^${source}$`)
}

function decodePath(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

/** The `external` paths with no trailing slash. Throws on a path with no `/` at the start. */
function externalPaths(paths: string[] | undefined): string[] {
  return (paths ?? []).map((path) => {
    if (!path.startsWith('/')) {
      throw new Error(`auditExport: each \`external\` path must start with "/", got "${path}".`)
    }
    return path.replace(/\/+$/, '')
  })
}

/**
 * Each internal `<a href>` with no page or file in the export. A link to a
 * route template counts as found only in a server export: the server answers
 * every slug, and a static host answers only a slug with its own page. A
 * link to an `external` path or below it goes to another deploy, so it isn't
 * checked.
 */
async function linkWarnings(
  pages: AuditedPage[],
  layout: ExportLayout,
  siteUrl: string | undefined,
  external: string[],
): Promise<AuditProblem[]> {
  const base = siteUrl ?? 'http://localhost'
  const basePath = new URL(`${base}/`).pathname
  const routes = new Set(pages.map((page) => page.route))
  const pageFiles = new Set(pages.map((page) => page.file))
  const templates = layout.server
    ? pages.filter((page) => isRouteTemplate(page.file)).map((page) => routePattern(page.route))
    : []
  const files = new Map<string, Promise<boolean>>()
  const hasFile = (path: string): Promise<boolean> => {
    let found = files.get(path)
    if (found === undefined) {
      found = stat(join(layout.filesDir, path))
        .then((info) => info.isFile())
        .catch(() => false)
      files.set(path, found)
    }
    return found
  }
  const exists = async (path: string): Promise<boolean> => {
    const route = path === '' ? '/' : `/${path}`
    if (routes.has(route)) return true
    if (FILE_EXTENSION.test(path)) return pageFiles.has(path) || (await hasFile(path))
    return templates.some((pattern) => pattern.test(route))
  }

  const warnings: AuditProblem[] = []
  for (const page of pages) {
    const pageUrl = new URL(`${base}${page.route === '/' ? '/' : page.route}`)
    const reported = new Set<string>()
    for (const href of page.links) {
      let url: URL
      try {
        url = new URL(href, pageUrl)
      } catch {
        continue
      }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') continue
      if (!isUnder(base, `${url.origin}${url.pathname}`)) continue
      const absolute = decodePath(url.pathname)
      if (external.some((prefix) => absolute === prefix || absolute.startsWith(`${prefix}/`))) {
        continue
      }
      const path = decodePath(url.pathname.slice(basePath.length)).replace(/\/+$/, '')
      if (reported.has(path) || (await exists(path))) continue
      reported.add(path)
      warnings.push({
        file: page.file,
        rule: 'links',
        message: `links to ${url.pathname}, and the export has no page or file there`,
      })
    }
  }
  return warnings
}

/**
 * Reads every `.html` page of the export in `outDir` (in `<outDir>/server`
 * for a server export) and returns each rule a page fails:
 * no `<title>` or an empty one, no canonical link on a page with no
 * `noindex`, not exactly one `<h1>`, not exactly one `<main>`, no `lang` on
 * `<html>`, an `<img>` with no `alt`, a wrong set of `hreflang` links, and a
 * `sitemap.xml` entry that no page declares or a page that must be in the
 * sitemap and is not. It also returns warnings, which don't fail the
 * export: an indexable page with no description or a clipped one, or with
 * no absolute `og:image`, two indexable pages with the same title or
 * description, and a link to a path of the site with no page or file, except
 * a path under `external`. It does not throw on a problem; the caller
 * decides. It throws when the folder does not exist or holds no HTML file,
 * and when an `external` path doesn't start with `/`.
 */
export async function auditExport(options: AuditExportOptions): Promise<AuditResult> {
  const { outDir } = options
  const external = externalPaths(options.external)
  const layout = await exportLayout(outDir)
  const { pagesDir, filesDir } = layout
  const files = await listHtmlFiles(pagesDir, 'auditExport')
  if (files.length === 0) {
    throw new Error(noPagesMessage('auditExport', outDir, layout))
  }
  const rules = new Set<AuditRule>(AUDIT_RULES)
  for (const rule of options.ignore ?? []) rules.delete(rule)

  const pages = await Promise.all(files.map((file) => readPage(pagesDir, file)))
  const problems = pages.flatMap((page) => pageProblems(page, rules, layout.server))
  const warnings = pages.flatMap((page) => pageWarnings(page, rules))
  if (rules.has('duplicate')) warnings.push(...duplicateWarnings(pages))

  let siteUrl: string | undefined
  if (rules.has('sitemap') || rules.has('hreflang') || rules.has('links')) {
    const home = pages.find((page) => page.route === '/')?.canonical
    const site = options.siteUrl ?? home
    siteUrl = site === undefined ? undefined : absoluteSiteUrl(site, 'auditExport')
  }
  if (rules.has('links')) {
    warnings.push(...(await linkWarnings(pages, layout, siteUrl, external)))
  }

  if (rules.has('sitemap') || rules.has('hreflang')) {
    const xml = await readFile(join(filesDir, 'sitemap.xml'), 'utf8').catch(() => undefined)
    if (rules.has('sitemap')) {
      problems.push(...sitemapProblems(xml, pages, siteUrl))
    }
    if (rules.has('hreflang')) {
      problems.push(...hreflangProblems(pages, siteUrl))
      if (xml !== undefined) {
        problems.push(...sitemapHreflangProblems(xml, pages))
      }
    }
  }

  problems.sort((a, b) => a.file.localeCompare(b.file))
  warnings.sort((a, b) => a.file.localeCompare(b.file))
  return { pages: pages.length, problems, warnings }
}
