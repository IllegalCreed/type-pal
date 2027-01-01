import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkPassageChase } from './baihe-passage-hunt.mjs'
import { stripGame } from './baihe-pool-clocks.mjs'
import { batches, tombRank, tombSidestep } from './baihe-tomb-chase.mjs'
import { sha256 } from './browser-journey.mjs'
import { guidePose } from './guiyin-guide-cast.mjs'
import { clinicBackground } from './guiyin-rescue-compare.mjs'
import { fixedMountain, fixedMountainClocks } from './mountain-static.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { verifyStreetReceipts } from './suzhou-street-receipts.mjs'

const period = new Map([
  [77, 4],
  [78, 4],
  [300, 5],
  [402, 2],
  [617, 11],
  [618, 11],
  [619, 8],
])
// The mountain water holds each image for two ticks. Its first image
// straddles the loop edge, so its action has six steps for five images.
function authoredStrip(scene, actor, ctx) {
  const { definitions, sprites } = ctx
  const entity = definitions[scene].entities.find((e) => e.id === ctx.id)
  const binding = entity.pages.find((p) => p.id === entity.initialPage).animation
  const sprite = sprites.find((a) => a.id === binding.sprite)
  const frames = period.get(actor.spriteNum)
  const water = actor.autoLabel === 'L_35624'
  const expected = Array.from({ length: frames + Number(water) }, (_, i) => ({
    frame: i % frames,
    durationMs: water && i > 0 && i < frames ? 200 : 100,
  }))
  assert.deepEqual(sprite.poses[binding.action].steps, expected)
  assert.equal(binding.sprite, `sprite-${String(actor.spriteNum)}`)
  assert.equal(binding.loop, true)
  // The incoming field is already visible while its world clock is frozen.
  const origin = water ? 0 : actor.currentFrameNum
  assert(origin >= 0 && origin < frames)
  assert.equal(binding.startAtMs ?? 0, origin * 100, `${ctx.id} initial strip`)
  return { origin, binding, expected }
}
function actionFrame(saved, updates, { origin, binding, expected }) {
  let frame = saved?.stepIndex ?? origin
  let elapsed = saved?.elapsedInStepMs ?? 0
  let i = 0
  return (pass) => {
    while (updates[i]?.begin.order < pass.order) {
      const { begin, end } = updates[i++]
      assert(end.order < pass.order && !end.state.finished)
      assert.deepEqual(begin.state.binding, binding)
      assert.equal(begin.state.stepIndex, frame)
      assert(Math.abs(begin.state.elapsedInStepMs - elapsed) < 1e-6)
      elapsed += begin.dtMs
      const duration = expected[frame].durationMs
      if (end.state.stepIndex !== frame) {
        frame = (frame + 1) % expected.length
        elapsed -= duration
      }
      assert.equal(end.state.stepIndex, frame)
      assert(elapsed >= -1e-6 && elapsed <= expected[frame].durationMs + 1e-6)
      assert(Math.abs(end.state.elapsedInStepMs - elapsed) < 1e-6)
    }
    return expected[frame].frame
  }
}

export function sceneryAction(scene, actor, config, saved, advances) {
  return actionFrame(saved, advances.get(config.id) ?? [], authoredStrip(scene, actor, config))
}

export function sceneryFrames(config, visits, trace, sources, sprites, active) {
  const { game, commands } = config
  const entry = suzhouEntry(trace, game).payload
  const advances = game ? null : verifyStreetReceipts(trace)
  const clocks = new Map(),
    totals = {}
  for (const room of visits) {
    const scene = room[0].pass.scene
    const records = trace.causes.filter((c) => c.scene === scene)
    const ticks = records.filter((c) => c.phase === 'auto-batch-start').map((c) => c.tick)
    const calls = Map.groupBy(
      records.filter((q) => q.phase === 'auto-step'),
      (q) => q.actor,
    )
    for (const [id, a] of sources.get(scene)) {
      if (!active(id, room[0].row) || commands[Number(a.autoLabel?.slice(2))]?.opcode === 76)
        continue
      let frame = clocks.get(id)
      if (!frame) {
        if (!a.autoLabel) frame = () => a.currentFrameNum + a.direction * a.nSpriteFrames
        else {
          const n = period.get(a.spriteNum)
          assert(n && ['L_35624', 'L_35627'].includes(a.autoLabel), id)
          if (game) {
            const first = entry.gs.allEventObjects[a.id]
            assert.equal(first.nSpriteFramesAuto ?? n, n)
            frame = stripGame(a, first, calls.get(a.id) ?? [], ticks, commands, n)
          } else {
            const saved = entry.sceneRuntime[scene]?.actions?.find((q) => q.entity === id)?.base
            frame = sceneryAction(scene, a, { ...config, id, sprites }, saved, advances)
          }
        }
        clocks.set(id, frame)
      }
      for (const view of room) {
        const local = frame(view.pass)
        if (!active(id, view.row)) continue
        if (checkPose(view, game, id, [a.x, a.y], a.direction, local)) {
          if (a.autoLabel) config.onStripPose?.(view.row.id, id, local)
          totals[id] ??= { count: 0, changes: 0 }
          const total = totals[id]
          if (total.last !== undefined && total.last !== local) total.changes++
          total.last = local
          total.count++
        }
      }
    }
  }
  return totals
}

export function hikeSprites(ctx) {
  const file = 'projects/pal/content/sprites.json'
  const bytes = readFileSync(file)
  assert.equal(sha256(bytes), ctx.r.hashes[file])
  return JSON.parse(bytes)
}

export function trailCast(ctx, source, stage) {
  const { config, sources, rooms, restored, fights, alive } = stage
  const { game } = config
  const sprites = hikeSprites(ctx)
  const result = []
  const strips = new Set(
    [...sources.values()].flatMap((area) =>
      [...area].filter(([, a]) => period.has(a.spriteNum)).map(([id]) => id),
    ),
  )
  const village = new Set(['s053', 's052', 's049'])
  const clinic = rooms.filter((room) => village.has(room[0].pass.scene))
  if (clinic.length)
    result.push({
      village: clinicBackground(
        ctx,
        {
          ...source,
          scenes: Object.fromEntries([...village].map((scene) => [scene, source.scenes[scene]])),
        },
        [{ rooms: clinic }],
      ),
    })
  for (const [trace, visits, battles] of [
    [ctx.story, rooms.filter((room) => !clinic.includes(room)), fights],
    [ctx.fresh, restored, []],
  ]) {
    if (!trace) continue
    const states = Map.groupBy(
      trace.events.filter((e) => e.kind === 'actor'),
      (e) => e.id,
    )
    const scriptTicks = game ? batches(trace, true) : caveBeats(trace, false, battles)
    const city = visits.filter((room) => room[0].pass.scene === 's083')
    const guide = city.length ? guidePose(ctx, source, trace, city) : undefined
    const fieldActor = (id, row) => id !== 'e1572' && alive(id, row)
    const stationary = new Set()
    if (source.spec?.fights?.mountain) {
      for (const area of sources.values()) {
        for (const [id, actor] of area) {
          if (id === 'e1884' || fixedMountain(actor)) stationary.add(id)
        }
      }
    }
    const pursuers = checkPassageChase(
      {
        ...config,
        trace,
        fights: battles,
        scriptTicks,
        scriptedObjects: true,
        stationary,
        detour: game ? undefined : tombSidestep,
        rank: game ? undefined : tombRank,
        passable: (id, row) => states.get(id)?.findLast((e) => e.atMs <= row.atMs)?.state.state < 2,
      },
      visits,
      sources,
      (id, row) => !strips.has(id) && fieldActor(id, row),
    )
    const scenery = sceneryFrames(
      config,
      visits,
      trace,
      sources,
      sprites,
      (id, row) => !stationary.has(id) && fieldActor(id, row),
    )
    if (stationary.size)
      Object.assign(
        scenery,
        fixedMountainClocks(config, visits, trace, sources, fieldActor, battles),
      )
    result.push({ pursuers, scenery, guide })
  }
  return result
}
