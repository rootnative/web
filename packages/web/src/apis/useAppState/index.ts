import { useSyncExternalStore } from 'react'

import { AppState, type AppStateStatus } from '../AppState'

const subscribe = (onChange: () => void): (() => void) => {
  const subscription = AppState.addEventListener('change', onChange)
  return () => subscription.remove()
}

const getSnapshot = (): AppStateStatus => AppState.currentState

// Hydration adopts the server's 'active', then React renders the real state.
const getServerSnapshot = (): AppStateStatus => 'active'

/**
 * The state of the app: `active` while its page is visible, else `background`. The component
 * renders again when the state changes.
 */
export const useAppState = (): AppStateStatus =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
