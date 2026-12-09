// Checks that each file that names the release version agrees with packages/web/package.json:
// - packages/web/CHANGELOG.md has a `## [<version>] - <date>` section, and its link footer has a
//   line for each release up to that version.
// - The Status page names the version in its "The latest release is" line.
// - packages/web-expo and packages/web-metro have the same version, because they release with
//   @rootnative/web each time. packages/seo has the version of its last release, which can be
//   older: it skips a release with no change for it (see release-plan.mjs).
// - Their CHANGELOGs have the section and the footer of their own version, from the first release
//   of each package on. Before that release, a CHANGELOG has only Unreleased. check-release.mjs
//   requires the section in a release.
// - The install line of packages/web-expo/README.md names the version.
// With --fix, it rebuilds the footers, the Status line, and the install line. It never writes a
// release note, so a missing CHANGELOG section always fails. After a fix, run `pnpm build:llms`:
// llms-full.txt copies the Status page.

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { compareVersions } from './release-plan.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const fix = process.argv.includes('--fix')
const repo = 'https://github.com/rootnative/web'
const tagFor = (version) => `web@${version}`

const read = (path) => readFileSync(join(root, path), 'utf8')
const write = (path, text) => writeFileSync(join(root, path), text)

const version = JSON.parse(read('packages/web/package.json')).version
const problems = []
const fixes = []

// `packageVersion`: the version in the package.json of the package.
// `firstReleasePending`: a package that has no release up to this version yet needs no section.
const checkChangelog = (changelogPath, packageVersion, { firstReleasePending }) => {
  const changelog = read(changelogPath)
  const headings = [...changelog.matchAll(/^## \[(\d[^\]]*)\](.*)$/gm)].map((match) => ({
    version: match[1],
    dated: /^ - \d{4}-\d{2}-\d{2}$/.test(match[2]),
  }))
  // A section above the current version is the note of the next release. Its tag doesn't exist
  // yet, so the footer links it only after the release bumps the version.
  const released = headings.filter(
    (heading) => compareVersions(heading.version, packageVersion) <= 0,
  )
  const current = released.find((heading) => heading.version === packageVersion)

  if (current === undefined && !(firstReleasePending && released.length === 0)) {
    problems.push(
      `${changelogPath} has no "## [${packageVersion}] - <date>" section. Write the release note first.`,
    )
    return
  }
  if (current !== undefined && !current.dated) {
    problems.push(`${changelogPath}: give "## [${packageVersion}]" its date, as "- YYYY-MM-DD".`)
  }

  const footer = [
    `[unreleased]: ${repo}/compare/${tagFor(packageVersion)}...HEAD`,
    ...released.map(
      (heading) => `[${heading.version}]: ${repo}/releases/tag/${tagFor(heading.version)}`,
    ),
  ].join('\n')

  const lines = changelog.trimEnd().split('\n')
  let start = lines.length
  while (start > 0 && /^\[[^\]]+\]: /.test(lines[start - 1])) start -= 1
  const body = lines.slice(0, start).join('\n').trimEnd()

  if (lines.slice(start).join('\n') !== footer) {
    if (fix) {
      write(changelogPath, `${body}\n\n${footer}\n`)
      fixes.push(`${changelogPath}: rebuilt the link footer.`)
    } else {
      problems.push(
        `${changelogPath}: the link footer is out of date. Run pnpm check:versions:fix.`,
      )
    }
  }
}

checkChangelog('packages/web/CHANGELOG.md', version, { firstReleasePending: false })

for (const name of ['web-expo', 'web-metro']) {
  const otherVersion = JSON.parse(read(`packages/${name}/package.json`)).version
  if (otherVersion !== version) {
    problems.push(
      `packages/${name}/package.json has ${otherVersion}, and packages/web/package.json has ${version}. The package releases with @rootnative/web at one version.`,
    )
  }
  checkChangelog(`packages/${name}/CHANGELOG.md`, version, { firstReleasePending: true })
}

const seoVersion = JSON.parse(read('packages/seo/package.json')).version
if (compareVersions(seoVersion, version) > 0) {
  problems.push(
    `packages/seo/package.json has ${seoVersion}, after the ${version} of packages/web/package.json. seo releases with @rootnative/web, at the version of that run.`,
  )
}
checkChangelog('packages/seo/CHANGELOG.md', seoVersion, { firstReleasePending: true })

const readmePath = 'packages/web-expo/README.md'
const readme = read(readmePath)
const installLine = /("react-native-web": "npm:@rootnative\/web-expo@)([^"]+)(")/
const installed = readme.match(installLine)

if (installed === null) {
  problems.push(
    `${readmePath} has no "react-native-web": "npm:@rootnative/web-expo@x.y.z" line. Keep that shape, or change this script with it.`,
  )
} else if (installed[2] !== version) {
  if (fix) {
    write(readmePath, readme.replace(installLine, `$1${version}$3`))
    fixes.push(`${readmePath}: ${installed[2]} → ${version}.`)
  } else {
    problems.push(
      `${readmePath} installs ${installed[2]}, not ${version}. Run pnpm check:versions:fix.`,
    )
  }
}

const statusPath = 'docs/docs/status.md'
const status = read(statusPath)
const statusLine = /^(The latest release is \[`)([^`]+)(`\])/m
const named = status.match(statusLine)

if (named === null) {
  problems.push(
    `${statusPath} has no "The latest release is [\`x.y.z\`]" line. Keep that shape, or change this script with it.`,
  )
} else if (named[2] !== version) {
  if (fix) {
    write(statusPath, status.replace(statusLine, `$1${version}$3`))
    fixes.push(`${statusPath}: ${named[2]} → ${version}.`)
  } else {
    problems.push(
      `${statusPath} names ${named[2]}, not ${version}. Run pnpm check:versions:fix, then pnpm build:llms.`,
    )
  }
}

const inActions = process.env.GITHUB_ACTIONS === 'true'
for (const message of fixes) console.log(`Fixed ${message}`)
for (const message of problems) console.error(`${inActions ? '::error::' : 'Error: '}${message}`)

if (problems.length > 0) process.exit(1)
console.log(`The version references match ${version} (tag ${tagFor(version)}).`)
