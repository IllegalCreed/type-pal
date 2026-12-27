import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { asset, foot, hasInk, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { changeRows, compact, leader } from './suzhou-world-draws.mjs'
import { actorDraws, partyAt, wellBoundary } from './yangzhou-field-cast.mjs'
import { caseHandoff, mansionDay } from './yangzhou-mansion-compare.mjs'
import { passage } from './yangzhou-passage.mjs'
import { scored } from './yangzhou-pursuit-compare.mjs'

function screen(ctx, source) {
  const { r, rows } = ctx
  assert.equal(source.commands[14640].opcode, 0x73)
  const layer = rows.filter((q) => q.effects.dither != null)
  assert(layer.length)
  const head = layer[0],
    game = r.engine === 'game'
  // This is a scene-entry reveal. It owns the new scene before the
  // foreground runner starts, so an explicit dither command cannot own it.
  const tail = game ? layer.at(-1) : rows.find((q) => q.id === layer.at(-1).id + 1)
  if (!game) {
    const scene = JSON.parse(readFileSync('projects/pal/content/scenes/s090.json', 'utf8'))
    const hooks = scene.hooks.onEnter
    const { flow } = hooks.variants[hooks.initial]
    assert.deepEqual(flow.stages.find((q) => q.id === flow.initial).entry, {
      prepare: [{ kind: 'playSound', asset: 'sound.pal.134' }],
      reveal: { kind: 'dither', ms: 720, source: 'previousPresentedFrame' },
    })
    assert(tail.painted && tail.lit && !tail.fading && !hasInk(tail))
    assert.deepEqual([tail.world, tail.effects.dither], [head.world, null])
  }
  assert.notEqual(head.pixels, head.backdrop)
  assert.equal(tail.pixels, head.backdrop)
  assert(new Set(layer.map((q) => q.pixels)).size > 2, 'no intermediate switch paints')
  assert.equal(head.id + layer.length - 1, layer.at(-1).id)
  assert.equal(head.effects.dither, 0)
  if (game) assert(tail.effects.dither >= 69 && tail.effects.dither <= 72)
  assert(Math.abs(tail.atMs - head.atMs - 720) < 85)
  const before = rows.find((q) => q.id === head.id - 1)
  assert.deepEqual(
    [before.world.scene, leader(before).position, sprite(before, 'e1660').frame],
    ['s089', foot([102, 36]), 1],
  )
  for (const [i, q] of layer.entries()) {
    assert(q.lit && !q.fading && !q.backdropBlack && !hasInk(q))
    assert.deepEqual(
      [q.world.scene, q.world.camera, leader(q).position],
      ['s090', before.world.camera, leader(before).position],
    )
    assert.equal(q.backdrop, head.backdrop)
    assert(Math.abs(q.atMs - head.atMs - q.effects.dither * 10) < (game ? 85 : 40))
    if (i) {
      assert(q.effects.dither >= layer[i - 1].effects.dither)
      assert(q.atMs - layer[i - 1].atMs < 100)
    }
    if (game) assert.equal(q.effects.caller, 14640)
  }
  return new Set(layer)
}
function transitions(config, rows, scenes, ports) {
  const cut = rows.findIndex((q) => q.world?.scene === 's090')
  assert(cut > 0)
  const first = caveTransfers(config, rows.slice(0, cut), scenes.slice(0, 2), [ports[0]])
  // L14636 keeps the last picture of the opened switch during map IO.
  // It is a single submitted copy on Game, immediately before dither 0.
  const [opened, hold, firstDraw] = rows.slice(cut - 2, cut + 1)
  if (config.game && hold.effects.held) {
    assert(opened.lit && !hold.black && hold.effects.paletteFade == null && !hasInk(hold))
    assert.deepEqual(
      [hold.world, hold.pixels, hold.cast],
      [opened.world, opened.pixels, opened.cast],
    )
    assert(hold.atMs - opened.atMs < 135 && firstDraw.atMs - hold.atMs < 135)
    first.masked.add(hold)
  }
  assert.equal(firstDraw.pixels, hold.pixels, 'dither lost the open switch')
  const second = caveTransfers(config, rows.slice(cut), scenes.slice(-2), [ports[1]])
  return {
    masked: new Set([...first.masked, ...second.masked]),
    fades: [...first.fades, ...second.fades],
  }
}

function active(id) {
  const n = Number(id.slice(1))
  if ([1690, 1649].includes(n) || (n >= 1650 && n <= 1658)) return false
  if ([1593, 1598, 1692, 1694, 1695].includes(n) || (n >= 1707 && n <= 1710)) return true
  return mansionDay(id)
}
function fall(ctx, _source, views, _actors, pages) {
  const game = ctx.r.engine === 'game'
  const calls = interactiveRuns(ctx.story, game)
  assert.deepEqual(
    calls.map((c) => (game ? c.ip : c.author?.entity)),
    game
      ? [13087, 14632, 14639, 14647, 15374, 14651]
      : ['e1578', 'e1660', undefined, 'e1663', undefined, 'e1691'],
  )
  const { sounds, requests } = bindBattleSounds(ctx.recording.events)
  assert.equal(requests.length, 2)
  assert(Math.abs(sounds[0].atMs - ctx.rows.find((q) => q.effects.dither === 0).atMs) < 110)
  assert.deepEqual(
    sounds.map((q) => q.asset),
    [134, 93],
  )
  const kit = caseHandoff(
    ctx,
    ['li-xiaoyao'],
    ['li-xiaoyao'],
    [1707, 1708, 1709, 1710].map((n) => ['s092', n, 2]),
  )
  const [street, house, opened, well] = views[0].rooms
  const panel = actorDraws(house, 'e1660')
  assert.deepEqual(
    panel.map((q) => q[3]),
    [0, 1],
  )
  assert.equal(leader(opened.find((q) => q.row.id === pages[0].frame).row).facing, 'left')
  const focus = well.map((q) => q.row).filter((r) => asset(leader(r).asset) === 193)
  // L14653 nudges after the first explicit gesture. That movement
  // advances the live stride. L14656/59/62 set the remaining gestures
  // after their nudges, so only the first pose depends on the approach.
  const approach = compact(
    well.filter(({ row }) => row.id < focus[0].id),
    ({ row }) => [...leader(row).position, leader(row).frame],
  )
  const swing = approach.at(-2)[2]
  assert(swing === 10 || swing === 11)
  assert.deepEqual(approach.slice(-3), [
    [672, 1440, 9],
    [688, 1448, swing],
    [704, 1456, 9],
  ])
  const moments = changeRows(focus, (q) => [leader(q).position, leader(q).frame])
  assert.deepEqual(
    moments.map((q) => [...leader(q).position, leader(q).frame]),
    [
      [720, 1464, swing === 10 ? 2 : 1],
      [720, 1472, 1],
      [720, 1488, 1],
      [720, 1512, 2],
    ],
  )
  for (let i = 1; i < 4; i++) assert(Math.abs(moments[i].atMs - moments[i - 1].atMs - 100) < 80)
  assert(Math.abs(sounds[1].atMs - moments[3].atMs - 100) < 85)
  const up = well.find(({ row }) => row.id > focus.at(-1).id).row
  assert.deepEqual(partyAt(up, [2]), [[720, 1512, 'down']])
  assert(Math.abs(up.atMs - moments[3].atMs - 600) < 80)
  const team = [street, house, opened, well, ...(ctx.fresh ? [views[1].rooms[0]] : [])].map(
    (room) => compact(room, ({ row }) => partyAt(row, [leader(row).asset === 193 ? 193 : 2])),
  )
  return { shared: { team, kit, panel }, landing: moments.map((q) => q.id), stand: up.id }
}
export function inspectPassage(ctx, source) {
  return inspectScene(ctx, source, {
    inputs: [['secret-door', 'confirm the fully drawn story page']],
    lengths: [109, 15, 10, 12, ...(ctx.fresh ? [1] : [])],
    contacts: [
      ['s084', 'e1578', [63, -8, 0]],
      ['s089', 'e1660', [102, 36, 0]],
      ['s090', 'e1663', [94, 34, 0]],
      ['s092', 'e1691', [113, 69, 0]],
    ],
    ...scored(ctx, [54, 81]),
    ports: [13087, 14647],
    transferLegs: [0, 2],
    transitions,
    dissolve: screen,
    active,
    special: fall,
  })
}
export async function comparePassage(g, r) {
  return compareSide(
    g,
    r,
    await sideSource({ ...passage, projectEntryFrames: wellBoundary }, [[14639, 14645, 's090']]),
    inspectPassage,
  )
}
