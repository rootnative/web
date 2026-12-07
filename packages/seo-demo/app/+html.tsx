import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html'
import type { PropsWithChildren, ReactElement } from 'react'

// From Expo SDK 58, the shell must render `headNodes` and `bodyNodes`, or a page has no head
// tags and no JavaScript.
export default function Root({ children }: PropsWithChildren): ReactElement {
  const { htmlAttributes, headNodes, bodyAttributes, bodyNodes } = useServerDocumentContext()
  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  )
}
