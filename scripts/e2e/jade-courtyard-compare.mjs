import assert from 'node:assert/strict'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { courtyardCast, courtyardState, guideExit } from './jade-courtyard-cast.mjs'
import { courtyardMonk } from './jade-courtyard-monk.mjs'
import {
  COURTYARD_SCENES,
  HALL_BEATS,
  HALL_END,
  HALL_FRESH,
  HALL_LEGS,
  readCourtyardStart,
} from './jade-courtyard-route.mjs'
import { courtyardWalk } from './jade-courtyard-walk.mjs'
import { gateSource, inspectGate } from './jade-gate-compare.mjs'
import { JADE_END } from './jade-gate-route.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, cameraAt, sprite } from './story-world-frames.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { caveStage, caveTransfers, exposure, witness } from './suzhou-cave-stage.mjs'
import { checkSlotInk, checkTyping } from './suzhou-dialogue-ink.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

export const courtyardSource = () =>
  caveSource(COURTYARD_SCENES, [
    { scene: 's056', first: 11248, last: 11357, initialSlot: 'top' },
    { scene: 's056', first: 11358, last: 11360, initialSlot: 'top' },
    { scene: 's056', first: 11778, last: 11780, initialSlot: 'top' },
    { scene: 's058', first: 11237, last: 11247, initialSlot: 'top' },
    { scene: 's058', first: 11387, last: 11394, initialSlot: 'top' },
  ])
function dialogue({ r, rows, issue, steps }, { commands, groups: [timed, ...groups], locale }) {
  const game = r.engine === 'game'
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual(
    [keys.length, r.pages.length, groups.length, HALL_BEATS.length, r.battlePages],
    [25, 25, 25, 25, []],
  )
  const start = rows.findIndex((q) => q.slots.length)
  assert(start > 0)
  const end = rows.findIndex((q, i) => i > start && !q.slots.length)
  const shout = rows.slice(start, end)
  assert.equal(timed.rows[0].id, 'dlg.4105')
  for (const row of shout) {
    checkSlotInk(row, [timed], game)
    assert.deepEqual([row.world.camera, !!row.dialogueWait], [cameraAt([1376, 896]), false])
    assert(!row.marks.some((m) => m[0] === 'cursor'))
  }
  assert.deepEqual(shout.at(-1).slots[0].lines, ['哇～！'])
  assert.deepEqual(sprite(rows[end]).position, [1384, 876])
  const rest = rows.slice(end)
  const pages = inspectStoryDialogue(rest, r.pages, groups, commands, keys, r.engine, locale, issue)
  const first = checkTyping(rest, groups, keys, commands, game, [])
  const at = [
    [1440, 832],
    [1456, 824],
    [1632, 832],
    [912, 1320],
    [736, 1040],
  ]
  const pauses = [
    null,
    1,
    1,
    1,
    0,
    1,
    1,
    1,
    1,
    0,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    1,
    20,
    null,
    null,
    null,
    null,
    1,
    null,
  ]
  for (const [i, f] of first.entries()) {
    const key = groups[i].rows[0].id
    const visible = rest.filter((q) => q.id >= f.id && q.atMs < keys[i].atMs)
    assert(
      visible.some((q) => q.id === pages[i].frame),
      key,
    )
    if (r.profile === 'capture') assert(keys[i].atMs - r.markers.start.atMs >= HALL_BEATS[i] * 100)
    const position = at[i < 19 ? 0 : i === 19 ? 1 : i === 20 ? 2 : i < 24 ? 3 : 4]
    for (const row of visible) {
      assert(row.lit && !row.fading && !row.backdropBlack, key)
      assert.deepEqual(
        [row.world.scene, row.world.camera, sprite(row).position],
        [groups[i].scene, cameraAt(position), position],
        key,
      )
    }
    if (!i) continue
    const gap = rows.filter((q) => q.atMs >= keys[i - 1].atMs && q.id < f.id)
    if (!pauses[i] && pauses[i] !== null) {
      assert(
        gap.every((q) => q.slots.length && !q.fading),
        key,
      )
      continue
    }
    assert(
      gap.every((q) => !q.slots.length && !q.marks.length && !q.dialogueWait),
      key,
    )
    if (pauses[i] !== null)
      assert(gap.length && Math.abs(f.atMs - gap[0].atMs - pauses[i] * 100) < 50, key)
  }
  return { pages, shout }
}
export async function readCourtyardRecording(path, engine, source, findings) {
  return await readSuzhouRecording(path, engine, source, findings, {
    fragment: '042',
    entry: 'jade-courtyard',
    traceConfig: 'scripts/e2e/jade-courtyard.config.mts',
    start: JADE_END,
    end: HALL_END,
    startEvent: 'jade-gate-control',
    endEvent: 'outside-abbot-control',
    freshStep: HALL_FRESH,
    freshFacing: 'down',
    maps: { s056: 'map-069', s058: 'map-071' },
    readStart: readCourtyardStart,
    verifyStart: (e, t, b) => verifyTempleRestore(e, t, JSON.parse(b)),
    verifyWalk: courtyardWalk,
  })
}
export async function inspectCourtyard(path, engine, source, findings) {
  const ctx = await readCourtyardRecording(path, engine, source, findings)
  const { r } = ctx
  if (r.predecessor?.rebuilt) {
    const prior = await inspectGate(r.predecessor.report, engine, await gateSource(), findings)
    assert.equal(prior.side.originals[0].sha256, r.predecessor.reportSha256)
  }
  return inspectCourtyardEvidence(ctx, source)
}
export function inspectCourtyardEvidence(ctx, source) {
  const { r, story, fresh, rows, reloaded, steps, side } = ctx
  const game = r.engine === 'game'
  if (!game) {
    verifyWorldCadence(story)
    if (fresh) verifyWorldCadence(fresh)
  }
  const config = { ...source, game, report: r, story },
    sources = sceneActors(source.scenes)
  windows(
    rows,
    COURTYARD_SCENES.map((id) => [id, 'day']),
  )
  const ports = [[11230, fixedRoutePlan('game', HALL_LEGS[3]).steps.at(-1).to]]
  const { masked, fades } = caveTransfers(config, rows, COURTYARD_SCENES, ports)
  for (const q of [...rows, ...reloaded]) {
    exposure(q, game)
    if (!masked.has(q)) assert(q.lit && !q.fading && !q.backdropBlack, `dark frame ${q.id}`)
    if (q.lit) assert.equal(asset(q.effects.music), 10)
  }
  const exit = guideExit(story, game, source.commands)
  assert(exit.order > steps.walks[1][0].order)
  const enter = new Map(
    ['e942', 'e943'].map((id) => {
      const activation = story.events.find(
        (e) => e.kind === 'actor' && e.id === id && e.state?.visible && e.state.state === 2,
      )
      assert(activation.order > steps.walks[0].at(-1).order)
      return [id, activation.order]
    }),
  )
  const patrol = courtyardMonk(ctx, source)
  const active = (id, _row, pass) => {
    if (id === 'e939') return patrol.active(pass.order)
    if (id === 'e938') return false
    if (id === 'e942' || id === 'e943')
      return pass.order >= enter.get(id) && (id === 'e943' || pass.order < exit.order)
  }
  const stage = caveStage(
    config,
    story,
    COURTYARD_SCENES.map((id) => rows.filter((q) => q.painted && q.world?.scene === id)),
    sources,
    active,
  )
  if (fresh) caveStage(config, fresh, windows(reloaded, [['s058', 'day']]), sources, active)
  const { candles, shared } = courtyardCast(ctx, source, stage)
  const music = courtyardState(ctx)
  const { pages, shout } = dialogue(ctx, source)
  const witnesses = [
    witness(rows[0], r.markers.start, 'jade-gate-control'),
    { id: 'shout', frame: shout.at(-1).id },
    ...pages.map((p, i) => ({ id: `page-${i}`, frame: p.frame })),
    { id: 'hall', frame: fades[0].firstLight },
    witness(rows.at(-1), r.markers.end, 'outside-abbot-control'),
  ].sort((a, b) => a.frame - b.frame)
  return {
    shared: { ...shared, calls: steps.calls, steps: steps.steps },
    side: {
      ...side,
      battle: { pages: r.battlePages },
      music,
      candles,
      roadMonk: patrol.poses(stage.rooms[0]),
      pages,
      witnesses,
      steps: steps.steps,
      cast: { visible: stage.visible, fades, overlays: stage.overlays },
    },
  }
}
export async function compareCourtyard(game, reforge) {
  return compareSuzhouPair('042', game, reforge, await courtyardSource(), inspectCourtyard)
}
