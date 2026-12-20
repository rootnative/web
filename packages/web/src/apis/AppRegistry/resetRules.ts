// The reset of the document at the start of react-native-web's style sheet. Expo's default
// `index.html` relies on it: without it, `body` keeps the 8 px margin of the browser, and the page
// scrolls. `getStyleElement` of `AppRegistry` renders these rules, and the `createSheet` that the
// Expo and Metro packages give Expo inserts them. In a browser, the style registry also writes
// them on the first style when the page has no such sheet.
export const resetRules: ReadonlyArray<string> = [
  'html{-ms-text-size-adjust:100%;-webkit-text-size-adjust:100%;-webkit-tap-highlight-color:rgba(0,0,0,0);}',
  'body{margin:0;}',
  'button::-moz-focus-inner,input::-moz-focus-inner{border:0;padding:0;}',
  'input::-webkit-search-cancel-button,input::-webkit-search-decoration,input::-webkit-search-results-button,input::-webkit-search-results-decoration{display:none;}',
]

export const RESET_SHEET_ID = 'react-native-stylesheet'
