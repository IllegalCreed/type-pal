import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { inspectPhoenixPresentation } from './boss-entrances/compare-phoenix-presentation.mjs'
import { stagedCast } from './miao-forest-stage.mjs'
import { checkHolds, holdPlan } from './miao-holds.mjs'
import { partyOrigins } from './miao-pans.mjs'
import { runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { verifyStoryPartyMotion } from './story-motion-contract.mjs'
import { cameraAt, compact, hasInk, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { restoreMusicEvents } from './suzhou-recording.mjs'
import { member, pixel } from './suzhou-world-draws.mjs'

export function inView(q) {
  const lead = sprite(q)
  if (lead && same(cameraAt(lead.position), q.world.camera)) return true
  if (q.world.scene !== 's185') return false
  const [x, y] = q.world.camera
  // L26295 moves the camera right five times by two pixels, then
  // L26299 descends forty steps. L26305 cuts to the four figures above.
  return (
    (x === 832 && y === 512) ||
    (y === 384 && x >= 98 && x <= 106 && x % 2 === 0 && same(lead?.position, [256, 496])) ||
    (x === 106 && y >= 408 && y <= 1344 && (y - 384) % 24 === 0)
  )
}

function script(ctx, src, game) {
  const program = [['s185', 3115, 26192]]
  if (game) program.push(['s185', 3115, 26203])
  program.push(['s188', null, 26368])
  const runs = runOrder(ctx, program)
  checkProgram(ctx, src, runs, program)
  if (!game) verifyStoryPartyMotion(partyOrigins(ctx.story))
  const start = ctx.story.causes.filter(
    (c) =>
      c.runId === runs[0].runId &&
      c.phase === 'command' &&
      (game ? c.ip === 26202 : c.occurrence?.command?.kind === 'startBattle'),
  )
  assert.equal(start.length, 1)
  const holds = checkHolds(ctx, runs.at(-1), holdPlan(src, program.at(-1), 26592))
  return { launch: start[0], holds }
}

// Reuse the independent bridge from the single-battle tests. Its events
// and the chapter's submitted world frames only share their native clock.
function bridge(ctx, src, proof, fields, game, launch) {
  const { trigger, entry, won } = proof
  const native = (e) => ({ ...e, order: e.atMs })
  const worlds = fields.map((q) => ({
    kind: 'world-drawn',
    visible: true,
    scene: q.world.scene,
    order: q.atMs,
    atMs: q.atMs,
    actors: Object.fromEntries(q.cast.filter((a) => !member(a.id)).map((a) => [a.id, a])),
    camera: q.world.camera,
    leader: sprite(q)?.position ?? [],
    party: q.cast
      .filter((a) => member(a.id))
      .map((a) => ({
        id: a.id === 'party' ? 'li-xiaoyao' : a.id,
        spriteId: a.asset,
        world: a.position,
        frame: a.frame,
      })),
  }))
  const control = worlds.find((w) => w.scene === 's188')
  assert(control)
  const bounds = {
    trigger: native(trigger),
    launch: native(launch),
    entry: native(entry),
    won: native(won),
    control,
  }
  const draws = ctx.rows.map((q) => ({ scene: q.world?.scene, atMs: q.atMs, slots: q.slots }))
  const info = inspectPhoenixPresentation({
    events: ctx.recording.events
      .map(native)
      .concat(worlds)
      .sort((a, b) => a.order - b.order),
    draws,
    bounds,
    game,
    source: {
      locale: src.locale,
      successorTrack: 70,
      phoenix: {
        audition: 71,
        entrySprite: 521,
        pages: src.groups.filter((g) => g.scene === 's185'),
      },
    },
    spec: { scene: 's185', world: { handoff: { scene: 's188' } } },
  })
  assert.deepEqual(info.issues, [])
  return { reveal: control.atMs, cast: info.cast }
}

function score(ctx, ambient) {
  const { recording, r } = ctx
  const { requests, sounds } = bindBattleSounds(recording.events)
  for (const list of [requests, sounds])
    assert.deepEqual(
      list.filter((q) => !ambient.has(q.cue)).map((q) => q.asset),
      [71, 183, 263, 89],
    )
  const music = recording.events
    .filter((e) => e.kind.startsWith('music-'))
    .map((q) => [q.kind, q.track, q.context])
  assert.deepEqual(
    music,
    [
      ...restoreMusicEvents(r, 70),
      ['music-stop', 70],
      ['music-start', 42],
      ['music-start', 2],
      ['music-start', 70],
    ].map((e) => [...e, 'running']),
  )
}

// After the pan the falling actor is outside the camera but still persistent.
// Its last four steps still belong in the world state after the scene change.
function checkFall({ story, save }, game) {
  const commands = story.causes.filter((q) => q.phase === 'command' && q.scene === 's185')
  const operation = (q) => q.occurrence.command.command ?? q.occurrence.command
  const snap = commands.filter((q) => (game ? q.ip === 26305 : operation(q).kind === 'cameraSnap'))
  assert.equal(snap.length, 1)
  const end = commands.find(
    (q) => q.order > snap[0].order && (game ? q.ip === 26307 : operation(q).kind === 'dialog'),
  )
  assert(end)
  const shifts = story.events.filter(
    (q) =>
      q.scene === 's185' &&
      q.kind === 'actor' &&
      q.id === 'e3117' &&
      q.before &&
      !same(q.before.position, q.state.position),
  )
  const total = game ? 45 : 44
  assert.equal(shifts.length, total, 'falling actor movement count')
  // The fade has its own clock. Start at the resumed foreground wait,
  // then require one step per world tick before the next dialogue.
  const pause = commands.filter(
    (q) =>
      q.order > snap[0].order &&
      q.order < end.order &&
      (game ? q.ip === 26306 : q.runId === snap[0].runId && operation(q).kind === 'wait'),
  )
  assert.equal(pause.length, 1)
  assert(pause[0].order < shifts.at(-4).order)
  assert.deepEqual(
    shifts.slice(-4).map((q) => q.tick - pause[0].tick),
    [1, 2, 3, 4],
  )
  assert.equal(end.tick, shifts.at(-1).tick)
  let y = 536
  for (const [i, q] of shifts.entries()) {
    assert.deepEqual(pixel(q.before.position, game), [304, y])
    y += i === 0 && !game ? 50 : 25
    assert.deepEqual(pixel(q.state.position, game), [304, y])
    assert.equal(q.source, game ? 'commit:applyRawOpcode' : 'commit:e.pos')
    assert.equal(q.order > snap[0].order, i >= total - 4)
    assert(q.order < end.order)
  }
  const moves = commands.filter((q) =>
    game
      ? q.ip === 26362 && q.actor === 3117
      : operation(q).kind === 'nudgeEntity' && operation(q).target?.entity === 'e3117',
  )
  assert.equal(moves.length, total)
  const completed = game
    ? []
    : story.causes.filter((q) => q.phase === 'leaf-completed' && q.runId === snap[0].runId)
  for (const [i, q] of moves.entries()) {
    assert(q.order < shifts[i].order && shifts[i].order < (moves[i + 1] ?? end).order)
    const { frame, sprite, state, facing, visible } = shifts[i].state
    assert.deepEqual([frame, sprite, state, facing, visible], [6, 520, 1, 'down', true])
    if (game) {
      assert.equal(q.tick, shifts[i].tick)
      continue
    }
    // A foreground leaf can advance the world tick inside one render frame.
    // Bind the mutation to this exact leaf and its completion clock.
    assert.equal(q.runId, snap[0].runId)
    const until = completed.filter((c) => c.occurrence?.id === q.occurrence.id)
    assert.equal(until.length, 1)
    const finish = until[0]
    assert.deepEqual(finish.occurrence, q.occurrence)
    assert.deepEqual(finish.clock, q.clock)
    assert.equal(finish.tick, shifts[i].tick)
    assert(shifts[i].order < finish.order && finish.order < (moves[i + 1] ?? end).order)
  }
  if (game) {
    const actor = save.gs.allEventObjects[3117]
    assert.deepEqual(
      [actor.x, actor.y, actor.sState, actor.scriptedFrame, actor.autoCursor.ip],
      [304, y, 1, 6, 26363],
    )
  } else {
    const { entityState, entityPos } = save.world.script
    const { col, row, height } = entityPos.s185.e3117
    const { entities, automatic } = save.sceneRuntime.s185
    assert.deepEqual(
      [
        pixel([col, row, height], false),
        entityState.s185.e3117,
        entities.e3117.fixedFrame,
        automatic.e3117,
      ],
      [[304, y], 1, 6, undefined],
    )
  }
}

const pose = (a) => [a.id, a.asset, ...a.position, a.facing, a.frame]
const snapshot = (q) => [q.world.scene, ...q.world.camera, ...q.cast.map(pose)]
export function phoenixPerformance(ctx, src, proof, pages, ambient) {
  const game = ctx.r.engine === 'game'
  const { launch, holds } = script(ctx, src, game)
  checkFall(ctx, game)
  const fields = ctx.rows.filter((q) => q.lit)
  const details = bridge(ctx, src, proof, fields, game, launch)
  score(ctx, ambient)
  for (const q of fields) {
    assert(!q.backdropBlack && !q.cinematic && !q.effects.wave && !q.effects.shake)
    assert(inView(q))
  }
  const byDoor = fields.filter((q) => q.world.scene === 's188')
  const revealed = byDoor[0]
  const shown = byDoor.filter((q) => sprite(q)?.asset === 521)
  const gestures = compact(shown.map((q) => sprite(q).frame))
  const source = src.commands
    .slice(26369, 26480)
    .filter((q) => q.opcode === 21)
    .map((q) => q.operands[1])
  assert.deepEqual(gestures, source)
  if (ctx.fresh) {
    const read = ctx.reloaded.find((q) => q.lit)
    assert(!hasInk(read))
    assert.deepEqual(snapshot(read), snapshot(fields.at(-1)))
  }
  const castProof = stagedCast(ctx, src, fields, launch)
  // Compare the position in the two-frame cycle relative to the trigger.
  // Keep both the native frame changes and the absolute entry clock above.
  const relative = (row) =>
    snapshot(row).map((a) =>
      a[0] === 'e3126' ? a.with(5, a[5] ^ castProof.spider.triggerFrame) : a,
    )
  return {
    shared: {
      stage: compact(fields.map(relative)),
      cues: pages.map((p) => relative(ctx.rows.find((q) => q.id === p.frame))),
    },
    details: { ...details, holds, castProof },
    witnesses: [{ id: 'forest-floor', frame: revealed.id }],
  }
}
