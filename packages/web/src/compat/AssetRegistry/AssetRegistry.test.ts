import { describe, expect, test } from 'vitest'

import { getAssetByID } from '../../assets-registry'
import { AssetRegistry } from './index'

describe('AssetRegistry', () => {
  test('is the registry of the assets-registry entry, as one object', () => {
    const asset = { name: 'logo', type: 'png', httpServerLocation: '/assets', scales: [1] }
    const id = AssetRegistry.registerAsset(asset)
    expect(AssetRegistry.getAssetByID(id)).toBe(asset)
    expect(getAssetByID(id)).toBe(asset)
  })
})
