import assert from 'node:assert/strict'
import { originalClock, zoneBarriers } from './suzhou-city-paths.mjs'
import { checkPose } from './suzhou-street-poses.mjs'
import { activeWorldTicks } from './suzhou-world-draws.mjs'

const departed = ['e1805', 'e1806', 'e1807', 'e1813', 'e2167']
export const streetExtras = [
  'e1800',
  'e1801',
  'e1802',
  'e1803',
  'e1804',
  'e1831',
  'e1832',
  'e1808',
  ...departed,
  'e1824',
  'e1825',
  'e1814',
]
export function streetVisible(id) {
  if (departed.includes(id)) return false
  if (['e1814', 'e1824', 'e1825'].includes(id)) return true
}

// An expired wait can be blocked by the world input barrier. Debit
// only this actor’s observed wait on the same gate and its own cadences.
function contactDelay({ story }, src, id, before, after) {
  const gates = story.causes.filter(
    (c) =>
      c.runId === after.runId &&
      c.occurrence?.self?.entity === id &&
      c.order > before.order &&
      c.order < after.order &&
      (c.phase === 'gate-wait' || c.phase === 'gate-ready'),
  )
  if (!gates.length) return 0
  assert.deepEqual(
    gates.map((g) => g.phase),
    ['gate-wait', 'gate-ready'],
  )
  const [start, end] = gates
  assert.deepEqual(
    [start.gateId, start.occurrence.id, start.occurrence.command.command],
    [end.gateId, end.occurrence.id, { kind: 'wait', ms: 500 }],
  )
  assert.deepEqual(end.clock, after.clock)
  const barriers = zoneBarriers({ story, scene: 's100', scenes: src.scenes })
  const ticks = story.causes.filter(
    (c) =>
      c.phase === 'cadence' &&
      c.order > start.order &&
      c.order < end.order &&
      c.after.tick > c.before.tick,
  )
  assert(ticks.every((c) => barriers.has(c.order)))
  return ticks.length
}

// The late beggars are absent from the original map, and are activated
// permanently by the family's dinner. Count every animation command,
// including the stretches outside the viewport and after a fresh load.
function begging(ctx, source, id, objects) {
  const { story, frames, start, game } = ctx
  const n = Number(id.slice(1)),
    a = objects.get(id)
  const saved = start.gs?.npcs.find((t) => t.id === n) ?? start.gs?.allEventObjects[n]
  const loading = start.sceneRuntime?.s100?.entities[id]
  let frame =
    (saved?.scriptedFrame ?? loading?.motion?.explicitAnimation ?? loading?.fixedFrame ?? 0) % 2
  const calls = story.causes.filter(
    (c) =>
      c.phase === 'command' &&
      (game
        ? c.channel === 'auto' && c.actor === n
        : c.occurrence?.command?.command?.target?.entity === id),
  )
  const events = []
  if (game) {
    originalClock({ commands: source.commands, story, scene: 's100' }, id, calls, saved)
    for (const c of calls) if (c.ip === 17538) events.push(c)
    if (n === 1824) {
      for (const c of story.causes)
        if (c.phase === 'command' && c.actor === n && c.ip === 17494)
          events.push({ ...c, frame: 0 })
      events.sort((a, b) => a.order - b.order)
    }
  } else {
    const arm = story.causes.filter(
      (c) =>
        c.phase === 'command' && c.occurrence.self?.entity === id && c.occurrence.timing === 'auto',
    )
    const beats = arm.filter((c) => c.occurrence.command.command?.kind === 'animEntity')
    const pauses = arm.filter((c) => c.occurrence.command.command?.kind === 'wait')
    assert.deepEqual(
      pauses.map((c) => c.occurrence.command.command.ms),
      Array(pauses.length).fill(500),
    )
    const holds = calls.filter((c) =>
      ['takeEntity', 'releaseEntity'].includes(c.occurrence.command.command.kind),
    )
    // Restoring the handoff resumes the idle loop, never the last
    // conversation. Both a missing original hold and a replay must fail.
    const expected = ctx.restored
      ? 0
      : id === 'e1825'
        ? source.spec.fragment === '105-lian'
          ? 3
          : Number(source.spec.fragment === '105')
        : source.spec.fragment === '104-yingying'
          ? 3
          : source.spec.fragment === '104-mother'
            ? 2
            : 0
    assert.deepEqual(
      holds.map((c) => c.occurrence.command.command.kind),
      Array.from({ length: expected }, () => ['takeEntity', 'releaseEntity']).flat(),
    )
    for (let i = 0; i < holds.length; i += 2) {
      assert.equal(holds[i].runId, holds[i + 1].runId)
      assert(!beats.some((c) => c.order >= holds[i].order && c.order < holds[i + 1].order))
      // L17723, L17785 and L17825 leave the current gesture intact. Only
      // the other beggar's L17494 explicitly resets a frame. Never derive
      // a new expected pose from a spurious reset in the translated scene.
      if (id === 'e1825') {
        const before = holds[i].order
        const after = holds[i + 1].order
        assert(
          frames.some((v) => before < v.pass.order && v.pass.order < after),
          'missing beggar conversation draw',
        )
        assert(
          !calls.some((c) => before < c.order && c.order < after),
          'beggar gesture overwritten',
        )
      }
    }
    for (const [i, v] of beats.entries()) {
      if (!i || holds.some((h) => h.order > beats[i - 1].order && h.order < v.order)) continue
      const delay = v.tick - beats[i - 1].tick - contactDelay(ctx, source, id, beats[i - 1], v)
      assert(delay >= 4 && delay <= 6, `${id} gesture period ${delay}`)
    }
    if (activeWorldTicks(story, false, 's100').size >= 10)
      assert(beats.length, 'silent beggar loop')
    for (const c of calls) {
      const d = c.occurrence.command.command
      if (d.kind === 'animEntity') events.push(c)
      if (d.kind === 'setEntityFrame') {
        assert.equal(id, 'e1824')
        assert.equal(d.frame, 0)
        events.push({ ...c, frame: d.frame })
      }
    }
  }
  let index = 0
  for (const v of frames) {
    while (events[index]?.order < v.pass.order) {
      const change = events[index++]
      frame = change.frame ?? 1 - frame
    }
    checkPose(v, game, id, [a.x, a.y], 0, frame)
  }
  return { id, changes: index }
}
export function streetCast(ctx, source, views, actors) {
  const game = ctx.r.engine === 'game'
  return views.flatMap((v, i) => {
    const story = i ? ctx.fresh : ctx.story,
      start = i ? ctx.save : JSON.parse(ctx.original)
    const frames = v.rooms.filter((room) => room[0].pass.scene === 's100').flat()
    if (!frames.length) return []
    const rescue =
      ctx.r.fragment === '114' && !i
        ? story.causes.find((c) => {
            if (c.phase !== 'command') return false
            if (game) return c.ip === 20374
            const q = c.occurrence.command.command
            return q?.kind === 'setEntityState' && q.target.entity === 'e1814' && q.state === 2
          })
        : null
    if (ctx.r.fragment === '114' && !i) assert(rescue)
    for (const q of frames) {
      if (ctx.r.fragment === '113-witnesses' || (rescue && q.pass.order < rescue.order))
        assert.equal(q.pass.actors.get('e1814')?.visible, false)
      else checkPose(q, game, 'e1814', [320, 352], 3, 3)
    }
    return ['e1824', 'e1825'].map((id) =>
      begging({ frames, start, story, game, restored: i > 0 }, source, id, actors.get('s100')),
    )
  })
}
