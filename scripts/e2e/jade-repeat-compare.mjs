import { isDeepStrictEqual } from 'node:util'
import { formation } from './jade-gate-party.mjs'
import { walkEvents } from './suzhou-city-paths.mjs'
import { restoredStride } from './suzhou-party-clock.mjs'

const crew = ['party', 'party-member-1', 'party-member-2']
function trio(ctx, source, view, index) {
  const game = ctx.r.engine === 'game'
  const trace = index ? ctx.fresh : ctx.story
  const events = Map.groupBy(
    trace.events.filter((e) => e.kind === 'actor'),
    (e) => e.id,
  )
  const route = ctx.steps.walks[index]
  const launch = index ? 0 : 2
  const history = index
    ? [
        { pos: [960, 1584], dir: 0 },
        { pos: [944, 1592], dir: 0 },
      ]
    : [
        { pos: [1024, 1136], dir: 2 },
        { pos: [1040, 1128], dir: 2 },
      ]
  const first = index
    ? restoredStride(
        trace,
        game,
        trace.events.find((e) => e.order === route[0].order),
      ).lift
    : undefined
  let points = index
    ? [
        [944, 1592],
        [992, 1568],
        [992, 1584],
      ]
    : [
        [1040, 1128],
        [992, 1152],
        [1024, 1152],
      ]
  let dir = launch,
    rear = launch,
    i = 0
  const path = []
  for (const { row, pass } of view.rooms[0]) {
    if (route[i]?.order <= pass.order) {
      const step = route[i++]
      dir = directions.indexOf(step.key.slice(5).toLowerCase())
      history.push({ pos: pixel(step.to, game), dir })
      ;[points, rear] = formation(history, source.terrain[69], pass, game, events)
      path.push([points, dir, rear])
      if (index)
        assert.equal(sprite(row).frame % 3, first, 'fresh-context first foot on the native clock')
    }
    const foot = sprite(row).frame % 3
    assert.deepEqual(
      crew.map((id) => sprite(row, id)).map((a) => [a.asset, a.position, a.frame]),
      points.map((p, i) => [[2, 3, 7][i], p, (i ? rear : dir) * 3 + foot]),
      `trio at ${row.id}`,
    )
  }
  assert.equal(i, route.length)
  return path
}
function residue(ctx) {
  const game = ctx.r.engine === 'game'
  const previous = JSON.parse(ctx.original)
  const changed = (a, b) =>
    Object.keys({ ...a, ...b })
      .filter((k) => !isDeepStrictEqual(a[k], b[k]))
      .sort()
  if (game) {
    const { gs } = ctx.save
    const old = previous.gs
    const allowed = new Set([
      'party',
      'partyScriptedFrame',
      'camera',
      'npcs',
      'dialogHistory',
      'frameNum',
      'nowMs',
      'trail',
      'followerFrozenOffset',
      'allEventObjects',
      'walkingFrame',
    ])
    assert.deepEqual(
      changed(gs, old).filter((k) => !allowed.has(k)),
      [],
    )
    assert.deepEqual(
      changed(gs.allEventObjects, old.allEventObjects).filter((k) => k !== '940'),
      ['939'],
    )
    for (const actors of [gs.npcs, gs.allEventObjects]) {
      const a = actors.find((n) => n.id === 939)
      assert.deepEqual(
        [a.triggerResume.ip, a.autoCursor.ip, a.triggerMode, a.sState],
        [11802, 11765, 2, 2],
      )
      const zone = actors.find((n) => n.id === 940)
      assert.deepEqual([zone.sState, zone.spriteNum, zone.triggerLabel], [2, 0, 'L_11778'])
    }
  } else {
    const { world } = ctx.save
    assert.deepEqual(changed(world, previous.world), ['script'])
    const w = world.script,
      old = previous.world.script
    assert.deepEqual(changed(w, old), ['behaviors', 'entityPos'])
    assert.deepEqual(changed(w.entityPos.s056, old.entityPos.s056), ['e939'])
    assert.deepEqual(changed(w.behaviors.entities, old.behaviors.entities), ['s056'])
    const here = w.behaviors.entities.s056
    assert.deepEqual(
      changed(here, old.behaviors.entities.s056).filter((k) => k !== 'e940'),
      ['e939'],
    )
    assert.deepEqual(here.e939.trigger, old.behaviors.entities.s056.e939.trigger)
    assert.equal(here.e939.trigger.cursor.at.stage, 'legacy-002')
    assert.deepEqual(ctx.save.sceneRuntime.s056.entities.e939.motion.move.to, {
      col: 130,
      row: 68,
      height: 0,
    })
  }
  for (const t of [ctx.story, ctx.fresh]) {
    const { control, routeReady, routeDialogue, scene } = t.final
    assert.deepEqual([control, routeReady, routeDialogue, scene], [true, true, false, 's056'])
  }
}
function stageChecks(ctx, first, keys, views) {
  const { r, recording, rows, reloaded } = ctx
  const game = r.engine === 'game'
  const events = recording.events
  const tracks = events.filter((e) => e.kind.startsWith('music-'))
  assert.deepEqual(
    tracks.map((e) => [e.kind, e.track, e.context]),
    (game ? [4, -4, 10] : [10]).map((t) => [
      t < 0 ? 'music-stop' : 'music-start',
      Math.abs(t),
      'running',
    ]),
  )
  const firstMove = rows.find((q) => sprite(q).position[0] !== 1040)
  assert(tracks.at(-1).atMs < firstMove.atMs)
  assert.deepEqual(
    events.filter((e) => e.kind === 'cave-audio-gesture').map((e) => e.trusted),
    game ? [] : [true],
  )
  assert.deepEqual(
    events
      .filter((e) => e.kind === 'scene-route-trigger')
      .map((e) => [e.scene, e.owner, e.position]),
    [['s056', 'e939', [129, 70, 0]]],
  )
  assert(!events.some((e) => e.kind.startsWith('sfx-') || e.kind === 'prepared'))
  assert(reloaded.every((q) => !q.slots.length && !q.marks.length))
  for (const q of rows) {
    if (q.id < first[0].id || q.atMs >= keys[0].atMs) continue
    assert.deepEqual(
      [
        q.world.camera,
        sprite(q, 'e939').position,
        sprite(q, 'e939').frame,
        ...crew.map((id) => sprite(q, id).frame),
      ],
      [cameraAt([944, 1592]), [928, 1616], 6, 0, 0, 0],
    )
  }
  assert(rows.at(-1).slots.length === 0 && !rows.at(-1).marks.length)
  return views.map((v) => ({ visible: v.visible, overlays: v.overlays }))
}

import assert from 'node:assert/strict'
import { dormantGuide } from './jade-courtyard-cast.mjs'
import { checkRoadMonk } from './jade-gate-ambient.mjs'
import { REPEAT_END, REPEAT_LEG, REPEAT_STEP, repeatOptions } from './jade-repeat-route.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, cameraAt, sprite } from './story-world-frames.mjs'
import { caveSource } from './suzhou-cave-compare.mjs'
import { caveStage, exposure, witness } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { fieldBoundary, interactiveRuns, verifySuzhouWalk } from './suzhou-fixed-walk.mjs'
import { compareSuzhouPair, readSuzhouRecording } from './suzhou-recording.mjs'
import { directions, pixel, sceneActors, windows } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'

function verifyWalk(r, story, fresh) {
  const game = r.engine === 'game'
  const result = verifySuzhouWalk(
    r,
    story,
    fresh,
    [REPEAT_LEG],
    REPEAT_STEP,
    fieldBoundary(REPEAT_STEP, 'up'),
  )
  const steps = result.walks.map((w) => w.length)
  assert.deepEqual(steps, [68, 1])
  assert.deepEqual(
    interactiveRuns(story, game).map((c) =>
      game ? [c.scene, c.actor, c.ip] : [c.scene, c.author.entity, c.author.behavior],
    ),
    [game ? ['s056', 939, 11802] : ['s056', 'e939', 'default']],
  )
  if (game) {
    const calls = story.causes.filter((c) => c.phase === 'command' && c.channel === 'trigger')
    assert.deepEqual([...new Set(calls.map((c) => c.ip))], [11802, 11803, 11804])
    assert(calls.every((c) => c.actor === 939))
  } else {
    assert.equal(interactiveRuns(story, false)[0].stage, 'legacy-002')
    const calls = story.causes.filter(
      (c) => c.phase === 'command' && c.occurrence?.timing === 'interactive',
    )
    assert.deepEqual(
      calls.map((c) => c.occurrence.command.command.kind),
      [
        'takeEntity',
        'faceEntityToParty',
        'setEntityFrame',
        'dialog',
        'clearDialog',
        'releaseEntity',
      ],
    )
  }
  assert.deepEqual(interactiveRuns(fresh, game), [])
  const key = game ? 'Space' : 'Enter'
  assert.deepEqual(
    [...result.delivered.keys()].map((a) => [a.phase, a.key]),
    [['intercept-monk', key], ['monk-response', key], ...(game ? [['terminal-save', 'F5']] : [])],
  )
  return { ...result, steps }
}

export async function readRepeatEvidence(file, engine, source, findings) {
  const ctx = await readSuzhouRecording(file, engine, source, findings, {
    ...repeatOptions,
    entry: 'jade-repeat',
    end: REPEAT_END,
    freshStep: REPEAT_STEP,
    maps: { s056: 'map-069' },
    verifyWalk,
  })
  return ctx
}
async function inspectRepeat(file, engine, source, findings) {
  return inspectRepeatEvidence(await readRepeatEvidence(file, engine, source, findings), source)
}
export function inspectRepeatEvidence(ctx, source) {
  const { r, story, fresh, rows, reloaded, side, steps, issue } = ctx
  const engine = r.engine
  const game = engine === 'game'
  if (!game) for (const t of [story, fresh]) verifyWorldCadence(t)
  const views = [story, fresh].map((trace, i) => {
    const frames = i ? reloaded : rows
    dormantGuide(trace, frames, game)
    const stage = caveStage(
      { ...source, game, report: r, story: trace },
      trace,
      windows(frames, [['s056', 'day']]),
      sceneActors(source.scenes),
      (id) => (id === 'e938' ? false : undefined),
    )
    for (const q of frames) {
      exposure(q, game)
      assert(q.lit && !q.fading && !q.backdropBlack && !sprite(q, 'e938'), q.id)
      assert.equal(asset(q.effects.music), 10)
    }
    return stage
  })
  for (const trace of [story, fresh]) {
    // Include world commits after sealing the movie and before the actual save.
    // A stale commit can otherwise be mistaken for a later render projection.
    const commits = trace.events.filter(
      (e) =>
        e.kind === 'actor' &&
        e.id === 'e939' &&
        e.source === (game ? 'commit:npcWalkTo' : 'commit:meta.entity.pos'),
    )
    const delta = walkEvents(trace, 'e939')
    assert.deepEqual(
      delta.map((e) => e.order),
      commits.map((e) => e.order),
      'monk movement and commit identity',
    )
    for (const e of commits) {
      const [x, y] = pixel(e.state.position, game),
        [u, v] = pixel(e.before.position, game)
      assert.deepEqual([Math.abs(x - u), Math.abs(y - v)], [4, 2], 'L11760 slow step')
    }
  }
  const [monk, reloadedMonk] = views.map((v, i) =>
    checkRoadMonk(i ? fresh : story, game, source, v.rooms[0], i === 1, true),
  )
  assert.deepEqual(monk.stop.point, [928, 1616])
  assert(monk.steps - monk.stop.steps >= 4)
  const { groups, commands, locale } = source
  const keys = presses(r, steps.delivered, 'confirm the fully drawn story page')
  assert.deepEqual([r.pages.length, groups.length, keys.length, r.battlePages], [1, 1, 1, []])
  const pages = inspectStoryDialogue(rows, r.pages, groups, commands, keys, engine, locale, issue)
  const first = checkTyping(rows, groups, keys, commands, game, [])
  assert.equal(first.length, 1)
  const formation = views.map((v, i) => trio(ctx, source, v, i))
  const cast = stageChecks(ctx, first, keys, views)
  residue(ctx)
  const witnesses = [
    witness(rows[0], r.markers.start, 'jade-gate-control'),
    { id: `page-${pages[0].ids[0]}`, frame: pages[0].frame },
    witness(rows.at(-1), r.markers.end, 'repeat-monk-control'),
  ]
  return {
    shared: { steps: steps.steps, formation },
    side: {
      ...side,
      battle: { pages: r.battlePages },
      cast,
      monk,
      reloadedMonk,
      steps: steps.steps,
      pages,
      witnesses,
    },
  }
}
export async function compareJadeRepeat(game, reforge) {
  return compareSuzhouPair(
    repeatOptions.fragment,
    game,
    reforge,
    await caveSource(['s056'], [{ scene: 's056', first: 11802, last: 11804, initialSlot: 'top' }]),
    inspectRepeat,
  )
}
