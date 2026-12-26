import assert from 'node:assert/strict'
import { RECOVERY_ROUTE, RECOVERY_STEP } from './baihe-recovery-route.mjs'
import { checkFieldItem } from './field-item-witness.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
export function verifyWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const { walks, delivered } = verifySuzhouWalk(
    r,
    story,
    fresh,
    RECOVERY_ROUTE,
    RECOVERY_STEP,
    fieldBoundary(RECOVERY_STEP, 'down'),
  )
  assert.deepEqual(
    walks.map((w) => w.length),
    [9, 35, ...(fresh ? [1] : [])],
  )
  const keys = [...delivered.keys()]
  // Only the uninterrupted 039 → 040 route retains the trap menu cursor.
  // The shorter list clamps Game's 18 to 16. Reforge retains usable slot 5.
  const carry = r.mode === 'continuous'
  const path = carry ? (game ? [16] : [5]) : game ? [0, 3, 6, 9, 12, 15, 16] : [0, 3, 4, 5]
  const sequence = carry ? (game ? 'EVV' : 'EVDV') : game ? 'EVVDDDDDR' : 'EDDVDVDRR'
  const nav = [...sequence].map(
    (c) => ({ E: 'Escape', V: 'Enter', D: 'ArrowDown', R: 'ArrowRight' })[c],
  )
  assert.deepEqual(
    keys.map((k) => [k.phase, k.key, k.phase === 'terminal-save' ? null : k.reason]),
    [
      ...nav.map((k) => ['face-linger', k, 'navigate to 286 in the native use panel']),
      ['face-linger', 'Enter', 'give the six-spirit pill to Ling’er'],
      ...Array(28).fill([
        'recovery',
        game ? 'Space' : 'Enter',
        'confirm the fully drawn story page',
      ]),
      ...(game && fresh ? [['terminal-save', 'F5', null]] : []),
    ],
  )
  assert.deepEqual(Object.keys(r.menus), ['286'])
  const menu = keys.slice(0, nav.length + 1).map((k) => delivered.get(k))
  checkFieldItem(r.menus['286'], r.profile, game, menu, '286', path, 140)
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((e) =>
      game ? [e.scene, e.actor, e.ip] : [e.scene, e.author.entity, e.author.behavior],
    ),
    game
      ? [
          ['s052', 885, 9768],
          ['s053', null, 10707],
          ['s053', null, 39660],
          ['s053', 904, 10457],
        ]
      : [
          ['s052', 'e885', 'default'],
          ['s053', 'e904', 'c8-a962aeca50ea'],
        ],
  )
  const item = game
    ? runs[2]
    : story.causes.find((c) => c.phase === 'run-started' && c.author?.kind === 'item-private')
  if (!game) assert.deepEqual(item.author, { kind: 'item-private', item: '286', script: 'use' })
  assert(walks[0].at(-1).order < runs[0].order && runs[0].order < walks[1][0].order)
  assert(
    walks[1].at(-1).order < menu[0].order &&
      menu.at(-1).order < item.order &&
      item.order < runs.at(-1).order,
  )
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  return { steps: walks.flat(), walks, delivered, runs }
}
const inventory = (save) =>
  Object.fromEntries(stock(save).map(({ itemId, count }) => [itemId, count]))
const trio = ['li-xiaoyao', 'zhao-linger', 'lin-yueru']
export function recoveryState({ r, original, save, story, fresh }) {
  const before = JSON.parse(original)
  const game = r.engine === 'game'
  const { start, end } = r.supplies
  const { 286: pill, ...other } = inventory(before)
  assert.equal(pill, 1)
  assert.deepEqual(
    [start.party, start.money, start.inventory],
    [['li-xiaoyao', 'lin-yueru'], 4118, inventory(before)],
  )
  assert.deepEqual(end, { ...start, party: trio, inventory: other })
  assert.deepEqual(inventory(save), other)
  const { gs, world } = save
  if (game) {
    assert.deepEqual(
      [gs.dwCash, gs.wNumScene, gs.wNumMusic, gs.nightPalette, gs.partyMembers, gs.sceneLoading],
      [4118, 54, 55, false, [0, 1, 2], false],
    )
    assert.deepEqual(gs.party, { x: 1424, y: 600, facing: 'up' })
    assert.deepEqual(gs.camera, { x: 1264, y: 488 })
    const a = gs.allEventObjects,
      old = before.gs.allEventObjects
    assert.deepEqual([old[813].y, old[814].sState, old[815].sState], [600, 2, 2])
    assert.deepEqual(
      [
        gs.sceneOnEnterOverride[50],
        a[813].x,
        a[813].y,
        a[813].triggerLabel,
        a[814].sState,
        a[815].sState,
      ],
      [11110, 912, 632, 'L_10843', 0, 0],
    )
    assert.deepEqual(
      [
        a[904].sState,
        a[904].scriptedFrame,
        a[905].triggerLabel,
        a[905].autoLabel,
        a[908].triggerLabel,
        a[909].sState,
      ],
      [0, 1, 'L_10643', undefined, 'L_10647', 0],
    )
    assert.equal(a[696].triggerResume.ip, 9313)
    for (const id of [671, 687, 696, 757, 760, 790, 791, 792, 793, 794, 816])
      assert.deepEqual(a[id], old[id])
  } else {
    assert.deepEqual(save.position, {
      sceneId: 's053',
      pos: { col: 82, row: -7, height: 0 },
      facing: 'down',
    })
    assert.deepEqual(
      [world.money, world.ambience, world.audio.currentMusic, world.party.map((a) => a.id)],
      [4118, 'day', 'music.pal.055', trio],
    )
    const { behaviors, entityState: s, entityPos } = world.script
    const a = behaviors.entities
    const old = before.world.script
    assert.deepEqual(old.entityPos.s049.e813, { col: 66, row: 9, height: 0 })
    for (const id of ['e814', 'e815']) assert.equal(old.entityState.s049[id], undefined)
    assert.deepEqual(a.s049.e816, old.behaviors.entities.s049.e816)
    assert.equal(a.s053.e904.trigger.selection.value, 'c8-a962aeca50ea')
    assert.deepEqual(
      [
        s.s053.e904,
        a.s053.e905.auto.selection.kind,
        a.s053.e905.trigger.selection.value,
        a.s053.e908.trigger.selection.value,
      ],
      [0, 'disabled', 'c8-9c72a3fbf458', 'c8-d51e059934fe'],
    )
    assert.deepEqual(
      [
        behaviors.scenes.s049.onEnter.selection.value,
        entityPos.s049.e813,
        a.s049.e813.trigger.selection.value,
        s.s049.e814,
        s.s049.e815,
      ],
      ['c8-9d186873b205', { col: 68, row: 11, height: 0 }, 'c8-d175236a94ed', 0, 0],
    )
    assert.equal(a.s043.e696.trigger.cursor.at.stage, 'legacy-003')
    for (const scene of ['s041', 's042', 's043', 's047']) {
      assert.deepEqual(a[scene], before.world.script.behaviors.entities[scene])
      assert.deepEqual(s[scene], before.world.script.entityState[scene])
    }
  }
  for (const { final } of fresh ? [story, fresh] : [story]) {
    assert(final.control && final.routeReady && !final.routeDialogue)
    assert.deepEqual([final.scene, final.money], ['s053', 4118])
  }
  return { money: 4118, items: stock(save), party: trio }
}
