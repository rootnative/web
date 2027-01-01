// The facade: the files of `dist/` with the file layout of react-native-web, for
// `@rootnative/web-metro` and `@rootnative/web-expo`. The Babel plugin of Expo's preset, which
// web-metro runs too, rewrites `import { View } from 'react-native'` to
// `react-native-web/dist/exports/View` on the web, and each other import to
// `react-native-web/dist/index`. `withRootNative` of each package, or an install of web-expo
// under the name `react-native-web`, sends those paths to the package. The build of each package
// writes its `dist/` with `writeFacade`.

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const packageDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const runtimeSource = join(packageDir, '..', 'web', 'src')

// The names that the Babel plugin rewrites, and the ones of them that `@rootnative/web` lacks.
export const EXPORTS_FILE = join(packageDir, 'facade-exports.json')

export const readExports = () => JSON.parse(readFileSync(EXPORTS_FILE, 'utf8'))

// `./components/View` is the file `components/View/index.tsx`. Another path can be a file.
const moduleFile = (path) => {
  for (const candidate of [path, `${path}/index`]) {
    if (['.ts', '.tsx'].some((ext) => existsSync(join(runtimeSource, candidate + ext)))) {
      return candidate
    }
  }
  throw new Error(`@rootnative/web has no source file for ./${path}.`)
}

// The module of each value export of `@rootnative/web`, read from its source. A file of a name
// imports its own module and never the root entry: Metro has no tree shaking, so the root entry
// loads every component into the app. A namespace export, `export * as Animated from`, is the
// whole module.
export const runtimeModules = () => {
  const index = readFileSync(join(runtimeSource, 'index.ts'), 'utf8')
  const modules = new Map()
  for (const [, list, from] of index.matchAll(/^export \{([^}]*)\} from '\.\/([^']+)'/gm)) {
    const specifier = `@rootnative/web/internal/${moduleFile(from)}.js`
    for (const entry of list.split(',')) {
      const name = entry.trim()
      if (name === '' || name.startsWith('type ')) continue
      modules.set(name.split(' as ').pop().trim(), { specifier, namespace: false })
    }
  }
  for (const [, name, from] of index.matchAll(/^export \* as (\w+) from '\.\/([^']+)'/gm)) {
    const specifier = `@rootnative/web/internal/${moduleFile(from)}.js`
    modules.set(name, { specifier, namespace: true })
  }
  return modules
}

// react-native-web has `createElement`. React Native and `@rootnative/web` have the same
// function as `unstable_createElement`.
const runtimeName = (name) => (name === 'createElement' ? 'unstable_createElement' : name)

// The names that load from a file of this package in `src/`, and their files. `AppRegistry` is
// the one of `@rootnative/web`, in a file of its own: the build of web-metro adds its dev client
// to that file.
export const SUPPLIED = {
  AppRegistry: 'AppRegistry.js',
}

// The names that load from a compat module of the runtime, not from the module of the root
// entry. react-native-web's `StyleSheet` is a function, and Reanimated 4.8 calls it.
export const COMPAT = {
  StyleSheet: '@rootnative/web/internal/compat/reactNativeWeb/StyleSheet.js',
}

const exportFile = (name, missing, modules) => {
  if (Object.hasOwn(SUPPLIED, name)) {
    return `export { ${name} as default } from '../../${SUPPLIED[name]}'\n`
  }
  if (Object.hasOwn(COMPAT, name)) {
    return `export { ${name} as default } from '${COMPAT[name]}'\n`
  }
  if (missing.has(name)) {
    return `import { missing } from '../../missing.js'\n\nexport default missing('${name}')\n`
  }
  const runtime = runtimeName(name)
  const module = modules.get(runtime)
  if (module === undefined) {
    throw new Error(`${name} isn't an export of @rootnative/web. Add it to the missing list.`)
  }
  // Not `export * as default from`: the Babel preset of a React Native CLI app has no transform
  // for that syntax, so the web build of the app stopped there.
  return module.namespace
    ? `import * as ${runtime} from '${module.specifier}'\n\nexport default ${runtime}\n`
    : `export { ${runtime} as default } from '${module.specifier}'\n`
}

// Reanimated 4 reads its web style helpers from these two internal files of react-native-web.
// The first has the function as its default export, and the second has named exports. The style
// entry of the runtime has both shapes.
const STYLE_FILES = [
  'cjs/exports/StyleSheet/compiler/createReactDOMStyle.js',
  'cjs/exports/StyleSheet/preprocess.js',
]
const styleFile = `export * from '@rootnative/web/style'\nexport { default } from '@rootnative/web/style'\n`

// Expo's `AppRegistry` for the web reads `createSheet` from this file of react-native-web.
const SHEET_FILE = 'exports/StyleSheet/dom/index.js'

// `expo-system-ui` calls the result of `require()` of this file as a function, so the file must
// set `module.exports`, as the CommonJS build of react-native-web does. An ES default export
// gives `require()` an object.
export const NORMALIZE_COLOR_FILE = 'cjs/modules/normalizeColor/index.js'

// From Expo SDK 59, `expo-system-ui` reads the default export of this file, which react-native-web
// 0.22 has in place of the CommonJS file.
export const NORMALIZE_COLOR_MODULE = 'exports/StyleSheet/compiler/normalizeColor.js'

// The files of `src/` that go into `dist/` as they are.
export const SOURCE_FILES = [
  ...Object.values(SUPPLIED),
  'createSheet.js',
  'missing.js',
  'normalizeColor.js',
]

// The path of each generated file, from `dist/`, and its text.
export const facadeFiles = ({ names, missing } = readExports(), modules = runtimeModules()) => {
  const gaps = new Set(missing)
  const files = new Map()
  for (const name of names) files.set(`exports/${name}/index.js`, exportFile(name, gaps, modules))
  for (const path of STYLE_FILES) files.set(path, styleFile)
  files.set(SHEET_FILE, `export { createSheet } from '../../../createSheet.js'\n`)
  files.set(
    NORMALIZE_COLOR_FILE,
    `module.exports = require('../../../normalizeColor.js').normalizeColor\n`,
  )
  files.set(
    NORMALIZE_COLOR_MODULE,
    `export { normalizeColor as default } from '../../../normalizeColor.js'\n`,
  )
  const index = [
    `export * from '@rootnative/web'`,
    `export { unstable_createElement as createElement } from '@rootnative/web'`,
    ...Object.entries(SUPPLIED).map(([name, file]) => `export { ${name} } from './${file}'`),
    ...Object.entries(COMPAT).map(([name, module]) => `export { ${name} } from '${module}'`),
    ...missing.map((name) => `export { default as ${name} } from './exports/${name}/index.js'`),
  ]
  files.set('index.js', `${index.join('\n')}\n`)
  return files
}

// Empties `distDir`, and writes the facade into it. Returns the count of files.
export const writeFacade = (distDir) => {
  rmSync(distDir, { recursive: true, force: true })
  const files = facadeFiles()
  for (const [path, text] of files) {
    mkdirSync(dirname(join(distDir, path)), { recursive: true })
    writeFileSync(join(distDir, path), text)
  }
  for (const file of SOURCE_FILES) cpSync(join(packageDir, 'src', file), join(distDir, file))
  return files.size + SOURCE_FILES.length
}
