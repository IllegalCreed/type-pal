import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { compact, hasInk, sprite } from './story-world-frames.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { pixel, renderPasses } from './suzhou-world-draws.mjs'

const spider = 'e3126'
const visitor = 'e3156'
const ledge = [832, 512]
const screens = ['40,348', '40,356', '48,360', '56,364', '64,368', '72,372']

// The spider on the lower edge was already walking off screen before
// L26192. Reconstruct the phase at that trigger from the incoming save
// and free world updates. Never fit an offset to the first visible pose.
function spiderClock(ctx, launch, op) {
  const game = ctx.r.engine === 'game'
  const story = ctx.story
  const save = JSON.parse(ctx.original)
  const start = game
    ? save.gs.allEventObjects[3126].scriptedFrame
    : save.sceneRuntime.s185.entities[spider].motion.gait.phase
  assert(Number.isInteger(start) && start >= 0)
  if (game) assert(start < 2)
  else assert.equal(save.sceneRuntime.s185.entities[spider].motion.gait.source, 'hostile')
  const first = story.causes.find((c) => c.runId === launch.runId && c.phase === 'command')
  if (game) assert.equal(first.ip, 26192)
  else
    assert.deepEqual(first.occurrence.command.command, {
      kind: 'setEntityState',
      state: 0,
      target: { scene: 's185', entity: 'e3115' },
    })
  const updates = game
    ? story.causes.filter((e) => e.phase === 'auto-step' && e.actor === 3126)
    : story.events.filter(
        (e) =>
          e.kind === 'actor' &&
          e.id === spider &&
          ['before:render', 'commit:refreshRuntimeProjection'].includes(e.source),
      )
  const beats = caveBeats(story, game, []).get(first.sceneVisit)
  const free = beats.filter((e) => e.order < first.order)
  assert.deepEqual(
    updates.filter((e) => e.order < first.order).map((e) => e.tick),
    free.map((e) => e.tick),
  )
  // A script call and the ordinary update can dispatch separate Game
  // batches on one tick. Both spend a gait step.
  const clocks = new Map(
    story.causes
      .filter(
        (c) =>
          c.sceneVisit === first.sceneVisit &&
          (game
            ? c.phase === 'auto-batch-start'
            : c.phase === 'cadence' && !c.frozen && c.after.tick === c.before.tick + 1),
      )
      .map((c) => [game ? c.batchId : c.after.tick, c]),
  )
  if (game) assert.equal(clocks.size, updates.length)
  let last = -1
  for (const [i, e] of updates.entries()) {
    const c = clocks.get(game ? e.batchId : e.tick)
    assert(c && c.order >= last && e.order > c.order && e.sceneVisit === first.sceneVisit)
    if (c.order === last) {
      // Each immediate one-frame pan is also a background step. It can
      // share the last cadence tick, but must have its own intervening call.
      assert(!game && e.source === 'before:render')
      const beat = i - free.length
      assert((beat >= 128 && beat < 133) || (beat >= 136 && beat < 176))
      const pan = story.causes.findLast((q) => q.phase === 'command' && q.order < e.order)
      assert(pan.order > updates[i - 1].order && pan.tick === e.tick)
      assert.deepEqual(pan.occurrence.command.command, {
        kind: 'cameraPan',
        dx: beat < 133 ? 2 : 0,
        dy: beat < 133 ? 0 : 24,
        frames: 1,
        startImmediately: true,
      })
    }
    assert.equal(e.tick, game ? c.tick : c.after.tick)
    last = c.order
    const phase = start + i
    if (game) {
      assert.deepEqual([e.occurrence.ip, e.occurrence.command, e.batchId], [41121, op, c.batchId])
      for (const [a, value] of [
        [e.before, phase],
        [e.after, phase + 1],
      ])
        assert.deepEqual([a.position, a.facing, a.frame], [[64, 560], 'down', value % 2])
    } else {
      const { position, facing, frameDebug: f } = e.state
      assert.deepEqual(
        [pixel(position, false), facing, f.gait, f.gaitOwner.source, f.lastMovedWorldTick],
        [[64, 560], 'down', phase + 1, 'hostile', e.tick],
      )
    }
  }
  // The engines schedule different numbers of background updates during
  // scripted walks. Both counts, including those out of view, are fixed.
  assert.equal(updates.length - free.length, game ? 215 : 178)
  return { updates, start, free: free.length, triggerFrame: (start + free.length) % 2 }
}

// A stationary hostile can be seen only at the lower edge of six
// consecutive camera positions. It has its own gait on the world clock.
// Dialogue suspends the gait. Do not infer its frames from party motion.
export function spiderDraws(ctx, source, fields, launch) {
  const def = source.definitions.s185.entities.find((e) => e.id === spider)
  const original = source.scenes.s185.eventObjects.find((e) => e.id === 3126)
  assert.deepEqual(
    [original.x, original.y, original.nSpriteFrames, original.autoLabel, def.hostile.chase],
    [64, 560, 2, 'L_41121', { range: 6, speed: 2 }],
  )
  const op = source.commands[41121]
  assert.deepEqual([op.opcode, op.operands], [76, [6, 2, 0]])
  const passAt = renderPasses(ctx.story),
    game = ctx.r.engine === 'game'
  const changes = [],
    sight = [],
    { updates, start, free, triggerFrame } = spiderClock(ctx, launch, op)
  let prior
  for (const row of fields) {
    const a = sprite(row, spider)
    const key = row.world.camera.join()
    if (row.world.scene !== 's185' || !screens.includes(key)) {
      assert(!a)
      continue
    }
    const pass = passAt(row)
    const native = pass.actors.get(spider)
    assert(a && native, `spider missing on frame ${row.id}`)
    assert.deepEqual(
      [a.asset, a.position, a.rect, a.facing, a.frame],
      [488, [64, 560], [49, 543, 30, 24], 'down', native.frame],
    )
    assert(a.frame === 0 || a.frame === 1)
    const count = updates.findLastIndex((e) => e.order < pass.order) + 1
    assert.equal(a.frame, (start + count) % 2, `spider gait at paint ${row.id}`)
    if (!prior || a.frame !== sprite(prior, spider).frame)
      assert.equal(
        count - free,
        (game ? 148 : 114) + changes.length,
        `spider beat at paint ${row.id}`,
      )
    if (prior && hasInk(row) && hasInk(prior))
      assert.equal(a.frame, sprite(prior, spider).frame, 'reading pose moved')
    if (!prior || a.frame !== sprite(prior, spider).frame)
      changes.push([row.id, pass.tick, a.frame])
    sight.push(key)
    prior = row
  }
  assert.deepEqual(compact(sight), screens)
  assert.equal(changes.length, 12, 'missing spider beats between walks and prompts')
  return { changes, start, free, triggerFrame }
}

// L26221 and L26223 turn the party while Anu is still moving.
// Their individual paths cannot tell which of Anu's poses the
// leader saw at the instant of either turn.
function pairedTurns(forest, source) {
  assert.deepEqual(
    [26221, 26222, 26223].map((i) => source.commands[i]).map((q) => [q.opcode, ...q.operands]),
    [
      [21, 1, 0, 0],
      [9, 8, 0, 0],
      [21, 0, 0, 0],
    ],
  )
  const poses = compact(
    forest.flatMap((q) => {
      const anu = sprite(q, 'e3113'),
        hero = sprite(q)
      if (!anu || !hero || !same(hero.position, [320, 272])) return []
      return [[...anu.position, anu.frame, hero.facing, hero.frame]]
    }),
  )
  const begin = poses.findIndex((p) => same(p.slice(0, 3), [279, 238, 9]))
  assert(begin >= 0)
  const aligned = poses.slice(begin, begin + 10)
  const anuPath = [
    [279, 238, 9],
    [279, 238, 10],
    [279, 238, 11],
    [291, 244, 12],
    [303, 250, 13],
    [315, 256, 14],
    [303, 262, 23],
    [291, 268, 24],
    [279, 274, 25],
    [267, 280, 26],
  ]
  assert.deepEqual(
    aligned,
    anuPath.map((a, i) => (i === 0 || i === 9 ? [...a, 'down', 0] : [...a, 'left', 3])),
    'Anu and leader missed their joint turn',
  )
  return aligned
}

export function stagedCast(ctx, source, fields, launch) {
  const forest = fields.filter((q) => q.world.scene === 's185')
  const waking = fields.filter((q) => q.world.scene === 's188')
  assert.deepEqual(
    [...forest, ...waking].map((q) => q.id),
    fields.map((q) => q.id),
  )
  const pan = compact(forest.map((q) => q.world.camera))
  assert.deepEqual(pan.slice(-46), [
    ...Array.from({ length: 5 }, (_, i) => [98 + 2 * i, 384]),
    ...Array.from({ length: 40 }, (_, i) => [106, 408 + 24 * i]),
    ledge,
  ])
  assert.deepEqual(source.commands[26189].operands, [65535, 65528, 2])
  const departure = compact(
    forest
      .map((q) => sprite(q, 'e3116'))
      .filter((a) => a && a.position[1] >= 240)
      .map((a) => [...a.position, a.frame]),
  )
  assert.deepEqual(
    departure,
    Array.from({ length: 21 }, (_, i) => [256 - 8 * i, 240 + 2 * i, i % 4]),
  )
  const guest = compact(
    waking.map((q) => {
      const a = sprite(q, visitor)
      return a ? [a.asset, ...a.position, a.facing, a.frame] : null
    }),
  )
  assert.deepEqual(guest, [
    null,
    [5, 576, 1424, 'right', 9],
    [5, 576, 1424, 'up', 6],
    [5, 576, 1424, 'down', 0],
    null,
  ])
  return {
    guest,
    departure,
    spider: spiderDraws(ctx, source, fields, launch),
    turns: pairedTurns(forest, source),
  }
}
