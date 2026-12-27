import assert from 'node:assert/strict'
import { courtyardLight } from './baihe-prescription-draws.mjs'
import {
  absentAfterKing,
  absolutePose,
  followParty,
  restoredCorner,
} from './baihe-revisit-compare.mjs'
import { serviceAmbience } from './baihe-services-cast.mjs'
import { compareSide, inspectScene, readSide, sideSource } from './baihe-side-evidence.mjs'
import { rescue } from './guiyin-rescue.mjs'
import { assertStationaryReveal } from './stationary-reveal.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { blackoutWindows } from './suzhou-world-draws.mjs'

export const rescueSource = () => sideSource(rescue, [[10760, 10801]])
export const readRescueRecording = readSide
const placement = {
  origins: [
    [960, 624, 3],
    [416, 1264, 2],
    [1280, 880, 1],
  ],
  restoredPositions: [
    [1264, 664],
    [1312, 688],
    [1280, 688],
  ],
  rear: 1,
}
const hidden = new Set([
  ...absentAfterKing,
  ...Array.from({ length: 11 }, (_, i) => `e${887 + i}`),
  'e904',
  'e905',
  'e908',
  'e909',
  ...Array.from({ length: 8 }, (_, i) => `e${915 + i}`),
])
export function clinicPresence(id, after) {
  if (id === 'e906') return !after
  if (id === 'e907') return after
  if (id === 'e813') return !after
  if (hidden.has(id)) return false
}
export const clinicBackground = (ctx, source, views) =>
  serviceAmbience(ctx, source, views, new Set([...hidden, 'e813', 'e906', 'e907']), absolutePose)

// L10760 cuts to the standing doctor without changing scene, map or camera.
// Reject an actor swap on any visible submission, even a held fade sample.
function rescueCuts(config, rows, scenes, ports) {
  const { game, commands } = config
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 3)
  const { from, firstBlack, end, to } = cuts[2]
  const { masked, fades } = caveTransfers(config, rows.slice(0, from), scenes, ports)
  for (const [i, cut] of cuts.entries()) {
    const start = rows.findIndex(
      (q, k) =>
        k >= cut.firstBlack &&
        (i === 2 ? q.cast.some((a) => a.id === 'e907') : q.world?.scene === scenes[i + 1]),
    )
    assert(start >= cut.firstBlack && start <= cut.end + 1)
    assert(rows[cut.end + 1].atMs - rows[cut.firstBlack].atMs < 500)
    const ramp = rows.slice(start, cut.to + 2).map((q) => ({ ...q, image: q.backdropImage }))
    if (!game && i === 0) courtyardLight(ramp)
    else assertStationaryReveal(ramp, game)
  }
  assert.deepEqual(
    commands.slice(10760, 10766).map((c) => [c.opcode, ...c.operands]),
    [
      [80, 0, 0, 0],
      [73, 65535, 0, 0],
      [73, 908, 2, 0],
      [73, 814, 0, 0],
      [37, 935, 10805, 0],
      [37, 936, 10805, 0],
    ],
  )
  const before = rows[from - 1],
    full = rows[to + 1]
  const outMs = rows[firstBlack].atMs - rows[from].atMs,
    inMs = full.atMs - rows[end + 1].atMs
  assert(Math.abs(outMs - 600) < 100 && Math.abs(inMs - 600) < 100)
  for (let i = from - 1; i <= to; i++) {
    const q = rows[i],
      leaving = i < firstBlack
    if (i >= from && i <= to) masked.add(q)
    assert.deepEqual([q.slots, q.marks], [[], []])
    if (q.black) continue
    assert.deepEqual(
      [q.world.scene, q.world.camera, q.cast],
      ['s053', [1104, 552], leaving ? before.cast : full.cast],
    )
    if (!masked.has(q)) continue
    if (game) assert.equal(q.effects.paletteFade, leaving ? 'out' : 'in')
    else {
      const prev = rows[i - 1].effects.paletteFade,
        v = q.effects.paletteFade
      assert(
        leaving ? v > prev || (i === from && q.effects.held && prev === 0 && v === 0) : v < prev,
      )
    }
  }
  fades.push({
    from: rows[from].id,
    firstBlack: rows[firstBlack].id,
    firstLight: rows[end + 1].id,
    end: rows[to].id,
    outMs,
    inMs,
  })
  return { masked, fades }
}
export function verifyPleaState(save, game) {
  if (game) {
    const objs = save.gs.allEventObjects
    assert.deepEqual(
      [813, 906, 907].map((i) => objs[i].sState),
      [0, 0, 2],
    )
    assert.deepEqual(
      [934, 935].map((i) => objs[i].triggerLabel),
      ['L_10805', 'L_10805'],
    )
    assert.deepEqual(save.gs.partyMembers, [0, 1, 2])
  } else {
    const { entityState, behaviors } = save.world.script
    assert.deepEqual(
      [entityState.s049.e813, entityState.s053.e906, entityState.s053.e907],
      [0, 0, 2],
    )
    for (const id of ['e934', 'e935'])
      assert.deepEqual(behaviors.entities.s055[id].trigger.selection, {
        kind: 'use',
        value: 'legacy-001',
      })
    assert.deepEqual(
      save.world.party.map((p) => p.id),
      ['li-xiaoyao', 'zhao-linger', 'lin-yueru'],
    )
  }
}
function review(ctx, source, views) {
  const { story, r, original, save } = ctx,
    game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  if (game)
    assert.deepEqual(
      runs.map((c) => [c.actor, c.ip]),
      [
        [802, 9704],
        [885, 9768],
        [null, 10707],
        [906, 10760],
      ],
    )
  else
    assert.deepEqual(
      runs.map((c) => [c.author.entity, c.author.behavior, c.stage]),
      ['e802', 'e885', 'e906'].map((id) => [id, 'default', 'initial']),
    )
  assert.deepEqual(r.before, r.after)
  assert.equal(r.before.money, 12825)
  assert.deepEqual(stock(JSON.parse(original)), stock(save))
  verifyPleaState(save, game)
  const { formation, strides } = followParty(ctx, source, views, [[0], [1], [2]], placement)
  const ambience = clinicBackground(ctx, source, views)
  return { shared: { formation }, strides, ambience }
}
export function inspectRescueEvidence(ctx, source) {
  const cuts = blackoutWindows(ctx.rows)
  assert.equal(cuts.length, 3)
  const first = ctx.rows[cuts[2].end + 1].id
  const restoredReveal = (trace, pass) =>
    trace === ctx.fresh && ctx.r.engine === 'reforge'
      ? restoredCorner(trace, pass, rescue.end, placement.restoredPositions, 1)
      : undefined
  const checked = inspectScene(
    ctx,
    { ...source, restoredReveal },
    {
      inputs: [
        ['reach-doctor', 'ask e906'],
        ...Array(7).fill(['rescue-mengci', 'confirm the fully drawn story page']),
      ],
      lengths: ctx.fresh ? [41, 55, 27, 1] : [41, 55, 27],
      ports: [9704, 9768],
      contacts: [
        ['s049', 'e802', [95, -6, 0]],
        ['s052', 'e885', [79, 24, 0]],
        ['s053', 'e906', [81, 2, 0]],
      ],
      track: 55,
      chapterEntry: true,
      transitions: rescueCuts,
      active: (id, row, pass, i) => {
        const after = i > 0 || row.id >= first
        const state = clinicPresence(id, after)
        if (id === 'e813' && pass.scene === 's049')
          checkPose({ row, pass }, ctx.r.engine === 'game', id, [912, 632], 0, 0)
        if (pass.scene === 's053' && state && (id === 'e906' || id === 'e907'))
          checkPose({ row, pass }, ctx.r.engine === 'game', id, [1248, 656], 0, 0)
        return state
      },
      special: review,
    },
  )
  assert(checked.side.cast[0].visible.e906 > 0 && checked.side.cast[0].visible.e907 > 0)
  return checked
}
export async function compareRescue(game, reforge) {
  return compareSide(game, reforge, await rescueSource(), inspectRescueEvidence)
}
