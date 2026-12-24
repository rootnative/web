import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { readExport, writeSeoFiles } from '../node'
import { main } from '../node/cli'
import { readHead } from '../node/export'

const SITE = 'https://example.com/app'

let outDir: string

beforeEach(async () => {
  outDir = await mkdtemp(join(tmpdir(), 'seo-export-'))
})

afterEach(async () => {
  await rm(outDir, { recursive: true, force: true })
})

function page(head: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charSet="utf-8"/>${head}</head><body><div id="root"></div></body></html>`
}

const canonical = (href: string) => `<link data-rh="true" rel="canonical" href="${href}"/>`

async function writePages(pages: Record<string, string>): Promise<void> {
  for (const [file, html] of Object.entries(pages)) {
    const path = join(outDir, file)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, html, 'utf8')
  }
}

/** One page of each kind the rules decide on, as Expo Router exports them. */
async function writeExport(): Promise<void> {
  await writePages({
    'index.html': page(canonical(`${SITE}/`)),
    'about.html': page(canonical(`${SITE}/about`)),
    'blog/index.html': page(canonical(`${SITE}/blog`)),
    'items/42.html': page(canonical(`${SITE}/items/42?tab=a&amp;b`)),
    'search.html': page('<meta name="robots" content="noindex, nofollow"/>'),
    'items/[id].html': page(''),
    '+not-found.html': page(''),
    '_sitemap.html': page(canonical(`${SITE}/_sitemap`)),
    'draft.html': page(''),
    'mirror.html': page(canonical('https://other.example/mirror')),
    '404.html': page(canonical(`${SITE}/`)),
    'dup.html': page(canonical(`${SITE}/about`)),
    '_expo/static/js/web/entry.js': 'console.log(1)',
  })
}

describe('readHead', () => {
  it('reads the canonical link in any attribute order and quote style', () => {
    expect(readHead(page(`<link href='/a?x=1&amp;y=2' rel="canonical"/>`))).toEqual({
      canonical: '/a?x=1&y=2',
      noindex: false,
      alternates: [],
    })
    expect(readHead(page('<link rel="alternate canonical" href="/b"/>')).canonical).toBe('/b')
  })

  it('reads noindex and none in a robots rule, in any case', () => {
    expect(readHead(page('<meta name="ROBOTS" content="NoIndex"/>'))).toEqual({
      canonical: undefined,
      noindex: true,
      alternates: [],
    })
    expect(readHead(page('<meta content="none" name="robots"/>')).noindex).toBe(true)
    expect(readHead(page('<meta name="robots" content="nofollow"/>')).noindex).toBe(false)
  })

  it('reads the hreflang links in order, in the spelling react-helmet-async writes', () => {
    const head = [
      `<link data-rh="true" rel="alternate" hrefLang="en" href="${SITE}/a?x=1&amp;y=2"/>`,
      `<link rel="alternate" href="${SITE}/de/a" hreflang="de"/>`,
      `<link rel="alternate" type="application/rss+xml" href="${SITE}/feed.xml"/>`,
      `<link rel="alternate" hreflang="x-default" href="${SITE}/a"/>`,
    ].join('')
    expect(readHead(page(head)).alternates).toEqual([
      { lang: 'en', url: `${SITE}/a?x=1&y=2` },
      { lang: 'de', url: `${SITE}/de/a` },
      { lang: 'x-default', url: `${SITE}/a` },
    ])
  })

  it('ignores a canonical link in the body', () => {
    const html = page('').replace(
      '<div id="root">',
      '<div id="root"><link rel="canonical" href="/late"/>',
    )
    expect(readHead(html).canonical).toBeUndefined()
  })
})

describe('readExport', () => {
  it('reads every HTML file, nested ones too, with its route', async () => {
    await writeExport()
    const pages = await readExport(outDir)
    expect(pages.map((p) => p.file)).toEqual([
      '+not-found.html',
      '404.html',
      '_sitemap.html',
      'about.html',
      'blog/index.html',
      'draft.html',
      'dup.html',
      'index.html',
      'items/42.html',
      'items/[id].html',
      'mirror.html',
      'search.html',
    ])
    const routes = Object.fromEntries(pages.map((p) => [p.file, p.route]))
    expect(routes['index.html']).toBe('/')
    expect(routes['about.html']).toBe('/about')
    expect(routes['blog/index.html']).toBe('/blog')
    expect(routes['items/42.html']).toBe('/items/42')
  })

  it('throws when the folder does not exist', async () => {
    await expect(readExport(join(outDir, 'missing'))).rejects.toThrow(/not a folder/)
  })
})

describe('writeSeoFiles', () => {
  it('writes notFoundTitle and noindex into each not-found page with no title', async () => {
    const titled = page('<title data-rh="true">Gone</title>')
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      'draft.html': page(''),
      '+not-found.html': page('<title data-rh="true"></title>'),
      'blog/+not-found.html': page('<meta name="robots" content="noindex"/>'),
      'shop/+not-found.html': titled,
    })
    const result = await writeSeoFiles({ outDir, notFoundTitle: ' $& <Lost> & found ' })
    expect(result.notFound).toEqual(['+not-found.html', 'blog/+not-found.html'])

    const root = await readFile(join(outDir, '+not-found.html'), 'utf8')
    expect(root).toBe(
      page('<title>$&amp; &lt;Lost&gt; &amp; found</title><meta name="robots" content="noindex">'),
    )
    const nested = await readFile(join(outDir, 'blog/+not-found.html'), 'utf8')
    expect(nested.match(/<title>/g)).toHaveLength(1)
    expect(nested.match(/noindex/g)).toHaveLength(1)
    expect(await readFile(join(outDir, 'shop/+not-found.html'), 'utf8')).toBe(titled)
    expect(await readFile(join(outDir, 'draft.html'), 'utf8')).toBe(page(''))

    expect((await writeSeoFiles({ outDir, notFoundTitle: 'Again' })).notFound).toEqual([])
  })

  it('leaves the not-found page alone with no notFoundTitle and in a server export', async () => {
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      '+not-found.html': page(''),
    })
    expect((await writeSeoFiles({ outDir })).notFound).toEqual([])
    expect(await readFile(join(outDir, '+not-found.html'), 'utf8')).toBe(page(''))
    await expect(writeSeoFiles({ outDir, notFoundTitle: ' ' })).rejects.toThrow(/must not be empty/)

    await writePages({
      'server/_expo/routes.json': '{"htmlRoutes":[]}',
      'client/_expo/static/js/web/entry.js': 'console.log(1)',
      'rendered/index.html': page(canonical(`${SITE}/`)),
      'rendered/+not-found.html': page(''),
    })
    expect((await writeSeoFiles({ outDir, notFoundTitle: 'Lost' })).notFound).toEqual([])
    expect(await readFile(join(outDir, 'rendered/+not-found.html'), 'utf8')).toBe(page(''))
  })

  it('writes the lastmod of each listed page that has a date', async () => {
    await writeExport()
    const asked: string[] = []
    const result = await writeSeoFiles({
      outDir,
      lastmod: async ({ file, route }) => {
        asked.push(file)
        if (route === '/about') return '2026-12-01'
        if (route === '/items/42') return '2026-12-02T09:30:00+05:30'
        return undefined
      },
    })
    expect(asked).toEqual(['about.html', 'blog/index.html', 'index.html', 'items/42.html'])
    const xml = await readFile(result.sitemap, 'utf8')
    expect(xml).toContain(`<loc>${SITE}/about</loc>\n    <lastmod>2026-12-01</lastmod>`)
    expect(xml).toContain('<lastmod>2026-12-02T09:30:00+05:30</lastmod>')
    expect(xml.match(/<lastmod>/g)).toHaveLength(2)
  })

  it.each(['', '25/12/2026', '2026-13-01', '2026-12-25T09:30:00', 'Fri Dec 25 2026'])(
    'throws on the lastmod "%s" and writes no sitemap',
    async (date) => {
      await writeExport()
      await expect(writeSeoFiles({ outDir, lastmod: () => date })).rejects.toThrow(
        /`lastmod` returned .* for "about.html"/,
      )
      await expect(readFile(join(outDir, 'sitemap.xml'))).rejects.toThrow()
    },
  )

  it('lists each canonical link once and skips every other page with a reason', async () => {
    await writeExport()
    const result = await writeSeoFiles({ outDir })

    expect(result.siteUrl).toBe(SITE)
    expect(result.urls).toEqual([
      `${SITE}/`,
      `${SITE}/about`,
      `${SITE}/blog`,
      `${SITE}/items/42?tab=a&b`,
    ])
    expect(result.skipped).toEqual([
      { file: '+not-found.html', reason: 'special-route' },
      { file: '404.html', reason: 'special-route' },
      { file: '_sitemap.html', reason: 'special-route' },
      { file: 'draft.html', reason: 'no-canonical' },
      { file: 'dup.html', reason: 'duplicate' },
      { file: 'items/[id].html', reason: 'route-template' },
      { file: 'mirror.html', reason: 'outside-site' },
      { file: 'search.html', reason: 'noindex' },
    ])

    const xml = await readFile(result.sitemap, 'utf8')
    expect((xml.match(/<url>/g) ?? []).length).toBe(4)
    expect(xml).toContain(`<loc>${SITE}/items/42?tab=a&amp;b</loc>`)
  })

  it('writes robots.txt with the sitemap of the site', async () => {
    await writeExport()
    const result = await writeSeoFiles({ outDir })
    expect(result.robots).toBe(join(outDir, 'robots.txt'))
    const text = await readFile(join(outDir, 'robots.txt'), 'utf8')
    expect(text).toContain(`Sitemap: ${SITE}/sitemap.xml`)
    expect(text).toContain('Disallow:\n')
  })

  it('takes a site URL and robots options', async () => {
    await writeExport()
    const result = await writeSeoFiles({
      outDir,
      siteUrl: `${SITE}/`,
      robots: { sitemapUrl: ['https://example.com/sitemap.xml'] },
    })
    expect(result.siteUrl).toBe(SITE)
    const text = await readFile(join(outDir, 'robots.txt'), 'utf8')
    expect(text).toContain('Sitemap: https://example.com/sitemap.xml')
    expect(text).not.toContain(`${SITE}/sitemap.xml`)
  })

  it('writes the hreflang links of a page as xhtml:link entries', async () => {
    const alternates = (self: string) =>
      canonical(`${SITE}${self}`) +
      [
        ['en', '/a'],
        ['de', '/de/a'],
        ['x-default', '/a'],
      ]
        .map(
          ([lang, path]) =>
            `<link data-rh="true" rel="alternate" hrefLang="${lang}" href="${SITE}${path}"/>`,
        )
        .join('')
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      'a.html': page(alternates('/a')),
      'de/a.html': page(alternates('/de/a')),
    })
    await writeSeoFiles({ outDir, robots: false })
    const xml = await readFile(join(outDir, 'sitemap.xml'), 'utf8')
    expect(xml).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    )
    const links = `    <xhtml:link rel="alternate" hreflang="en" href="${SITE}/a"/>
    <xhtml:link rel="alternate" hreflang="de" href="${SITE}/de/a"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/a"/>`
    expect(xml).toContain(`<loc>${SITE}/a</loc>\n${links}\n  </url>`)
    expect(xml).toContain(`<loc>${SITE}/de/a</loc>\n${links}\n  </url>`)
    expect(xml).toContain(`<loc>${SITE}/</loc>\n  </url>`)
  })

  it('reads the pages of a server export from server/ and writes the files to client/', async () => {
    await writePages({
      'server/_expo/routes.json': '{"htmlRoutes":[]}',
      'server/index.html': page(canonical(`${SITE}/`)),
      'server/about.html': page(canonical(`${SITE}/about`)),
      'server/+not-found.html': page(''),
      'client/_expo/static/js/web/entry.js': 'console.log(1)',
    })
    expect((await readExport(outDir)).map((p) => [p.file, p.route])).toEqual([
      ['+not-found.html', '/+not-found'],
      ['about.html', '/about'],
      ['index.html', '/'],
    ])
    const result = await writeSeoFiles({ outDir })
    expect(result.siteUrl).toBe(SITE)
    expect(result.urls).toEqual([`${SITE}/`, `${SITE}/about`])
    expect(result.sitemap).toBe(join(outDir, 'client', 'sitemap.xml'))
    expect(result.robots).toBe(join(outDir, 'client', 'robots.txt'))
    await expect(readFile(join(outDir, 'sitemap.xml'))).rejects.toThrow()
    await expect(readFile(join(outDir, 'server', 'sitemap.xml'))).rejects.toThrow()
  })

  it('reads a folder with server/ and no routes file as a static export', async () => {
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      'server/index.html': page(canonical(`${SITE}/server`)),
      'client/index.html': page(canonical(`${SITE}/client`)),
    })
    const result = await writeSeoFiles({ outDir, robots: false })
    expect(result.sitemap).toBe(join(outDir, 'sitemap.xml'))
    expect(result.urls).toEqual([`${SITE}/`, `${SITE}/client`, `${SITE}/server`])
  })

  it('writes no robots.txt with robots: false', async () => {
    await writeExport()
    const result = await writeSeoFiles({ outDir, robots: false })
    expect(result.robots).toBeUndefined()
    await expect(readFile(join(outDir, 'robots.txt'))).rejects.toThrow()
  })

  it('skips a page whose canonical link is under another base path', async () => {
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      'old.html': page(canonical(`${SITE}-old/page`)),
    })
    const result = await writeSeoFiles({ outDir })
    expect(result.skipped).toEqual([{ file: 'old.html', reason: 'outside-site' }])
  })

  it('throws with no HTML file', async () => {
    await expect(writeSeoFiles({ outDir })).rejects.toThrow(/no \.html file/)
  })

  it('throws with no site URL and no canonical link on the home page', async () => {
    await writePages({ 'index.html': page('') })
    await expect(writeSeoFiles({ outDir })).rejects.toThrow(/no site URL/)
  })

  it('throws on a relative site URL', async () => {
    await writePages({ 'index.html': page(canonical(`${SITE}/`)) })
    await expect(writeSeoFiles({ outDir, siteUrl: '/app' })).rejects.toThrow(/must be absolute/)
  })

  it('throws when no page can go in the sitemap', async () => {
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      'about.html': page(canonical(`${SITE}/about`)),
    })
    await expect(writeSeoFiles({ outDir, siteUrl: 'https://elsewhere.example' })).rejects.toThrow(
      /no page .* can go in the sitemap/,
    )
  })
})

function capture() {
  const lines: string[] = []
  const errors: string[] = []
  return {
    lines,
    errors,
    output: {
      log: (line: string) => lines.push(line),
      error: (line: string) => errors.push(line),
    },
  }
}

describe('rootnative-seo', () => {
  it('fails on a flag of another command, and names the commands that take it', async () => {
    const cases: [string[], string][] = [
      [[outDir, '--settle', '100'], '--settle applies to browse only'],
      [['audit', outDir, '--no-lang'], '--no-lang applies to rootnative-seo <outDir> only'],
      [['browse', outDir, '--ignore', 'h1'], '--ignore applies to audit only'],
      [
        ['render', outDir, '--site-url', 'https://x.y'],
        '--site-url applies to rootnative-seo <outDir> and audit only',
      ],
    ]
    await Promise.all(
      cases.map(async ([argv, message]) => {
        const run = capture()
        expect(await main(argv, run.output)).toBe(1)
        expect(run.errors.join('\n')).toContain(message)
      }),
    )
  })

  it('writes both files, says why each page stays out, and notes a subpath site', async () => {
    await writeExport()
    const { lines, output } = capture()
    expect(await main([outDir], output)).toBe(0)
    const text = lines.join('\n')
    expect(text).toContain(`4 pages under ${SITE}`)
    expect(text).toContain('robots.txt')
    expect(text).toContain('origin root only')
    expect(text).toContain('search.html: noindex')
    expect(text).toContain('items/[id].html: a dynamic route template')
  })

  it('passes --site-url, --sitemap, and --no-robots through', async () => {
    await writeExport()
    expect(
      await main(
        [
          outDir,
          '--site-url',
          SITE,
          '--sitemap',
          'https://example.com/a.xml',
          '--sitemap',
          'https://example.com/b.xml',
        ],
        capture().output,
      ),
    ).toBe(0)
    const text = await readFile(join(outDir, 'robots.txt'), 'utf8')
    expect(text).toContain('Sitemap: https://example.com/a.xml')
    expect(text).toContain('Sitemap: https://example.com/b.xml')

    await rm(join(outDir, 'robots.txt'))
    expect(await main([outDir, '--no-robots'], capture().output)).toBe(0)
    await expect(readFile(join(outDir, 'robots.txt'))).rejects.toThrow()
  })

  it('writes the head of the not-found page with --not-found-title', async () => {
    await writeExport()
    const run = capture()
    expect(await main([outDir, '--not-found-title', 'Page not found'], run.output)).toBe(0)
    expect(run.lines).toContain('[rootnative-seo] +not-found.html gets a title and noindex')
    expect(await readFile(join(outDir, '+not-found.html'), 'utf8')).toContain(
      '<title>Page not found</title>',
    )
  })

  it('prints the usage and fails with no folder', async () => {
    const none = capture()
    expect(await main([], none.output)).toBe(1)
    expect(none.errors.join('\n')).toContain('Usage: rootnative-seo')
  })

  it.each([
    ['an unknown option', ['dist', '--siteurl', SITE], '--siteurl'],
    ['an option of another command', ['audit', 'dist', '--sitemap', SITE], '--sitemap applies to'],
    ['an unknown rule', ['audit', 'dist', '--ignore', 'h2'], 'Unknown rule "h2"'],
    ['a value that is not a number', ['browse', 'dist', '--settle', 'x'], '--settle takes'],
  ])('ends the error for %s with a pointer to --help, not the usage', async (_, argv, message) => {
    const run = capture()
    expect(await main(argv, run.output)).toBe(1)
    const text = run.errors.join('\n')
    expect(text).toContain(message)
    expect(text).not.toContain('Usage: rootnative-seo')
    expect(text.split('\n').at(-1)).toBe('Run rootnative-seo --help for the options.')
  })

  it('prints the usage with --help', async () => {
    const help = capture()
    expect(await main(['--help'], help.output)).toBe(0)
    expect(help.lines.join('\n')).toContain('--no-robots')
  })

  it('reports an error and fails when the export is missing', async () => {
    const run = capture()
    expect(await main([join(outDir, 'missing')], run.output)).toBe(1)
    expect(run.errors.join('\n')).toContain('not a folder')
  })
})

const link = (lang: string, href: string) =>
  `<link data-rh="true" rel="alternate" hrefLang="${lang}" href="${href}"/>`
const locale = (value: string) => `<meta data-rh="true" property="og:locale" content="${value}"/>`

describe('the page language', () => {
  const versions = link('en', `${SITE}/about`) + link('de', `${SITE}/de/about`)

  it('reads og:locale from the head, the first one only', () => {
    expect(readHead(page(locale('de_DE') + locale('en_US'))).locale).toBe('de_DE')
    expect(readHead(page(''))).not.toHaveProperty('locale')
  })

  it('sets lang on <html> for a page in another language than the shell', async () => {
    await writePages({
      'index.html': page(canonical(`${SITE}/`) + locale('en_US')),
      'about.html': page(canonical(`${SITE}/about`) + versions),
      'de/about.html': page(canonical(`${SITE}/de/about`) + versions + locale('de_DE')),
      'fr.html': page(canonical(`${SITE}/fr`) + locale('fr_FR')).replace(
        '<html lang="en">',
        '<html dir="ltr">',
      ),
      'search.html': page('<meta name="robots" content="noindex"/>'),
    })
    const result = await writeSeoFiles({ outDir, robots: false })
    expect(result.langs).toEqual([
      { file: 'de/about.html', lang: 'de' },
      { file: 'fr.html', lang: 'fr-FR' },
    ])
    const de = await readFile(join(outDir, 'de', 'about.html'), 'utf8')
    expect(de).toContain('<html lang="de">')
    expect(de).not.toContain('lang="en"')
    expect(await readFile(join(outDir, 'fr.html'), 'utf8')).toContain(
      '<html dir="ltr" lang="fr-FR">',
    )
    for (const file of ['index.html', 'about.html', 'search.html']) {
      expect(await readFile(join(outDir, file), 'utf8')).toContain('<html lang="en">')
    }
    expect((await writeSeoFiles({ outDir, robots: false })).langs).toEqual([])
  })

  it('leaves every page alone with lang: false, and in a server export', async () => {
    const de = page(canonical(`${SITE}/de/about`) + versions)
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      'de/about.html': de,
    })
    const result = await writeSeoFiles({ outDir, robots: false, lang: false })
    expect(result.langs).toEqual([])
    expect(await readFile(join(outDir, 'de', 'about.html'), 'utf8')).toBe(de)

    await rm(join(outDir, 'de'), { recursive: true })
    await rm(join(outDir, 'index.html'))
    await writePages({
      'server/_expo/routes.json': '{"htmlRoutes":[]}',
      'server/index.html': page(canonical(`${SITE}/`)),
      'server/de/about.html': de,
      'client/_expo/static/js/web/entry.js': 'console.log(1)',
    })
    expect((await writeSeoFiles({ outDir, robots: false })).langs).toEqual([])
    expect(await readFile(join(outDir, 'server', 'de', 'about.html'), 'utf8')).toBe(de)
  })

  it('prints each page that got its lang, and --no-lang skips the step', async () => {
    const de = page(canonical(`${SITE}/de/about`) + versions)
    await writePages({
      'index.html': page(canonical(`${SITE}/`)),
      'de/about.html': de,
    })
    const lines: string[] = []
    const output = { log: (line: string) => lines.push(line), error: () => {} }
    expect(await main([outDir, '--no-lang'], output)).toBe(0)
    expect(await readFile(join(outDir, 'de', 'about.html'), 'utf8')).toBe(de)
    expect(lines.join('\n')).not.toContain('own lang')

    expect(await main([outDir], output)).toBe(0)
    expect(lines.join('\n')).toContain('1 page gets its own lang on <html>:\n  de/about.html: de')
    expect(await readFile(join(outDir, 'de', 'about.html'), 'utf8')).toContain('<html lang="de">')
  })
})
