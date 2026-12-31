// The react-native-web benchmark: the render tests of react-native-web's own benchmark app, on
// react-native-web and on the runtime of this working tree, in headless Chromium. The page is
// ./bench-rnw. All sides build in production mode. In each run, the sides take turns in a new
// order. Each page runs each test one time to warm up, then again after a forced garbage
// collection, and the second result counts. The table goes to the job summary on CI.
//
// With `--base <git ref>`, the runtime of packages/web/src at that ref is a third side, on the same
// machine. With `--base-limit <percent>`, the script fails when a test on this runtime is slower
// than on the base by more than that in most runs. With `--limit <percent>`, it fails the same way
// against react-native-web. "In most runs" is the sign test on ours against theirs × (1 + limit):
// p < 0.05, and more runs over the limit than under it. A median over the limit isn't enough: the
// gap to react-native-web on one test moved from +7 % to +20 % with the CI machine alone, while
// the gap to the base on the same machine stays near 0 (bench-rnw.yml).
//
// Options: --runs 15, --limit <percent>, --base <git ref>, --base-limit <percent>,
// --tests deep,wide,dynamic,stable,mixed.

import { execFileSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs'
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
const webDir = join(here, '..', 'packages', 'web')
const runtime = join(webDir, 'src', 'index.ts')
// The base runtime goes in packages/web, so its imports resolve from the same node_modules.
const baseDir = join(webDir, '.bench-base')

const { values: options } = parseArgs({
  options: {
    runs: { type: 'string', default: '15' },
    limit: { type: 'string' },
    base: { type: 'string' },
    'base-limit': { type: 'string' },
    tests: { type: 'string', default: 'deep,wide,dynamic,stable,mixed' },
  },
})
const runs = Number(options.runs)
const percent = (value) => (value === undefined ? undefined : Number(value))
const limit = percent(options.limit)
const baseLimit = percent(options['base-limit'])
const tests = options.tests.split(',')
if (baseLimit !== undefined && options.base === undefined) {
  throw new Error('--base-limit needs --base <git ref>.')
}
// From a subfolder, git archive writes only that subfolder, so git runs from the repository root.
const git = (...args) => execFileSync('git', args, { cwd: join(here, '..'), maxBuffer: 1 << 26 })
const baseCommit =
  options.base === undefined
    ? undefined
    : git('rev-parse', '--short', options.base).toString().trim()

const names = {
  deep: 'Mount deep tree',
  wide: 'Mount wide tree',
  dynamic: 'Update dynamic styles',
  stable: 'Update stable plain styles',
  mixed: 'Mount mixed tree',
}

const exact = (name, replacement) => ({ find: new RegExp(`^${name}$`), replacement })
const runtimeAlias = (entry) => [exact('react-native', entry), exact('react-native-web', entry)]
const sides = {
  'react-native-web': [exact('react-native', 'react-native-web')],
  ...(baseCommit === undefined ? {} : { base: runtimeAlias(join(baseDir, 'src', 'index.ts')) }),
  'this runtime': runtimeAlias(runtime),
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

// Ours against theirs, with the runs where ours is slower than theirs by more than the limit.
const compare = (theirs, ours, limitPercent) => {
  const change = (median(ours) / median(theirs) - 1) * 100
  if (limitPercent === undefined) return { change }
  const { lower, higher, p } = signTest(
    theirs.map((value) => value * (1 + limitPercent / 100)),
    ours,
  )
  return { change, over: higher, failed: higher > lower && p < 0.05 }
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
try {
  if (baseCommit !== undefined) {
    rmSync(baseDir, { recursive: true, force: true })
    mkdirSync(baseDir, { recursive: true })
    const archive = git(
      'archive',
      '--format=tar',
      '--prefix=src/',
      `${baseCommit}:packages/web/src`,
    )
    execFileSync('tar', ['-x', '-C', baseDir], { input: archive })
    if (!existsSync(join(baseDir, 'src', 'index.ts'))) {
      throw new Error(`packages/web/src has no index.ts at ${baseCommit}.`)
    }
  }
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
} finally {
  rmSync(baseDir, { recursive: true, force: true })
}

const sideNames = Object.keys(sides)
const results = Object.fromEntries(
  sideNames.map((side) => [side, Object.fromEntries(tests.map((test) => [test, []]))]),
)
const errors = []
const loads = []
// The upstream app waits for an animation frame between two cycles, so at 60 frames a second most of
// a run is idle time. The samples hold script and layout time only, so no result needs that wait.
const browser = await chromium.launch({
  args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'],
})
for (let run = 0; run < runs; run += 1) {
  const order = sideNames.map((_, i) => sideNames[(i + run) % sideNames.length])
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

const ours = 'this runtime'
const fixed = (value) => value.toFixed(2)
const signed = (value) => `${value >= 0 ? '+' : ''}${value.toFixed(1)} %`
const means = (side, test, key = 'mean') => results[side][test].map((result) => result[key])
const gates = [
  { side: 'react-native-web', column: 'Against react-native-web', name: 'react-native-web', limit },
  ...(baseCommit === undefined
    ? []
    : [
        {
          side: 'base',
          column: 'Against the base',
          name: `the base (${baseCommit})`,
          limit: baseLimit,
        },
      ]),
].map((gate) => ({ ...gate, failures: [] }))
const columns = [
  'Test',
  'react-native-web',
  ...(baseCommit === undefined ? [] : [`Base (${baseCommit})`]),
  'This runtime',
  ...gates.map((gate) => gate.column),
  'Script, ours',
  'Layout, ours',
]
const lines = [
  `## react-native-web benchmark`,
  '',
  `Medians of ${runs} runs in headless Chromium, in ms: the mean of one run of each upstream test.`,
  ...(baseCommit === undefined
    ? []
    : [`The base is the runtime of packages/web/src at ${baseCommit}, on the same machine.`]),
  '',
  `| ${columns.join(' | ')} |`,
  `| ${columns.map(() => '---').join(' | ')} |`,
]
for (const test of tests) {
  const cells = [names[test], ...sideNames.map((side) => fixed(median(means(side, test))))]
  for (const gate of gates) {
    const { change, over, failed } = compare(means(gate.side, test), means(ours, test), gate.limit)
    cells.push(
      over === undefined
        ? signed(change)
        : `${signed(change)} (${over} of ${runs} over ${gate.limit} %)`,
    )
    if (failed) {
      gate.failures.push(
        `${names[test]} (${signed(change)}, over the limit in ${over} of ${runs} runs)`,
      )
    }
  }
  cells.push(
    fixed(median(means(ours, test, 'meanScripting'))),
    fixed(median(means(ours, test, 'meanLayout'))),
  )
  lines.push(`| ${cells.join(' | ')} |`)
}
lines.push('', `Load after each run: ${loads.join(', ')}.`)
if (errors.length > 0) lines.push('', `Page errors: ${errors.join('; ')}`)
for (const gate of gates) {
  if (gate.limit === undefined) continue
  lines.push(
    '',
    gate.failures.length === 0
      ? `No test is slower than ${gate.name} by more than ${gate.limit} % in most runs.`
      : `Slower than ${gate.name} by more than ${gate.limit} % in most runs: ${gate.failures.join(', ')}.`,
  )
}

const table = `${lines.join('\n')}\n`
console.log(table)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, table)
if (errors.length > 0 || gates.some((gate) => gate.failures.length > 0)) process.exitCode = 1
