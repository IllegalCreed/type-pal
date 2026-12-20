import { expect, test } from 'vitest'
import { dialogueRows, palInteraction } from './__tests__/pal-interaction-fixture.js'
import { palPartyWorld } from './pal-scene-fixture.js'

test('阿辉被拒后仍可再次赠物，领过后只复谈', async () => {
  const visit = palInteraction('s100', palPartyWorld(['li-xiaoyao']))
  const declined = await visit.activate('e1817', false)
  expect(visit.cursor('e1817')).toEqual({ kind: 'stage', stage: 'initial' })
  expect(declined.filter((c) => c.kind === 'giveItem')).toEqual([])
  expect(visit.world.inventory).toEqual([])
  const accepted = await visit.activate('e1817', true)
  expect(accepted.filter((c) => c.kind === 'giveItem')).toEqual([
    { kind: 'giveItem', itemId: '287' },
  ])
  expect(visit.cursor('e1817')).toEqual({ kind: 'stage', stage: 'legacy-002' })
  const repeat = await visit.activate('e1817')
  expect(dialogueRows(repeat)).toEqual(['dlg.7186', 'dlg.7187', 'dlg.7188'])
  expect(repeat.filter((c) => c.kind === 'giveItem')).toEqual([])
  expect(visit.world.inventory).toEqual([{ itemId: '287', count: 1 }])
})

test.each([
  { money: 400, stage: 'after-checkpoint' },
  { money: 399, stage: 'after-checkpoint-002' },
])('银钗初访带 $money 文，复谈从 $stage 上栏招呼接回商店', async ({ money, stage }) => {
  const world = palPartyWorld(['li-xiaoyao', 'zhao-linger'])
  world.money = money
  const visit = palInteraction('s023', world)
  await visit.activate('e433')
  expect(visit.cursor('e433')).toEqual({ kind: 'stage', stage })
  // 复谈时即使有钱也不能再次送银钗或改变首次的选择。
  world.money = 400
  const target = { scene: 's023', entity: 'e433' }
  expect(await visit.activate('e433')).toEqual([
    { kind: 'takeEntity', target },
    { kind: 'faceEntityToParty', target },
    { kind: 'setEntityFrame', target, frame: 0 },
    {
      kind: 'dialog',
      cue: { rows: [{ text: 'dlg.2271' }], speaker: 'spk.杂货小贩', slot: 'top' },
    },
    { kind: 'clearDialog' },
    { kind: 'openShop', mode: 'buy', shop: 7 },
  ])
  expect(visit.cursor('e433')).toEqual({ kind: 'stage', stage })
  expect(world.money).toBe(400)
  expect(world.inventory).toEqual(money === 400 ? [{ itemId: '199', count: 1 }] : [])
})
