# Changelog

All notable changes to `@rootnative/seo` are in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow modified semver: a breaking change bumps the middle digit (`0.1.0`), and fixes and additions bump the last digit (`0.0.2`).

The package releases with `@rootnative/web`, at the version of that release. A release with no change in this package skips it, so a version can be missing here. A breaking release of `@rootnative/web` always includes it.

## [Unreleased]

## [0.3.1] - 2026-12-29

### Added

- **`writeSeoFiles` takes `lastmod`, a function that gives the date of each page.** The date goes in the sitemap as `<lastmod>`, which Google uses when it's accurate. Return a date such as `2026-12-25`, a date-time with a time zone, or `undefined` for no date. A value in another format throws. The `rootnative-seo` command still writes no dates. See [Dates in the sitemap](https://rootnative.org/web/seo/checklist/#dates-in-the-sitemap).
- **`@rootnative/seo/schema` has `softwareApplication` and `itemList`.** `softwareApplication` describes an app, with its category, its operating systems, its price, and its rating; `{ price: 0 }` is a free app. `itemList` takes the page URLs of the items, or the objects of other builders, and sets the positions. See [JSON-LD](https://rootnative.org/web/seo/checklist/#6-json-ld).
- **`rootnative-seo --not-found-title <title>` writes the head of the not-found page.** From Expo SDK 58, a static export doesn't call the `generateMetadata` of `+not-found`, so the page has no title and no `noindex`, and `rootnative-seo audit` fails it. The flag writes both into each `+not-found.html` that has no title. Give the full tab title. In code, pass `notFoundTitle` to `writeSeoFiles`. See [the checklist](https://rootnative.org/web/seo/checklist/#4-robots-and-sitemap).

### Changed

- **An error in the options of `rootnative-seo` prints the message and one line that points to `--help`.** Before, the full help followed each message, so in a CI log the message was far above the end of the output. `--help`, and a call with no folder, still print the full help.

## [0.3.0] - 2026-12-20

No change in this package. A breaking release of `@rootnative/web` always includes it.

## [0.2.4] - 2026-12-20

### Changed

- **The links to the docs in the README and in `llms.txt` end with a slash.** Each link opens its page with no redirect.

## [0.2.3] - 2026-12-17

### Added

- **The package accepts React Native 0.89.** The `react-native` peer range is `~0.88.0 || ~0.89.0`. Before, it stopped below 0.89.

## [0.2.1] - 2026-12-12

### Added

- **`rootnative-seo audit --external <path>` names a path that another deploy serves on the same domain.** When a site shares its domain with other deploys, such as `/docs`, the export has no page at their paths, so each link to them got a `links` warning. `--ignore links` stopped those warnings, but it also stopped the check of the site's own links. Now the `links` rule skips a link to an `--external` path or below it. Repeat the flag for more paths. In code, pass `external: ['/docs']` to `auditExport`. A path starts with `/`, from the root of the domain, as the warning prints it. See [Check the result](https://rootnative.org/web/seo/checklist/#check-the-result).

## [0.2.0] - 2026-12-12

### Added

- **`rootnative-seo audit` prints warnings for the description, duplicate titles, the share image, and internal links.** A description that `clipDescription` cut at `descriptionLimit` ends in the middle of a sentence in the search result, and before, the audit passed it with no signal. Three new rules report on each indexable page, which has no `noindex` and isn't a special route or a route template: `description` (no description, or one that ends with the `…` of `clipDescription`), `duplicate` (a title or a description that another page has, except language versions that name each other with `hreflang` links), and `image` (no `og:image`, or a relative one). A fourth rule, `links`, reports on every page: an `<a href>` to a path of the site with no page or file in the export. They are warnings: the audit prints them and still passes. `--strict` makes them fail it, and `--ignore` skips each one. `auditExport` returns them in a new `warnings` list, so `problems` doesn't change. See [Check the result](https://rootnative.org/web/seo/checklist/#check-the-result).

## [0.1.1] - 2026-12-09

No change in this package. It releases with `@rootnative/web`, at the same version.

## [0.1.0] - 2026-12-07

### Changed

- **The package releases with `@rootnative/web`, at the same version.** The version before this one is `0.0.6`. The docs are at [rootnative.org/web/seo/why](https://rootnative.org/web/seo/why/), and the `repository`, `homepage`, and `bugs` fields of the package point to the new place. The package still works on react-native-web.
- **Breaking: the `rootnative-seo` command fails on a flag that its command doesn't take.** Before, it ignored the flag: `rootnative-seo audit dist --settle 100` ran with no `--settle`. Now it stops and names the commands that take the flag. Remove the flag, or move it to its command.
- **Each optional field accepts `undefined`.** An app with `exactOptionalPropertyTypes` can pass a value that can be `undefined`, for example `basePath: process.env.EXPO_BASE_URL`. `PageMetadata` stays exact, because it must fit the `Metadata` type of Expo Router.
- **A failed render and a bad `--params` file keep the first error.** The error of `renderServerExport` and of `rootnative-seo render` has it in `cause`.
- **The package ships its `LICENSE` and this file.**

### Fixed

- **`shellTags` keeps an href that isn't a path of the site.** With `basePath`, a `//cdn.example.com` href and a `data:` href got the base path in front. Now each href with a scheme, or with `//` at the start, stays as it is.
- **`sitemapXml` writes no `<priority>` for `NaN`.** Before, it wrote `<priority>NaN</priority>`.

[unreleased]: https://github.com/rootnative/web/compare/web@0.3.1...HEAD
[0.3.1]: https://github.com/rootnative/web/releases/tag/web@0.3.1
[0.3.0]: https://github.com/rootnative/web/releases/tag/web@0.3.0
[0.2.4]: https://github.com/rootnative/web/releases/tag/web@0.2.4
[0.2.3]: https://github.com/rootnative/web/releases/tag/web@0.2.3
[0.2.1]: https://github.com/rootnative/web/releases/tag/web@0.2.1
[0.2.0]: https://github.com/rootnative/web/releases/tag/web@0.2.0
[0.1.1]: https://github.com/rootnative/web/releases/tag/web@0.1.1
[0.1.0]: https://github.com/rootnative/web/releases/tag/web@0.1.0
