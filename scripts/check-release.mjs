// Checks that publishing this version now, to this dist-tag, is what was meant. The code gates
// check the tree; this script checks the release. The release workflow runs it after the bump.
//
//   node scripts/check-release.mjs --version 0.0.0-alpha.1 --dist-tag latest
//   node scripts/check-release.mjs --version 0.2.4 --dist-tag release-0.2.x --branch release/0.2.x
//
// `--branch` is the branch of the run, main when you leave it out. main releases the newest line. A
// release branch, `release/<major>.<minor>.x`, holds an old line after main released the next
// breaking version. Its releases are backports, and go to the dist-tag `release-<major>.<minor>.x`.
//
// - npm is new enough for `npm stage publish` with trusted publishing.
// - packages/web, packages/web-expo, and packages/web-metro have the version asked for, and so has
//   packages/seo when release-plan.mjs puts it in the run. Each of them but web isn't private.
// - The CHANGELOGs of the packages in the run have a dated section for it. check-versions.mjs lets
//   them have only Unreleased before their first release, so this is where a missing note stops.
// - The tag web@<version> doesn't exist yet. A CI checkout needs `fetch-depth: 0` for this.
// - A prerelease on `latest` doesn't replace a stable release there.
// - The branch suits the version and the dist-tag, so a backport never moves `latest` back.

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { compareVersions, hasSection, planSeo } from './release-plan.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const packageName = '@rootnative/web'
const minimumNpm = '11.15.0'

const argument = (name) => {
  const at = process.argv.indexOf(`--${name}`)
  return at === -1 ? undefined : process.argv[at + 1]
}
const requested = argument('version')
const distTag = argument('dist-tag')
const branch = argument('branch') ?? 'main'
if (requested === undefined || distTag === undefined) {
  console.error(
    'Usage: node scripts/check-release.mjs --version <x.y.z> --dist-tag <tag> [--branch <branch>]',
  )
  process.exit(2)
}

const problems = []
const warnings = []

const coreNumbers = (version) => version.split('-')[0].split('.').map(Number)

const compareCore = (a, b) => {
  const left = coreNumbers(a)
  const right = coreNumbers(b)
  for (let i = 0; i < 3; i += 1) {
    const difference = (left[i] ?? 0) - (right[i] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

// An older npm doesn't try trusted publishing: it finds no token and fails with a 404 that names
// neither cause. An npm without `npm stage` fails with an unknown command.
const npmVersion = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim()
if (compareCore(npmVersion, minimumNpm) < 0) {
  problems.push(
    `npm ${npmVersion} can't stage a publish with trusted publishing. Pin npm ${minimumNpm} or later in release-manual.yml.`,
  )
}

const read = (path) => readFileSync(join(root, path), 'utf8')

const version = JSON.parse(read('packages/web/package.json')).version
if (version !== requested) {
  problems.push(`You asked for ${requested}, but packages/web/package.json has ${version}.`)
}

// @rootnative/web-expo and @rootnative/web-metro release in each run, at the same version as
// @rootnative/web. @rootnative/seo releases when the plan says so.
const seo = planSeo(requested)
if (seo.problem !== undefined) problems.push(seo.problem)
const inRun = ['web-expo', 'web-metro', ...(seo.releases ? ['seo'] : [])]
for (const name of inRun) {
  const manifest = JSON.parse(read(`packages/${name}/package.json`))
  if (manifest.version !== requested) {
    problems.push(
      `You asked for ${requested}, but packages/${name}/package.json has ${manifest.version}.`,
    )
  }
  if (manifest.private === true) {
    problems.push(`packages/${name}/package.json is private, so npm won't publish it.`)
  }
  if (!hasSection(read(`packages/${name}/CHANGELOG.md`), requested)) {
    problems.push(
      `packages/${name}/CHANGELOG.md has no "## [${requested}] - <date>" section. It ships in this release, so write its note too.`,
    )
  }
}

const tag = `web@${version}`
let tagExists = true
try {
  execFileSync('git', ['rev-parse', '-q', '--verify', `refs/tags/${tag}`], {
    cwd: root,
    stdio: 'ignore',
  })
} catch {
  tagExists = false
}
if (tagExists) {
  problems.push(
    `The tag ${tag} exists. If ${version} is on npm, bump the version: npm never takes a version twice. ` +
      `If it isn't, an earlier run pushed the tag and then failed to publish. Delete the tag and run again: ` +
      `git push --delete origin ${tag} && git tag -d ${tag}`,
  )
}

// `null`: the package has no `latest` yet. `undefined`: the lookup failed.
const latestOnRegistry = () => {
  try {
    const output = execFileSync('npm', ['view', packageName, 'dist-tags.latest'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
    return output === '' ? null : output
  } catch (error) {
    return /E404|404 Not Found/.test(`${error.stderr ?? ''}${error.message ?? ''}`)
      ? null
      : undefined
  }
}

// `npm install` resolves `latest`. While no stable version exists, the alpha line belongs there.
// The mistake to stop is a prerelease that replaces a stable release as the default install.
const prerelease = version.includes('-')
if (prerelease && distTag === 'latest') {
  const latest = latestOnRegistry()
  if (latest === undefined) {
    problems.push(
      `${version} is a prerelease for \`latest\`, and the registry lookup failed, so it can't tell if that replaces a stable release. Check the network, or pick alpha.`,
    )
  } else if (latest !== null && !latest.includes('-')) {
    problems.push(
      `${version} is a prerelease and would replace the stable ${latest} on \`latest\`. Pick alpha, beta, or rc.`,
    )
  } else {
    warnings.push(
      `${version} is a prerelease for \`latest\`. That's right while no stable version exists (now: ${latest ?? 'none'}).`,
    )
  }
}

// npm rejects a dist-tag that reads as a semver range, so the tag of a line starts with a word.
const releaseBranch = /^release\/(\d+)\.(\d+)\.x$/.exec(branch)
if (releaseBranch !== null) {
  const line = `${releaseBranch[1]}.${releaseBranch[2]}`
  const lineTag = `release-${line}.x`
  if (!version.startsWith(`${line}.`)) {
    problems.push(`${branch} releases the ${line}.x line, and ${version} isn't in it.`)
  }
  if (prerelease) {
    problems.push(`${branch} holds a released line. Don't release a prerelease from it.`)
  }
  if (distTag !== lineTag) {
    problems.push(
      `A release from ${branch} goes to the \`${lineTag}\` dist-tag, not to \`${distTag}\`. \`latest\` stays on the newest line.`,
    )
  }
  const latest = latestOnRegistry()
  if (latest === undefined) {
    problems.push(
      `The registry lookup of \`latest\` failed, so it can't tell if main still releases the ${line}.x line. Check the network, and run again.`,
    )
  } else if (latest !== null && latest.startsWith(`${line}.`)) {
    problems.push(
      `\`latest\` on npm is ${latest}, in the ${line}.x line, so main still releases that line. Release from ${branch} only after main released the next breaking version.`,
    )
  }
} else if (branch === 'main') {
  if (distTag.startsWith('release-')) {
    problems.push(
      `The \`${distTag}\` dist-tag is for a release branch. A release from main goes to \`latest\`, alpha, beta, or rc.`,
    )
  }
  if (!prerelease) {
    const latest = latestOnRegistry()
    if (latest === undefined) {
      problems.push(
        `The registry lookup of \`latest\` failed, so it can't tell if ${version} is older than \`latest\`. Check the network, and run again.`,
      )
    } else if (latest !== null && !latest.includes('-') && compareVersions(version, latest) < 0) {
      problems.push(
        `${version} is older than ${latest}, the \`latest\` on npm. Release a backport from its release branch, not from main.`,
      )
    }
  }
} else {
  problems.push(
    `Release from main, or from a release branch named release/<major>.<minor>.x. This run is on ${branch}.`,
  )
}

if (!prerelease && distTag !== 'latest' && releaseBranch === null) {
  warnings.push(
    `${version} is stable but goes to \`${distTag}\`, so \`npm install ${packageName}\` won't install it.`,
  )
}

const inActions = process.env.GITHUB_ACTIONS === 'true'
for (const message of warnings)
  console.error(`${inActions ? '::warning::' : 'Warning: '}${message}`)
for (const message of problems) console.error(`${inActions ? '::error::' : 'Error: '}${message}`)

if (problems.length > 0) process.exit(1)
console.log(
  `Ready to release ${version} as ${tag} on \`${distTag}\`, from ${branch}, with npm ${npmVersion}.`,
)
if (seo.reason !== undefined) {
  console.log(`@rootnative/seo ${seo.releases ? 'releases' : 'skips this release'}: ${seo.reason}`)
}
