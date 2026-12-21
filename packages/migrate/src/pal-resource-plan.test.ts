import { validateActors, validateShops } from '@type-pal/content'
import { expect, test } from 'vitest'
import { syntheticPublication } from './__tests__/pal-author-project.js'
import { snapshotOf } from './migration-plan.js'
import { buildPalContentSupply } from './pal-content-supply.js'
import { validatePalCurrentPublication } from './pal-current-publication.js'
import { planPalResources } from './pal-resource-plan.js'

test('a refresh keeps custom actors in place and cannot write author documents', () => {
  const { publication, sources } = syntheticPublication()
  const rows = validateActors(publication.files.get('content/actors.json'))
  const guest = { id: 'guest', name: 'name.guest', spriteId: 'li-xiaoyao' }
  rows.splice(1, 0, guest)
  publication.files.set('content/actors.json', JSON.parse(JSON.stringify(rows)))
  const baseline = snapshotOf(publication.supply)
  sources.migrate.roles[0]!.level = 2
  const incoming = buildPalContentSupply(sources)
  const { plan } = planPalResources(baseline, publication, incoming)
  expect([...plan.writes.keys()]).toEqual(['content/actors.json'])
  expect(plan.deletes).toEqual([])
  const merged = validateActors(plan.writes.get('content/actors.json'))
  expect(merged.map((actor) => actor.id)).toEqual(rows.map((actor) => actor.id))
  expect(merged[0]?.battler?.baseStats.level).toBe(2)
  expect(merged[1]).toEqual(guest)
  expect(plan.target.has('content/scenes/index.json')).toBe(false)
})

test('a divergent actor edit stops the resource plan at the conflicting stat', () => {
  const { publication, sources } = syntheticPublication()
  const baseline = snapshotOf(publication.supply)
  const rows = validateActors(publication.files.get('content/actors.json'))
  rows[0]!.battler!.baseStats.level = 3
  publication.files.set('content/actors.json', JSON.parse(JSON.stringify(rows)))
  sources.migrate.roles[0]!.level = 2
  const supply = buildPalContentSupply(sources)
  expect(() => planPalResources(baseline, publication, supply)).toThrow(
    'content/actors.json/@string:li-xiaoyao/battler/baseStats/level',
  )
  expect(
    validateActors(publication.files.get('content/actors.json'))[0]?.battler?.baseStats.level,
  ).toBe(3)
})

test('only the generated partition can enroll files for writing', () => {
  const { publication } = syntheticPublication()
  const { supply } = publication
  const baseline = snapshotOf(supply)
  baseline.managedFiles.add('content/items.json')
  expect(() => planPalResources(baseline, publication, supply)).toThrow(
    '非供应路径: content/items.json',
  )
  baseline.managedFiles.delete('content/items.json')
  baseline.managedFiles.delete('content/actors.json')
  expect(() => planPalResources(baseline, publication, supply)).toThrow(
    '缺资源路径: content/actors.json',
  )
})

test('duplicate goods in the source seed keep their order independently of the author shop', () => {
  const { sources } = syntheticPublication()
  sources.stores[1]!.items = [141, 118, 141]
  const generated = buildPalContentSupply(sources)
  expect(validateShops(generated.files.get('content/shops.json'))).toEqual(
    sources.stores.slice(1).map(({ id, items }) => ({ id, items: items.map(String) })),
  )
})

test('a scene rename cannot stand in for a required source id', () => {
  const args = syntheticPublication()
  args.publication.supply.scenes.push({ id: 's999', entities: [] })
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'PAL SceneIndex 缺 raw-owned 场景: s999',
  )
})

test('the item effect from the source cannot overwrite author text on a mismatch', () => {
  const args = syntheticPublication()
  const { supply, files } = args.publication
  const before = structuredClone(files.get('content/items.json'))
  supply.itemMessages[0]!.effect.unavailableMessage = '另一个提示'
  expect(() => validatePalCurrentPublication(args)).toThrow(
    'PAL 物品 268 的 craftRecipe 效果或失败提示与来源不符',
  )
  expect(files.get('content/items.json')).toEqual(before)
})
