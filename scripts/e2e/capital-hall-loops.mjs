import assert from 'node:assert/strict'
import { zoneBarriers } from './suzhou-city-paths.mjs'

const scene = 's130'
const dancers = Array.from({ length: 6 }, (_, i) => `e${2275 + i}`)
const owner = dancers[0]

// L17104..76 encode two interleaved lines. Each step holds through
// the following yield, with one extra reset tick at the loop boundary.
export function danceSteps(commands) {
  const steps = [{ frame: 0, durationMs: 100 }]
  for (let ip = 17104; ip < 17176; ip += 2) {
    assert.deepEqual([commands[ip].opcode, commands[ip + 1].op], [20, 'end'])
    steps.push({ frame: commands[ip].operands[0], durationMs: ip === 17174 ? 300 : 200 })
  }
  assert.equal(commands[17176].resetTo, 17104)
  return steps
}

function advance(steps, { begin, end }) {
  const expected = { ...begin.state }
  expected.elapsedInStepMs += begin.dtMs
  const length = steps[expected.stepIndex].durationMs
  // A presentation tick is bounded at 100ms. The shortest step lasts
  // 100ms and all subsequent steps last at least 200ms.
  if (expected.elapsedInStepMs >= length) {
    expected.elapsedInStepMs -= length
    if (expected.stepIndex === 0) {
      expected.stepIndex = 1 + expected.pendingLoopStartAtMs / 200
      expected.pendingLoopStartAtMs = null
    } else if (++expected.stepIndex === steps.length) expected.stepIndex = 1
  }
  assert(Math.abs(expected.elapsedInStepMs - end.state.elapsedInStepMs) < 1e-6)
  assert.deepEqual(end.state, { ...expected, elapsedInStepMs: end.state.elapsedInStepMs })
}

function install(story, saved, steps, frames) {
  const first = frames.find((q) => q.installed.some((a) => a.override))
  assert(first, 'missing six hall actions')
  const calls = story.causes.filter(
    (q) =>
      q.sceneVisit === first.sceneVisit &&
      q.phase === 'command' &&
      q.occurrence?.command?.command?.kind === 'playEntityAction',
  )
  assert.equal(calls.length, saved ? 0 : 6)
  const pending = story.causes.filter(
    (q) =>
      q.phase === 'action-frame-start' &&
      q.sceneVisit === first.sceneVisit &&
      q.order < first.order,
  )
  if (!saved) assert(!pending.length || pending.at(-1).order < calls[0].order)
  const definitions = story.causes.filter(
    (q) => q.phase === 'action-track' && q.order < first.order,
  )
  const tracks = new Map(definitions.map((q) => [q.trackId, q]))
  assert.equal(tracks.size, definitions.length)
  const installed = first.installed.filter((a) => a.override)
  assert.deepEqual(
    installed.map((a) => a.entity),
    dancers,
  )
  assert.equal(new Set(installed.map((e) => e.override.trackId)).size, dancers.length)
  for (const [i, entry] of installed.entries()) {
    const { entity, base, override } = entry
    assert.equal(base, null)
    const track = tracks.get(override.trackId)
    assert(track)
    assert.deepEqual(track.definition.steps, steps)
    assert.equal(track.definition.loopFrom, 1)
    const { binding } = track.state
    assert.deepEqual(binding, {
      sprite: 'sprite-439',
      action: 'pal-auto-v1-dc0f05226493868f',
      loop: true,
      ...(i % 2 ? { startAtMs: 3600 } : {}),
    })
    if (saved) {
      const input = saved.find((q) => q.entity === entity)?.override
      assert.equal(track.origin.preparation.scene, scene)
      assert.deepEqual(
        [track.origin.kind, track.origin.slot, track.origin.entity, track.origin.input],
        ['restored', 'override', entity, input],
      )
      assert.deepEqual(track.state, {
        ...input,
        pendingLoopStartAtMs: input.pendingLoopStartAtMs ?? null,
      })
    } else {
      const c = calls[i]
      assert(c.order < track.order && track.order < (calls[i + 1]?.order ?? first.order))
      const { self, timing, command } = c.occurrence
      assert.deepEqual([self, timing], [{ scene, entity: owner }, 'auto'])
      assert.deepEqual(command.command, {
        kind: 'playEntityAction',
        target: { scene, entity },
        ...binding,
        wait: false,
      })
      assert.equal(track.origin.kind, 'created')
      assert.deepEqual(track.state, {
        binding,
        source: 'automatic',
        awaited: false,
        owner: null,
        stepIndex: 0,
        elapsedInStepMs: 0,
        finished: false,
        pendingLoopStartAtMs: binding.startAtMs ?? 0,
      })
    }
    assert.deepEqual(override.state, { ...track.state, owner })
  }
  return { first, installed, restored: !!saved }
}

// Previously installed overrides are projected with the room. A PAL
// source reveal blocks their owner until the new automatic runners
// launch, even though the independent page loop is already advancing.
function reveal(story, first, current) {
  const incoming = story.causes.findLast(
    (q) =>
      q.order < first.order &&
      q.phase === 'command' &&
      q.occurrence.timing === 'interactive' &&
      q.occurrence.command.command?.kind === 'loadScene',
  )
  const load = incoming?.occurrence.command.command
  assert.deepEqual(
    [load?.kind, load?.scene, load?.transition.kind, load?.transition.inMs],
    ['loadScene', scene, 'source', 600],
  )
  // A selected arrival owns its own reveal. Its gate is already
  // explained by entryHeld, including the independent page loop.
  const entry = story.causes.find((q) => current(q) && q.phase === 'run-started' && q.author?.hook)
  if (entry) {
    assert.equal(entry.author.hook, 'revisit')
    return first.order
  }
  const awake = story.causes.find((q) => current(q) && q.phase === 'auto-started')
  const free = story.events.find((e) => current(e) && e.kind === 'control' && e.state)
  assert(awake && free && first.order < awake.order && awake.order < free.order)
  const beats = story.causes.filter(
    (q) =>
      current(q) && q.order < awake.order && q.phase === 'cadence' && q.after.tick > q.before.tick,
  )
  assert.equal(beats.length, 6)
  assert.deepEqual(awake.clock, beats.at(-1).clock)
  return awake.order
}

// Only s130 installs automatic overrides on these routes. The gate
// barrier runs from the landing to the actual deferred stair launch.
export function hallLoops(story, start, { scenes, commands }) {
  const frames = story.causes.filter((q) => q.scene === scene && q.phase === 'action-frame-start')
  const steps = danceSteps(commands)
  const barriers = zoneBarriers({ story, scene, scenes })
  const plans = new Map()
  let saved = start.sceneRuntime?.s130?.actions?.filter((a) => a.override)
  for (const [visit, group] of Map.groupBy(frames, (q) => q.sceneVisit)) {
    const active = install(story, saved, steps, group)
    const current = (e) => e.sceneVisit === visit && e.scene === scene
    const ticks = story.causes.filter((q) => current(q) && barriers.has(q.order))
    assert.equal(ticks.length, 2)
    const launch = story.causes.find(
      (q) =>
        current(q) &&
        q.phase === 'run-started' &&
        q.timing === 'interactive' &&
        q.author?.entity &&
        q.order > ticks[1].order,
    )
    assert(launch && ['e2260', 'e2261'].includes(launch.author.entity))
    const step = story.events.findLast(
      (e) =>
        current(e) &&
        e.order < ticks[0].order &&
        e.kind === 'actor' &&
        e.id === 'party' &&
        e.source === 'commit:player.input',
    )
    assert(step)
    const ready = active.restored ? reveal(story, active.first, current) : active.first.order
    plans.set(visit, { ...active, step, launch, ready })
    // The return leg must start from the prior closed tracks, not the
    // checkpoint used before the first visit.
    const end = story.causes.findLast((q) => current(q) && q.phase === 'action-frame-end')
    saved = end.installed
      .filter((q) => q.override)
      .map(({ entity, override }) => {
        const input = { ...override.state }
        if (input.pendingLoopStartAtMs === null) delete input.pendingLoopStartAtMs
        return { entity, override: input }
      })
  }
  assert(plans.size)
  return (frame, previous) => {
    if (frame.scene !== scene) return
    const { first, installed, restored, step, launch, ready } = plans.get(frame.sceneVisit)
    if (frame.order < first.order) return
    const created = frame === first && !restored
    assert.deepEqual(
      frame.installed.filter((q) => q.override).map((q) => q.entity),
      dancers,
    )
    return {
      owner,
      blocked: frame.order < ready || (frame.order > step.order && frame.order < launch.order),
      installed: created ? [...previous.installed, ...installed] : previous.installed,
      advance: (pair) => advance(steps, pair),
    }
  }
}
