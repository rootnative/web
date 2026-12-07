// Checks `@rootnative/seo` on real exports of packages/seo-demo, an Expo Router app on
// `@rootnative/web`. Run it after `pnpm build`. It runs the steps of the package's README, for
// both outputs of Expo.
//
// The static export (`dist/static`):
// - the head of the not-found page goes into its file: a static export doesn't call
//   `generateMetadata` for `+not-found`,
// - `rootnative-seo <outDir>` writes the sitemap and `robots.txt`, and the `lang` of each page,
// - `rootnative-seo audit` passes each page: the title, the canonical link or `noindex`, one `h1`
//   and one `main`, the `lang`, the `alt` of each image, the `hreflang` links, and the sitemap,
// - `rootnative-seo browse` loads each page in headless Chrome with no exception, no
//   `console.error`, and no failed request. The browser is the Chromium of Playwright, which CI
//   installs, so a run doesn't pick up a browser of the machine. `CHROME_PATH` sets another.
//
// The server export (`dist/server`, with `WEB_OUTPUT=server`):
// - `rootnative-seo render` starts `expo serve` and writes each page to `dist/server/rendered`. A
//   server export doesn't run `generateStaticParams`, so the ids of the dynamic route come from
//   the static export, which did,
// - `rootnative-seo <outDir>` and `audit` read those pages. The server renders the same HTML as the
//   static export, so the browser pass runs once, on the static pages.
//
// It runs the CLI from the `bin` of the package, not from `node_modules/.bin`: pnpm links the bin
// at install time, before the build writes the file, so the link can be missing.

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { chromium } from 'playwright'

const repoDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const appDir = join(repoDir, 'packages', 'seo-demo')
const staticDir = join(appDir, 'dist', 'static')

const fromApp = createRequire(join(appDir, 'package.json'))
const seoDir = dirname(fromApp.resolve('@rootnative/seo/package.json'))
const seoManifest = JSON.parse(readFileSync(join(seoDir, 'package.json'), 'utf8'))
const seoBin = join(seoDir, seoManifest.bin['rootnative-seo'])
const { defineSite, headTagsHtml, toHeadTags } = await import(
  pathToFileURL(fromApp.resolve('@rootnative/seo')).href
)
const seo = JSON.parse(readFileSync(join(appDir, 'src', 'seo.json'), 'utf8'))

const env = { ...process.env, CHROME_PATH: process.env.CHROME_PATH ?? chromium.executablePath() }
const cli = (...args) =>
  execFileSync(process.execPath, [seoBin, ...args], { cwd: appDir, env, stdio: 'inherit' })
const exportApp = (script) =>
  execFileSync('pnpm', ['--filter', '@rootnative/seo-demo', script], {
    cwd: repoDir,
    stdio: 'inherit',
  })

exportApp('export')
const notFoundFile = join(staticDir, '+not-found.html')
const notFoundHtml = readFileSync(notFoundFile, 'utf8')
const notFoundHead = headTagsHtml(toHeadTags(defineSite(seo.site), seo.notFound))
writeFileSync(notFoundFile, notFoundHtml.replace('</head>', `${notFoundHead}</head>`))
cli('dist/static')
cli('audit', 'dist/static')
cli('browse', 'dist/static')

exportApp('export:server')
const movieIds = readdirSync(join(staticDir, 'movies'))
  .filter((file) => file.endsWith('.html') && !file.startsWith('['))
  .map((file) => ({ id: file.slice(0, -'.html'.length) }))
const paramsFile = join(appDir, 'dist', 'render-params.json')
writeFileSync(paramsFile, JSON.stringify({ '/movies/[id]': movieIds }))
cli('render', 'dist/server', '--params', paramsFile)
cli('dist/server')
cli('audit', 'dist/server')

console.log('Both exports of packages/seo-demo pass the audit, and the static pages load clean.')
