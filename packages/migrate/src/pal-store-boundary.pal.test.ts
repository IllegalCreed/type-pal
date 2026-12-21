import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { validateAuthorItems, validateShops } from '@type-pal/content'
import { expect, test } from 'vitest'
import { loadPalBaseline } from './migration-baseline.js'
import { createMigrationPlan } from './migration-plan.js'
import { migratePalShops, type SourceStore } from './pal-shop-projection.js'
import {
  assertPalAlchemyBoundaryInvariant,
  assertPalStoreBoundaryInvariant,
} from './pal-store-boundary.js'

const root = new URL('../../../', import.meta.url)
const stores: SourceStore[] = JSON.parse(
  readFileSync(new URL('data/extracted/data/stores.json', root), 'utf8'),
)
const baseline = loadPalBaseline(fileURLToPath(root))
if (!baseline) throw new Error('Expected the checked-in PAL baseline')
const path = 'content/shops.json'
const seed = validateShops(baseline.files.get(path))

test('the generated baseline preserves all 20 stores and their original stock order', () => {
  const items = validateAuthorItems(
    JSON.parse(readFileSync(new URL('projects/pal/content/items.json', root), 'utf8')),
  )
  expect(seed.map((s) => s.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1))
  expect(seed).toEqual(stores.slice(1).map(({ id, items }) => ({ id, items: items.map(String) })))
  expect(() =>
    assertPalStoreBoundaryInvariant({ sourceStores: stores, shops: seed, items }),
  ).not.toThrow()
})

test('author item edits retain both alchemy effects and the original nine reward tiers', () => {
  const items = validateAuthorItems(
    JSON.parse(readFileSync(new URL('projects/pal/content/items.json', root), 'utf8')),
  )
  expect(() => assertPalAlchemyBoundaryInvariant({ sourceStores: stores, items })).not.toThrow()
})

test('regenerating shop 7 does not reinsert the last Silver Needle removed by the author', () => {
  const ours = validateShops(
    JSON.parse(readFileSync(new URL('projects/pal/content/shops.json', root), 'utf8')),
  )
  const expected = ['199', '198', '200', '238', '255', '256', '253', '248']
  expect(seed.find((s) => s.id === 7)?.items).toEqual([...expected, '255'])
  expect(ours.find((s) => s.id === 7)?.items).toEqual(expected)
  const snapshot = (rows: typeof ours) => ({
    files: new Map([[path, rows.map(({ id, items }) => ({ id, items }))]]),
    managedFiles: new Set([path]),
  })
  const plan = createMigrationPlan(
    snapshot(seed),
    snapshot(ours),
    snapshot(migratePalShops(stores)),
  )
  expect(plan.summary).toMatchObject({ managed: 1, kept: 1, writes: 0, deletes: 0, conflicts: 0 })
  expect(validateShops(plan.target.get(path)).find((s) => s.id === 7)?.items).toEqual(expected)
})
