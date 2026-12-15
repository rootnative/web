// The react-native-web benchmark: the render tests of react-native-web's own benchmark app, on
// react-native-web and on the runtime of this working tree, in headless Chromium. The page is
// ./bench-rnw. Both sides build in production mode. In each run, the two sides take turns in a
// new order. Each page runs each test one time to warm up, then again after a forced garbage
// collection, and the second result counts. The table goes to the job summary on CI.
//
// With `--limit <percent>`, the script fails when the median of a test on this runtime is slower
// than react-native-web by more than that, and this runtime is slower in most runs: the sign test
// gives p < 0.05 (bench-rnw.yml). Noise moves a median by 10 % on a test of 3 ms, but a real
// slowdown shows in nearly each run. The sides take turns so that both get the same load.
//
// Options: --runs 15, --limit <percent>, --tests deep,wide,dynamic,stable,mixed.

import { appendFileSync, existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { loadavg } from 'node:os'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import react from '@vitejs/plugin-react'
import { chromium } from 'playwright'
import { build } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const appDir = join(here, 'bench-rnw')
const runtime = join(here, '..', 'packages', 'web', 'src', 'index.ts')

const { values: options } = parseArgs({
  options: {
    runs: { type: 'string', default: '15' },
    limit: { type: 'string' },
    tests: { type: 'string', default: 'deep,wide,dynamic,stable,mixed' },
  },
})
const runs = Number(options.runs)
const limit = options.limit === undefined ? undefined : Number(options.limit)
const tests = options.tests.split(',')

const names = {
  deep: 'Mount deep tree',
  wide: 'Mount wide tree',
  dynamic: 'Update dynamic styles',
  stable: 'Update stable plain styles',
  mixed: 'Mount mixed tree',
}

const exact = (name, replacement) => ({ find: new RegExp(`^${name}$`), replacement })
const sides = {
  'react-native-web': [exact('react-native', 'react-native-web')],
  'this runtime': [exact('react-native', runtime), exact('react-native-web', runtime)],
}

const median = (values) => {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = sorted.length >> 1
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const choose = (n, k) => {
  let result = 1
  for (let i = 1; i <= k; i += 1) result = (result * (n - k + i)) / i
  return result
}

// The two-sided exact sign test on the pairs that differ.
const signTest = (a, b) => {
  let lower = 0
  let higher = 0
  for (let i = 0; i < a.length; i += 1) {
    if (b[i] < a[i]) lower += 1
    else if (b[i] > a[i]) higher += 1
  }
  const n = lower + higher
  const k = Math.max(lower, higher)
  let tail = 0
  for (let i = k; i <= n; i += 1) tail += choose(n, i)
  return { lower, higher, p: n === 0 ? 1 : Math.min(1, (2 * tail) / 2 ** n) }
}

const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css' }
const serve = (dir) =>
  new Promise((resolve) => {
    const server = createServer((request, response) => {
      const path = normalize(new URL(request.url, 'http://x').pathname)
      const file = join(dir, path === '/' ? 'index.html' : path)
      if (!file.startsWith(dir) || !existsSync(file) || !statSync(file).isFile()) {
        response.writeHead(404)
        response.end()
        return
      }
      response.writeHead(200, {
        'content-type': types[extname(file)] ?? 'application/octet-stream',
      })
      response.end(readFileSync(file))
    })
    server.listen(0, '127.0.0.1', () =>
      resolve({ url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() }),
    )
  })

const servers = {}
for (const [side, alias] of Object.entries(sides)) {
  const outDir = join(appDir, 'dist', side.replaceAll(' ', '-'))
  await build({
    root: appDir,
    base: './',
    configFile: false,
    logLevel: 'warn',
    mode: 'production',
    plugins: [react()],
    resolve: { alias },
    build: { outDir, emptyOutDir: true },
  })
  servers[side] = await serve(outDir)
}

const sideNames = Object.keys(sides)
const results = Object.fromEntries(
  sideNames.map((side) => [side, Object.fromEntries(tests.map((test) => [test, []]))]),
)
const errors = []
const loads = []
const browser = await chromium.launch()
for (let run = 0; run < runs; run += 1) {
  const order = run % 2 === 0 ? sideNames : sideNames.toReversed()
  for (const side of order) {
    const context = await browser.newContext()
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(`${side}, run ${run + 1}: ${error.message}`))
    const cdp = await context.newCDPSession(page)
    await page.goto(servers[side].url)
    await page.waitForFunction(() => typeof window.runBench === 'function')
    for (const test of tests) {
      await page.evaluate((name) => window.runBench(name), test)
      await cdp.send('HeapProfiler.collectGarbage')
      results[side][test].push(await page.evaluate((name) => window.runBench(name), test))
    }
    await context.close()
  }
  loads.push(Math.round(loadavg()[0] * 100) / 100)
  console.log(`run ${run + 1} of ${runs}, load ${loads.at(-1)}`)
}
await browser.close()
for (const server of Object.values(servers)) server.close()

const [baseline, ours] = sideNames
const fixed = (value) => value.toFixed(2)
const lines = [
  `## react-native-web benchmark`,
  '',
  `Medians of ${runs} runs in headless Chromium, in ms: the mean of one run of each upstream test.`,
  '',
  '| Test | react-native-web | This runtime | Change | Lower / higher (p) | Script, ours | Layout, ours |',
  '| --- | --- | --- | --- | --- | --- | --- |',
]
const over = []
for (const test of tests) {
  const a = results[baseline][test].map((r) => r.mean)
  const b = results[ours][test].map((r) => r.mean)
  const change = (median(b) / median(a) - 1) * 100
  const { lower, higher, p } = signTest(a, b)
  if (limit !== undefined && change > limit && higher > lower && p < 0.05) {
    over.push(`${names[test]} (+${change.toFixed(1)} %, slower in ${higher} of ${runs} runs)`)
  }
  lines.push(
    `| ${names[test]} | ${fixed(median(a))} | ${fixed(median(b))} | ${change >= 0 ? '+' : ''}${change.toFixed(1)} % | ${lower} / ${higher} (${p.toFixed(3)}) | ${fixed(median(results[ours][test].map((r) => r.meanScripting)))} | ${fixed(median(results[ours][test].map((r) => r.meanLayout)))} |`,
  )
}
lines.push('', `Load after each run: ${loads.join(', ')}.`)
if (errors.length > 0) lines.push('', `Page errors: ${errors.join('; ')}`)
if (limit !== undefined) {
  lines.push(
    '',
    over.length === 0
      ? `No test is slower than react-native-web by more than ${limit} % in most runs.`
      : `Slower than react-native-web by more than ${limit} % in most runs: ${over.join(', ')}.`,
  )
}

const table = `${lines.join('\n')}\n`
console.log(table)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, table)
if (errors.length > 0 || over.length > 0) process.exitCode = 1
