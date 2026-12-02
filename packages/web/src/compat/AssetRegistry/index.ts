import { getAssetByID, registerAsset } from '../../assets-registry'

/**
 * Compat export. React Native's `AssetRegistry`: the registry of `@rootnative/web/assets-registry`
 * as one object. `expo-asset` imports it.
 */
export const AssetRegistry: {
  registerAsset: typeof registerAsset
  getAssetByID: typeof getAssetByID
} = { registerAsset, getAssetByID }
