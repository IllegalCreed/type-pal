import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { fieldClock, surroundings } from './suzhou-gate-clock.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { pixel } from './suzhou-world-draws.mjs'

const scene = 's048'
const girls = ['e790', 'e791', 'e792', 'e793', 'e794']
const point = (a, n) => [a.x - 4 * n, a.y + 2 * n]
const actorPose = (a, n) => [point(a, n), n ? 0 : a.direction, n ? cycle[n % 4] : a.direction * 3]
const leaf = (c) => c.occurrence?.command?.command
// L_10728 supplies 30 world updates. L_10729 runs the PAL_SceneFade
// loop for i = 63, 59, ..., 3. Each iteration calls PAL_GameUpdate once.
const steps = 30 + 64 / 4

export function gateChanges({ story, commands }) {
  const op = script(commands)
  assert.deepEqual(
    [op(10728, 9)[0], op(10729, 0x93)[0]],
    [30, -4],
    'forest departure lead and fade',
  )
  const ids = girls.map((_, i) => {
    const [actor, state] = op(10730 + i, 0x49)
    assert.equal(state, 0)
    return `e${actor - 1}`
  })
  assert.deepEqual(ids, girls)
  const changes = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      girls.includes(e.id) &&
      e.before &&
      e.before.visible !== e.state.visible,
  )
  assert.deepEqual(
    changes.map((e) => e.id),
    ids,
    'forest departures',
  )
  for (const e of changes)
    assert(
      e.before.visible && e.state.state === 0 && e.tick === changes[0].tick,
      'split forest exit',
    )
  return new Map(changes.map((e) => [e.id, e]))
}

// L_36219 consumes a beat before L_36220. The back edge at L_36221
// also consumes a beat. Neither path is allowed to advance in dialogue.
function schedule(commands, actor) {
  assert.equal(actor.nSpriteFrames, 3)
  const entry = Number(actor.autoLabel.slice(2))
  assert(entry === 36220 || entry === 36219)
  assert(commands[36219].advance && commands[36221].resetTo === 36220)
  script(commands)(36220, 11)
  const ticks = []
  for (let i = 1 + (36220 - entry); i <= steps; i += 2) ticks.push(i)
  return ticks
}

function automatic(config, actor, ticks, change) {
  const { story } = config
  const start = story.causes.findLast((c) => c.phase === 'command' && c.ip === 10728)
  const { updates, batches } = fieldClock(config, story, actor, change.order)
  assert.equal(start.tick + steps, change.tick, 'forest completion tick')
  assert.deepEqual(
    batches.map((c) => c.tick - start.tick),
    Array.from({ length: steps }, (_, i) => i + 1),
    'forest departure batches',
  )
  assert.deepEqual(
    updates.map((c) => c.tick - start.tick),
    ticks,
    'forest movement ticks',
  )
  return { updates, submitted: ticks.filter((t) => t < steps).length }
}

function foreground(config, actor, ticks, change) {
  const { story } = config,
    id = `e${actor.id}`
  const commands = story.causes.filter((c) => c.phase === 'command' && c.scene === scene)
  const starts = commands.filter((c) => c.occurrence.command.kind === 'sceneTimeline')
  assert.equal(starts.length, 1, 'missing departure timeline')
  const start = starts[0],
    target = { scene, entity: id }
  const cues = start.occurrence.command.cues.filter((c) =>
    c.body.some((b) => b.command?.target?.entity === id),
  )
  const actual = commands.filter((c) => leaf(c)?.target?.entity === id && c.order < change.order)
  assert.deepEqual(
    cues.map((c) => c.atMs),
    ticks.map((t) => t * 100),
    `departure cue times ${id}`,
  )
  const updates = []
  let j = 0
  for (const [i, cue] of cues.entries()) {
    const expected = [
      { kind: 'nudgeEntity', dx: -4, dy: 2, target },
      { kind: 'animEntity', target },
    ]
    if (!i) expected.unshift({ kind: 'setEntityFacing', facing: 'down', target })
    const key = `departure ${id} cue ${i}`
    assert.deepEqual(
      cue.body.map((b) => b.command),
      expected,
      key,
    )
    const due = start.clock.now + cue.atMs
    const next = story.causes.find(
      (c) => c.phase === 'clock' && c.order > start.order && c.now >= due,
    )
    for (const [index, body] of expected.entries()) {
      const call = actual[j++]
      assert.deepEqual(
        [call.runId, call.occurrence.timing, call.occurrence.path, leaf(call)],
        [
          start.runId,
          'interactive',
          [...start.occurrence.path, 'tracks', cue.track, 'cues', cue.cue, 'body', index],
          body,
        ],
        key,
      )
      assert.deepEqual(call.clock, next.clock, key)
      if (body.kind === 'nudgeEntity') {
        // The first leaf in a gameplay frame can observe the old field
        // tick. Its completion and the position commit use the new tick.
        const done = story.causes.find(
          (e) => e.phase === 'leaf-completed' && e.occurrence?.id === call.occurrence.id,
        )
        assert.deepEqual(done.clock, call.clock, key)
        updates.push({
          tick: done.tick,
          start: call.order,
          stop: done.order,
          frameId: done.clock.frameId,
        })
      }
    }
  }
  assert.equal(actual.length, j + 1, `unexpected departure command ${id}`)
  assert.deepEqual(leaf(actual[j]), { kind: 'setEntityState', state: 0, target }, `hide ${id}`)
  const hide = actual[j].clock.frameId
  assert(updates.at(-1).frameId <= hide, `hidden before final step ${id}`)
  return { updates, submitted: updates.filter((e) => e.frameId < hide).length }
}

function path(config, actor, change) {
  const { game, story, commands } = config,
    id = `e${actor.id}`
  const ticks = schedule(commands, actor)
  const { updates, submitted } = (game ? automatic : foreground)(config, actor, ticks, change)
  const moves = story.events.filter(
    (e) =>
      e.kind === 'actor' && e.id === id && e.before && !equal(e.before.position, e.state.position),
  )
  assert.deepEqual(
    moves.map((e) => e.tick),
    updates.map((e) => e.tick),
    `committed steps ${id}`,
  )
  for (const [i, c] of moves.entries()) {
    const key = `${id} move ${i}`
    assert.deepEqual(
      [pixel(c.before.position, game), pixel(c.state.position, game), c.state.facing],
      [point(actor, i), point(actor, i + 1), 'down'],
      key,
    )
    if (game) assert.equal(c.state.frame, (i + 1) % 4, key)
    else
      assert(
        updates[i].start < c.order && c.order < updates[i].stop && c.source === 'commit:e.pos',
        key,
      )
    assert(c.order < change.order, key)
  }
  const final = point(actor, ticks.length)
  if (!game) assert.equal(change.before.frameDebug.explicit, ticks.length, `departure stride ${id}`)
  assert.deepEqual(
    [pixel(change.before.position, game), change.before.facing],
    [final, 'down'],
    `departed ${id}`,
  )
  return { moves, ticks, final, submitted }
}

function departure(config, actor, change, views, again) {
  const id = `e${actor.id}`,
    { game } = config
  const { moves, ticks, final, submitted } = path(config, actor, change)
  let n = 0
  const frames = [],
    drawn = []
  for (const v of views) {
    const { pass, row } = v
    if (pass.order < change.order) {
      while (moves[n]?.order < pass.order) n++
      const visible = checkPose(v, game, id, ...actorPose(actor, n))
      if (ticks[n - 1] === steps) assert(row.black, `visible last slow step ${id}`)
      assert(n <= frames.length, `skipped departure pose ${id}`)
      if (frames.length === n) frames.push(row.id)
      if (visible && row.lit && drawn.at(-1)?.step !== n) drawn.push({ step: n, frame: row.id })
    } else hidden(pass)
  }
  function hidden(pass) {
    const a = pass.actors.get(id)
    assert.deepEqual([pixel(a.position, game), a.facing], [final, 'down'], `hidden position ${id}`)
  }
  for (const v of again) hidden(v.pass)
  // A slow track ends on the hide beat. If a separate refresh finishes
  // the concurrent fade, account for the extra submission under black.
  assert.equal(n, submitted, `missing step submission ${id}`)
  assert.equal(frames.length, n + 1, `skipped departure pose ${id}`)
  assert.equal(drawn[0]?.step, 0, `forest first pose ${id}`)
  return {
    shared: { start: actorPose(actor, 0), ticks, final, visibleSteps: drawn.map((d) => d.step) },
    frames,
    drawn,
  }
}

export function gateExit(config, views, again, changes) {
  const { story, fresh, scenes } = config
  const reveal = views.find((v) => v.row.lit)
  const last = changes.get(girls.at(-1))
  const returned = views.find((v) => v.pass.order > last.order && v.row.lit)
  assert(reveal && returned?.row.fading, 'missing forest first light')
  assert(!returned.row.slots.length && !returned.row.marks.length, 'stale farewell overlay')
  const shared = {},
    draws = {}
  for (const id of girls) {
    const actor = scenes[scene].eventObjects.find((a) => `e${a.id}` === id)
    const result = departure(config, actor, changes.get(id), views, again)
    shared[id] = result.shared
    draws[id] = { frames: result.frames, drawn: result.drawn }
    assert.equal(result.drawn[0].frame, reveal.row.id, `missing forest actor at first light ${id}`)
  }
  const first = draws.e791.frames[1],
    second = draws.e790.frames[1]
  assert(reveal.row.id < first && first < second && second < returned.row.id, 'forest step order')
  const farmer = surroundings(config, story, views)
  const resumed = fresh && surroundings(config, fresh, again)
  return {
    shared,
    draws: { ...draws, farmer, resumed },
    witnesses: [
      { id: 'forest-first-light', frame: reveal.row.id },
      { id: 'exit-maids-first-step', frame: first },
      { id: 'exit-maids-next-step', frame: second },
      { id: 'farewell-return', frame: returned.row.id },
    ],
  }
}
