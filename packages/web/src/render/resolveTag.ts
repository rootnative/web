export type ResolveTagInput = {
  role?: string | undefined
  accessibilityRole?: string | undefined
  'aria-level'?: number | undefined
  href?: string | undefined
}

export type ResolvedTag = {
  tag: string
  role: string | undefined
}

// Legacy accessibilityRole values that have an ARIA role with another name.
const legacyRoleToRole: Record<string, string> = {
  header: 'heading',
  image: 'img',
  imagebutton: 'button',
  summary: 'region',
  text: 'none',
  adjustable: 'slider',
  search: 'searchbox',
  keyboardkey: 'none',
}

// Roles whose HTML element carries the role on its own. The element keeps the role attribute
// too, as on react-native-web, because libraries read the role from the attribute and not
// from the tag.
//
// The table roles are not here. The HTML parser moves any child of a <table> that is not a
// row group out of the table, and wraps a bare <tr> in a <tbody>. Server-rendered markup
// then does not match the React tree, and the flex reset breaks table layout. A div with
// the ARIA table roles has the same semantics.
const roleToTag: Record<string, string> = {
  article: 'article',
  banner: 'header',
  button: 'button',
  complementary: 'aside',
  contentinfo: 'footer',
  figure: 'figure',
  form: 'form',
  list: 'ul',
  listitem: 'li',
  main: 'main',
  navigation: 'nav',
  separator: 'hr',
}

const headingLevel = (level: number | undefined): number =>
  level !== undefined && Number.isInteger(level) && level >= 1 && level <= 6 ? level : 2

// Elements that take no children. React throws when one gets children.
const voidTags = new Set(['hr'])

// The ARIA role of an element that keeps its tag, such as the field of a `TextInput`.
export const resolveRole = (
  props: Pick<ResolveTagInput, 'role' | 'accessibilityRole'>,
): string | undefined => props.role ?? mapLegacyRole(props.accessibilityRole)

// `hasChildren` matches React's check for a void element: children that are not null.
export const resolveTag = (
  props: ResolveTagInput,
  defaultTag: string,
  hasChildren = false,
): ResolvedTag => {
  const role = resolveRole(props)
  const tag = tagForRole(role, props, defaultTag)
  return { tag: hasChildren && voidTags.has(tag) ? defaultTag : tag, role }
}

const tagForRole = (
  role: string | undefined,
  props: ResolveTagInput,
  defaultTag: string,
): string => {
  if (role === 'heading') {
    return `h${headingLevel(props['aria-level'])}`
  }

  if (role === undefined || role === 'link') {
    return props.href === undefined ? defaultTag : 'a'
  }

  return roleToTag[role] ?? defaultTag
}

const mapLegacyRole = (legacy: string | undefined): string | undefined =>
  legacy === undefined ? undefined : (legacyRoleToRole[legacy] ?? legacy)
