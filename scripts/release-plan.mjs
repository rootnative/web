// Decides if @rootnative/seo releases in a run. @rootnative/web, web-expo, and web-metro always
// release together: the last two depend on the exact version of @rootnative/web. seo doesn't, so it
// releases only when the run needs it:
// - the release is breaking: the middle or first digit is new, after the last `web@` tag,
// - a file that seo publishes changed since its own last release, the tag of its version,
// - or packages/seo/CHANGELOG.md has a section for the version.
// A test, the test config, the CHANGELOG, and the `devDependencies` don't count as a change. A seo
// that releases needs its CHANGELOG section. A seo that doesn't keeps its version, and its next
// release takes the version of that run.
//
//   node scripts/release-plan.mjs --version 0.1.2
//
// The release workflow runs it before the bump. It writes `releases=true` or `releases=false` to
// $GITHUB_OUTPUT, and fails when seo releases with no CHANGELOG section. check-release.mjs runs the
// same plan after the bump.

import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const read = (path) => readFileSync(join(root, path), 'utf8')
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()

// Compares two versions in the order of semver: the numbers, then the prerelease parts.
export const compareVersions = (a, b) => {
  const [aCore, aPre] = a.split(/-(.*)/s)
  const [bCore, bPre] = b.split(/-(.*)/s)
  const aNumbers = aCore.split('.').map(Number)
  const bNumbers = bCore.split('.').map(Number)
  for (let i = 0; i < 3; i += 1) {
    if (aNumbers[i] !== bNumbers[i]) return aNumbers[i] - bNumbers[i]
  }
  if (aPre === undefined || bPre === undefined) return (aPre === undefined) - (bPre === undefined)
  const aParts = aPre.split('.')
  const bParts = bPre.split('.')
  for (let i = 0; i < Math.max(aParts.length, bParts.length); i += 1) {
    if (aParts[i] === undefined || bParts[i] === undefined) return aParts[i] === undefined ? -1 : 1
    const aNumber = /^\d+$/.test(aParts[i])
    const bNumber = /^\d+$/.test(bParts[i])
    if (aNumber && bNumber && Number(aParts[i]) !== Number(bParts[i])) {
      return Number(aParts[i]) - Number(bParts[i])
    }
    if (aNumber !== bNumber) return aNumber ? -1 : 1
    if (aParts[i] !== bParts[i]) return aParts[i] < bParts[i] ? -1 : 1
  }
  return 0
}

export const hasSection = (changelog, version) =>
  new RegExp(
    `^## \\[${version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\] - \\d{4}-\\d{2}-\\d{2}$`,
    'm',
  ).test(changelog)

// Paths in packages/seo that never reach the tarball, or that hold only the notes.
const notAChange = [
  /(^|\/)__tests__\//,
  /\.test\.[cm]?[jt]sx?$/,
  /^(jest|vitest)\.(config|setup)\.[cm]?[jt]s$/,
  /^CHANGELOG\.md$/,
]

// The package.json without the part that an app never installs.
const publishedFields = (packageJson) =>
  JSON.stringify({ ...JSON.parse(packageJson), devDependencies: undefined })

// The newest release before `version`, from the `web@` tags. `null` before the first release.
export const previousRelease = (version) =>
  git('tag', '--list', 'web@*')
    .split('\n')
    .filter(Boolean)
    .map((tag) => tag.slice('web@'.length))
    .filter((tagged) => compareVersions(tagged, version) < 0)
    .reduce(
      (newest, tagged) =>
        newest === null || compareVersions(tagged, newest) > 0 ? tagged : newest,
      null,
    )

const lineOf = (version) => version.split('-')[0].split('.').slice(0, 2).join('.')

// `releases`: seo is in the run. `reason`: why, in one sentence. `noteMissing`: it releases with no
// CHANGELOG section. `problem`: the plan can't be made.
export const planSeo = (requested) => {
  const seoVersion = JSON.parse(read('packages/seo/package.json')).version
  const noteMissing = (releases) =>
    releases && !hasSection(read('packages/seo/CHANGELOG.md'), requested)

  // An earlier step of this run, or an earlier run that pushed and then failed, set the version.
  if (seoVersion === requested) {
    return {
      releases: true,
      reason: `packages/seo/package.json has ${requested}.`,
      noteMissing: noteMissing(true),
    }
  }
  if (compareVersions(seoVersion, requested) > 0) {
    return {
      releases: false,
      problem: `packages/seo/package.json has ${seoVersion}, after ${requested}.`,
    }
  }

  const previous = previousRelease(requested)
  if (previous !== null && lineOf(previous) !== lineOf(requested)) {
    return {
      releases: true,
      reason: `${requested} is a breaking release after ${previous}, so each package takes it.`,
      noteMissing: noteMissing(true),
    }
  }

  const since = `web@${seoVersion}`
  let changed
  try {
    changed = git('diff', '--name-only', since, '--', 'packages/seo')
      .split('\n')
      .filter(Boolean)
      .map((path) => path.slice('packages/seo/'.length))
      .filter((path) => !notAChange.some((pattern) => pattern.test(path)))
      .filter(
        (path) =>
          path !== 'package.json' ||
          publishedFields(git('show', `${since}:packages/seo/package.json`)) !==
            publishedFields(read('packages/seo/package.json')),
      )
  } catch {
    return {
      releases: false,
      problem: `There's no tag ${since}, the last release of seo. Fetch the tags: a CI checkout needs \`fetch-depth: 0\`.`,
    }
  }
  if (changed.length > 0) {
    return {
      releases: true,
      reason: `packages/seo changed since ${since}: ${changed.join(', ')}.`,
      noteMissing: noteMissing(true),
    }
  }
  if (hasSection(read('packages/seo/CHANGELOG.md'), requested)) {
    return {
      releases: true,
      reason: `packages/seo/CHANGELOG.md has a section for ${requested}.`,
      noteMissing: false,
    }
  }
  return {
    releases: false,
    reason: `packages/seo has no change since ${since}, and ${requested} isn't breaking.`,
    noteMissing: false,
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf('--version')
  const requested = at === -1 ? undefined : process.argv[at + 1]
  if (requested === undefined) {
    console.error('Usage: node scripts/release-plan.mjs --version <x.y.z>')
    process.exit(2)
  }
  const inActions = process.env.GITHUB_ACTIONS === 'true'
  const plan = planSeo(requested)
  if (plan.problem !== undefined) {
    console.error(`${inActions ? '::error::' : 'Error: '}${plan.problem}`)
    process.exit(1)
  }
  console.log(
    `@rootnative/seo ${plan.releases ? 'releases' : 'skips this release'}: ${plan.reason}`,
  )
  if (plan.noteMissing) {
    console.error(
      `${inActions ? '::error::' : 'Error: '}packages/seo/CHANGELOG.md has no "## [${requested}] - <date>" section. seo releases in this run, so write its note.`,
    )
    process.exit(1)
  }
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `releases=${plan.releases}\n`)
  }
}
