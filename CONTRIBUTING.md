# Contributing to Root Native Web

Thanks for your help. Keep each change small, so that a reviewer can check it.

## Before you start

Comment on the issue that you want to work on. Wait until a maintainer assigns it to you, and then start. Then two people don't do the same work.

A bot checks this on each pull request that fixes an issue.

## Setup

You need the Node.js version in `.nvmrc`, and pnpm.

```sh
git clone https://github.com/rootnative/web.git
cd web
pnpm install
pnpm --filter @rootnative/web exec playwright install chromium
```

The second command downloads the browser for the tests. Without it, `pnpm test` stops with "Executable doesn't exist".

## Commands

```sh
pnpm --filter @rootnative/playground dev # one route per component
pnpm docs:dev # the docs site
pnpm test # Vitest in a real Chromium
pnpm lint
pnpm typecheck
pnpm build
pnpm preflight # every CI gate, one after the other
```

The monorepo uses pnpm, TypeScript 7, tsdown, Vitest 5 in browser mode with Playwright, oxlint, Prettier, and Docusaurus.

## Tests

To run one test file, give its path from `packages/web`:

```sh
pnpm --filter @rootnative/web test src/components/TextInput/autocomplete.test.ts
```

The tests run in Chromium. CI also runs them in Firefox and WebKit. To do the same, install these browsers and name them in `TEST_BROWSERS`:

```sh
pnpm --filter @rootnative/web exec playwright install firefox webkit
TEST_BROWSERS=firefox,webkit pnpm --filter @rootnative/web test
```

## Pull requests

- For a fix, add a test that fails without your change.
- Add a screenshot or a short video of the change in a browser, before and after. The playground has one route per component. For a change with nothing to see, such as an attribute, show the element in the browser's inspector. Edit the description in the browser, and drop the file in.
- Say where you ran the change, in a line such as `Tested on: Chrome 150, macOS`. You can use AI to write the code, but run it yourself. A bot checks this line and the screenshot when you change `packages/web/src`.
- Write the changelog line in the description of the pull request. Don't edit `CHANGELOG.md`: a maintainer adds the line, so two pull requests can't conflict there.
- If an issue exists, put `Fixes #<number>` in the description.
- Run `pnpm lint`, `pnpm typecheck`, and `npx prettier --check <file>` on each file that you changed.

## Where the code is

```
packages/
  web/          @rootnative/web
  web-expo/     @rootnative/web-expo, for an Expo app
  web-metro/    @rootnative/web-metro, for a React Native app with no Expo
  seo/          @rootnative/seo, what a crawler reads from a web export
  playground/   Vite app with one route per component
  expo-demo/    Expo app for check:expo
  metro-demo/   React Native CLI app for check:metro
  seo-demo/     Expo app for check:seo
docs/           the docs site
scripts/        the llms, brand, and check scripts
```

Each component lives in one folder with its types and its tests.

## After a docs or API change

After you change a docs page, run `pnpm build:llms`. It writes `docs/static/llms-full.txt` and copies `docs/static/llms.txt` into the package. CI fails when they don't match the pages. After an API change, also edit `docs/static/llms.txt`, which is written by hand.

## Release checks

CI runs the gates of `pnpm preflight` in jobs that run at the same time. The `Static checks` job includes these release checks:

- `pnpm check:versions` checks that the CHANGELOG and the Status page name the version in `packages/web/package.json`. `pnpm check:versions:fix` repairs the link footer and the Status line.
- `pnpm check:artifact` runs after the build. It checks that the npm tarball has each file that `exports` names.
- `pnpm check:consumer` puts that tarball into the small app in `e2e/consumer`, and checks its types. Then it builds the app with the Vite plugin, and opens the page in Chromium.
