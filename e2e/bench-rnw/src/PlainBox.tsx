// The upstream Box with one plain style object after its StyleSheet entries. Each render makes
// a new object with the same values, as `style={{ flex: 1 }}` does in an app.
import { StyleSheet, View } from 'react-native'

import type { BoxProps } from '../upstream/impl'

export const PlainBox = ({
  color,
  fixed = false,
  layout = 'column',
  outer = false,
  ...other
}: BoxProps) => (
  <View
    {...other}
    style={[
      styles[`color${color ?? ''}` as keyof typeof styles],
      fixed && styles.fixed,
      layout === 'row' && styles.row,
      outer && styles.outer,
      { padding: 4, marginTop: 2 },
    ]}
  />
)

// The same styles as the upstream Box.
const styles = StyleSheet.create({
  outer: { alignSelf: 'flex-start', padding: 4 },
  row: { flexDirection: 'row' },
  color0: { backgroundColor: '#14171A' },
  color1: { backgroundColor: '#AAB8C2' },
  color2: { backgroundColor: '#E6ECF0' },
  color3: { backgroundColor: '#FFAD1F' },
  color4: { backgroundColor: '#F45D22' },
  color5: { backgroundColor: '#E0245E' },
  fixed: { width: 6, height: 6 },
})
