export type FlatStyle = Readonly<Record<string, unknown>>

export type StyleProp<T> = T | ReadonlyArray<StyleProp<T>> | null | undefined | false | ''

// camelCase CSS property names, as react-dom accepts them in `style`.
export type CSSDeclarations = Record<string, string>

// The classes of a style, and the declarations that go into the `style` attribute because the
// registry has no rule for them. See `MAX_VALUES_OF_PROPERTY`.
export type CompiledStyle = {
  readonly className: string
  readonly style: Readonly<CSSDeclarations> | undefined
}
