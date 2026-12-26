import assert from 'node:assert/strict'
import { INGREDIENTS_END, INGREDIENTS_ROUTE, INGREDIENTS_STEP } from './baihe-ingredients-route.mjs'
import { checkFieldItem } from './field-item-witness.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'

function inputs(r, delivered, game, fresh) {
  const keys = [...delivered.keys()]
  const confirm = game ? 'Space' : 'Enter'
  const advance = (id, n) => Array(n).fill([id, confirm, 'confirm the fully drawn story page'])
  const search = (id, reason = id) => [id, confirm, reason]
  const use = (id, item, nav, reason, path, x) => {
    const route = [...nav].map(
      (c) => ({ E: 'Escape', V: 'Enter', D: 'ArrowDown', R: 'ArrowRight' })[c],
    )
    const menu = keys
      .filter((k) => k.phase === id && (k.reason === reason || k.reason.includes('navigate to')))
      .map((k) => delivered.get(k))
    checkFieldItem(r.menus[item], r.profile, game, menu, item, path, x)
    return [
      ...route.map((k) => [id, k, `navigate to ${item} in the native use panel`]),
      [id, 'Enter', reason],
    ]
  }
  assert.deepEqual(Object.keys(r.menus), ['284', '285'])
  assert.deepEqual(
    keys.map((k) => [k.phase, k.key, k.phase === 'terminal-save' ? null : k.reason]),
    [
      search('pick-ginkgo'),
      search('borrow-rod'),
      ...advance('borrow-rod', 4),
      search('fish', 'inspect-river'),
      ...use(
        'fish',
        '284',
        game ? 'EVVDDDDDRR' : 'EDDVDVDRR',
        'cast the fishing rod',
        game ? [0, 3, 6, 9, 12, 15, 16, 17] : [0, 3, 4, 5],
        240,
      ),
      search('return-rod'),
      ...advance('return-rod', 1),
      search('lift-trap'),
      ...use(
        'set-trap',
        '285',
        game ? 'EVVR' : 'EVDV',
        'set the trap on the deer trail',
        game ? [17, 18] : [5],
        40,
      ),
      search('free-deer'),
      ...advance('free-deer', 1),
      ...advance('meet-yueru', 1),
      search('ask-yueru', 'obtain-family-herbs'),
      ...advance('obtain-family-herbs', 1),
      search('obtain-family-herbs', 'check-remaining-herbs'),
      ...advance('check-remaining-herbs', 1),
      search('deliver-herbs'),
      ...advance('deliver-herbs', 3),
      ...(game && fresh ? [['terminal-save', 'F5', null]] : []),
    ],
  )
}

// Each tuple pairs the original entry with the selected Reforge flow. The
// two scroll scripts run as item actions in Reforge, not extra entity flows.
const calls = [
  [52, 886, 10222],
  [52, 884, 9708],
  [49, null, 11112],
  [49, 803, 9720],
  [51, 876, 9825, 'legacy-001'],
  [51, 870, 9744],
  [49, null, 11112],
  [49, 830, 9948],
  [49, null, 39651, false],
  [49, 830, 9951, 'c8-399fa4daabe1'],
  [49, 803, 9720],
  [51, 876, 9845, 'c8-c79ffa02dfec'],
  [51, 870, 9744],
  [49, null, 11112],
  [49, 800, 9780],
  [48, null, 10748, false],
  [48, 796, 10358],
  [48, 797, 10417],
  [48, 796, 10361],
  [48, 796, 10364],
  [48, null, 39654, false],
  [48, 796, 10367],
  [48, 796, 10433, 'legacy-001'],
  [48, 789, 9776],
  [49, null, 11112],
  [49, 802, 9704],
  [52, 887, 10831],
  [52, 887, 10837],
  [52, 887, 10841],
  [52, 897, 10281, 'legacy-001'],
]
export function verifyWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    INGREDIENTS_ROUTE,
    INGREDIENTS_STEP,
    fieldBoundary(INGREDIENTS_STEP, 'right'),
  )
  assert.equal(walks.slice(0, 21).flat().length, 980)
  inputs(r, delivered, game, fresh)
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((e) =>
      game
        ? [e.scene, e.actor, e.ip]
        : [e.scene, e.author.entity ?? null, e.author.behavior ?? e.author.hook ?? null],
    ),
    calls
      .filter((c) => game || c[3] !== false)
      .map(([s, id, ip, b = 'default']) => [`s0${s}`, game ? id : id && `e${id}`, game ? ip : b]),
  )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  return { steps: walks.flat(), walks, delivered, runs }
}
function checkSupplies(r, before, save) {
  const inventory = Object.fromEntries(stock(before).map(({ itemId, count }) => [itemId, count]))
  const solo = ['li-xiaoyao'],
    pair = [...solo, 'lin-yueru']
  const stages = [
    ['start'],
    ['pick-ginkgo', 281],
    ['borrow-rod', 281, 284],
    ['inspect-river', 281, 284],
    ['carp', 281, 282, 284],
    ['return-rod', 281, 282],
    ['lift-trap', 281, 282, 285],
    ['set-trap', 281, 282],
    ['free-deer', 281, 282, 283],
    ['obtain-family-herbs', 281, 282, 283],
    ['check-remaining-herbs', 281, 282, 283],
    ['deliver-herbs', 286],
  ]
  assert.deepEqual(
    Object.keys(r.supplies),
    stages.map(([id]) => id),
  )
  for (const [id, ...items] of stages) {
    const kit = r.supplies[id]
    assert.deepEqual(
      kit,
      {
        ...r.supplies.start,
        money: 4118,
        inventory: { ...inventory, ...Object.fromEntries(items.map((n) => [n, 1])) },
        party: id === 'deliver-herbs' ? pair : solo,
      },
      id,
    )
  }
  assert.deepEqual(stock(save), [...stock(before), { itemId: '286', count: 1 }])
}

export function ingredientsState({ r, story, fresh, original, save }) {
  const game = r.engine === 'game'
  const before = JSON.parse(original)
  checkSupplies(r, before, save)
  const { gs, world } = save
  const money = game ? gs.dwCash : world.money
  assert.equal(money, game ? before.gs.dwCash : before.world.money)
  assert.equal(money, 4118)
  if (game) {
    assert.deepEqual(
      [gs.wNumScene, gs.wNumMusic, gs.nightPalette, gs.partyMembers, gs.sceneLoading],
      [53, 12, false, [0, 2], false],
    )
    assert.deepEqual(gs.party, { x: 864, y: 896, facing: 'left' })
    assert.deepEqual(gs.camera, { x: 704, y: 784 })
    const a = gs.allEventObjects
    assert.deepEqual(
      [796, 797, 819, 830, 877, 887].map((id) => a[id].sState),
      Array(6).fill(0),
    )
    assert.deepEqual(
      [796, 797, 905, 908].map((id) => [a[id].x, a[id].y, a[id].triggerLabel]),
      [
        [928, 416, 'L_10433'],
        [1120, 512, 'L_10417'],
        [1392, 584, 'L_10635'],
        [1456, 616, 'L_10639'],
      ],
    )
    assert.deepEqual(
      [876, 886, 887, 897].map((id) => a[id].triggerResume.ip),
      [9850, 10226, 10841, 10309],
    )
    assert.equal(a[905].autoLabel, 'L_35630')
    assert.equal(a[696].triggerResume.ip, 9313)
    for (const id of [671, 687, 696, 757, 760, 790, 791, 792, 793, 794])
      assert.deepEqual(a[id], before.gs.allEventObjects[id])
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's052',
      pos: { col: 83, row: 29, height: 0 },
      facing: 'left',
    })
    assert.deepEqual(
      [world.ambience, world.audio.currentMusic, world.party.map((p) => p.id)],
      ['day', 'music.pal.012', ['li-xiaoyao', 'lin-yueru']],
    )
    const { behaviors, entityState: s } = world.script
    const a = behaviors.entities
    assert.deepEqual(
      [s.s048.e796, s.s048.e797, s.s049.e819, s.s049.e830, s.s051.e877, s.s052.e887],
      Array(6).fill(0),
    )
    assert.deepEqual(
      [
        a.s048.e797.auto.cursor.at.kind,
        a.s051.e876.trigger.cursor.at.stage,
        a.s052.e886.trigger.cursor.at.kind,
        a.s052.e887.trigger.cursor.at.stage,
        a.s052.e897.trigger.cursor.at.stage,
      ],
      ['completed', 'stage-2', 'completed', 'legacy-003', 'phase-004'],
    )
    assert.deepEqual(
      [
        a.s053.e905.trigger.selection.value,
        a.s053.e905.auto.selection.value,
        a.s053.e908.trigger.selection.value,
      ],
      ['legacy-002', 'default', 'legacy-002'],
    )
    assert.equal(a.s043.e696.trigger.cursor.at.stage, 'legacy-003')
    for (const scene of ['s041', 's042', 's043', 's047']) {
      assert.deepEqual(a[scene], before.world.script.behaviors.entities[scene])
      assert.deepEqual(s[scene], before.world.script.entityState[scene])
    }
  }
  for (const { final } of fresh ? [story, fresh] : [story]) {
    assert(final.control && final.routeReady && !final.routeDialogue)
    assert.deepEqual([final.scene, final.money], ['s052', money])
  }
  return { money, items: stock(save), position: INGREDIENTS_END }
}
