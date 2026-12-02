import { RESET_SHEET_ID, resetRules } from '@rootnative/web/internal/apis/AppRegistry/resetRules.js'

// Expo's `AppRegistry` for the web calls `createSheet(rootTag)` from
// `react-native-web/dist/exports/StyleSheet/dom` before the first render. In react-native-web, that
// sheet starts with a small reset of the document, and Expo's default `index.html` relies on it.
// These are the same rules, in a sheet with the same id, as `getStyleElement` of `AppRegistry`
// renders them on the server.
export function createSheet(root, id = RESET_SHEET_ID) {
  if (typeof document === 'undefined') {
    const rules = [...resetRules]
    return {
      id,
      getTextContent: () => rules.join('\n'),
      insert: (cssText) => void rules.push(cssText),
    }
  }
  // The root can be in a shadow root, which has style sheets of its own.
  const rootNode = root?.getRootNode?.()
  const scope = typeof rootNode?.getElementById === 'function' ? rootNode : document
  let element = scope.getElementById(id)
  if (element === null) {
    element = document.createElement('style')
    element.id = id
    element.textContent = resetRules.join('\n')
    // First in its parent, so each style sheet after it wins over the reset.
    const parent = scope === document ? (document.head ?? document.documentElement) : scope
    parent.insertBefore(element, parent.firstChild)
  }
  const sheet = element
  return {
    id,
    getTextContent: () => sheet.textContent,
    insert: (cssText) => sheet.append(`\n${cssText}`),
  }
}
