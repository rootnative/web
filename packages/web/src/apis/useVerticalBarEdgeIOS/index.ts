import type { StatusBarVerticalBarEdgeIOS } from '../../components/StatusBar'

/**
 * The edge where iOS puts the vertical bar that holds the status bar. A browser has no such
 * bar, so the edge is always `null`.
 */
export const useVerticalBarEdgeIOS = (): StatusBarVerticalBarEdgeIOS | null => null
