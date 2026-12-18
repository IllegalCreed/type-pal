import assert from 'node:assert/strict'
import { TRAVEL_BUNDLE } from './inn-departure-route.mjs'

// Count the whole inventory. A second row for 280 must not hide a second award.
export function travelBundleCount(snapshot, engine) {
  const inventory = engine === 'game' ? snapshot.gs.inventory : snapshot.world.inventory
  let total = 0
  for (const { itemId, count } of inventory) {
    if (String(itemId) !== TRAVEL_BUNDLE) continue
    assert(Number.isSafeInteger(count) && count >= 0, 'invalid travel bundle quantity')
    total += count
  }
  assert(Number.isSafeInteger(total), 'invalid travel bundle total')
  return total
}
