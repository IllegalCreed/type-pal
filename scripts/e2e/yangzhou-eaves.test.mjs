import assert from 'node:assert/strict'
import test from 'node:test'
import { chapterSoundTail } from './suzhou-battle-contract.mjs'
import { ambientTasks } from './yangzhou-ambient.mjs'
import { bindAmbient, eavesAudio } from './yangzhou-eaves.mjs'

test('a new fragment can suppress only the last buffer, excluding confirmed audio suspension', () => {
  const parked = {
    id: '160/932',
    wallFrom: 30853.8,
    pausedAt: 30854.3,
    playheads: { audioSeconds: [20.816, 29.312, 15.168] },
  }
  const media = { ...parked, wallThrough: 32847, resumedAt: 32847.2 }
  const prior = { engine: 'reforge', last: { document: 1234 }, framePark: { media: parked } }
  const r = {
    mode: 'continuous',
    profile: 'capture',
    frameResume: { native: { park: { id: parked.id }, releasedAt: 32854 }, release: { media } },
  }
  const starts = [
    { kind: 'sfx-request', cue: 1, asset: 70, atMs: 28270.5, order: 0 },
    {
      kind: 'sfx-start',
      cue: 1,
      asset: 70,
      atMs: 28270.6,
      order: 1,
      frames: 180780,
      context: 'running',
    },
  ]
  const check = (atMs) => {
    const soundTail = chapterSoundTail(
      { engine: 'reforge', timeOrigin: 1234, events: starts },
      prior,
    )
    const recording = {
      events: [
        { kind: 'sfx-request', cue: 1, asset: 70, atMs, order: 0 },
        { kind: 'sfx-duplicate', cue: 1, asset: 70, atMs, order: 1 },
      ],
    }
    return bindAmbient(
      { r, recording, priorSide: { soundTail } },
      [{ asset: 70, atMs }],
      new Map([[70, 180780]]),
    )
  }
  assert.equal(check(34022.1).emitted[0].decision, 'sfx-duplicate')
  assert.throws(() => check(34030), /already ended/)
  media.pausedAt++
  assert.throws(() => check(34022.1), assert.AssertionError)
  media.pausedAt--
  starts.push(
    { ...starts[0], cue: 2, asset: 63, atMs: 30000, order: 2 },
    { ...starts[1], cue: 2, asset: 63, atMs: 30000, order: 3, frames: 180669 },
  )
  assert.throws(() => check(34022.1), /no active environmental sound/)
  starts.length = 0
  assert.throws(() => check(34022.1), /no active environmental sound/)
})

// L38623 and L38634 can issue the same call while the first 52
// is still audible. A request alone cannot account for either cue.
function repeatedCall(interval) {
  const commands = {
    38623: { opcode: 71, operands: [52, 0, 0] },
    38634: { opcode: 71, operands: [52, 0, 0] },
  }
  const source = {
    commands,
    scenes: { s086: { eventObjects: [{ id: 1634, autoLabel: 'L_38622' }] } },
  }
  const causes = [38623, 38634].map((ip, i) => ({
    phase: 'command',
    actor: 1634,
    channel: 'auto',
    scene: 's086',
    ip,
    command: commands[ip],
    order: i,
    atMs: i * interval,
  }))
  const events = [
    { kind: 'sfx-request', cue: 1, asset: 52, order: 0, atMs: 0 },
    { kind: 'sfx-start', cue: 1, asset: 52, order: 1, atMs: 1, frames: 71906, context: 'running' },
    { kind: 'sfx-request', cue: 2, asset: 52, order: 2, atMs: interval },
    { kind: 'sfx-duplicate', cue: 2, asset: 52, order: 3, atMs: interval },
  ]
  return {
    events,
    inspect: () =>
      eavesAudio({ r: { engine: 'game' }, story: { causes }, recording: { events } }, source),
  }
}
test('an eaves retry needs a live predecessor and exactly one native decision', () => {
  const retry = repeatedCall(1200)
  assert.deepEqual(
    retry.inspect().emitted.map((q) => [q.cue, q.decision]),
    [
      [1, 'sfx-start'],
      [2, 'sfx-duplicate'],
    ],
  )
  retry.events.pop()
  assert.throws(retry.inspect, assert.AssertionError)
  assert.throws(repeatedCall(1500).inspect, /environmental sound already ended/)
})

test('环境声可在跨段等待后发声，调用者必须在同一场景实例内仍然活跃', () => {
  const scene = 's087'
  const entity = 'e1645'
  const sceneSession = 's087:10'
  const run = { scene, runId: 180, runnerId: 181, activityId: 179, lifecycle: { sceneSession } }
  const start = {
    ...run,
    phase: 'run-started',
    author: {
      scene,
      entity,
      sceneSession,
      kind: 'entity-behavior',
      channel: 'auto',
      behavior: 'default',
    },
  }
  const call = {
    ...run,
    phase: 'command',
    occurrence: {
      self: { scene, entity },
      timing: 'auto',
      command: { kind: 'leaf', command: { kind: 'playSound', asset: 'sound.pal.052' } },
    },
  }
  const begin = ambientTasks({ causes: [start] })
  const waiting = ambientTasks({ causes: [{ ...run, phase: 'wait-remaining' }] }, begin.active)
  const end = { ...run, phase: 'run-ended' }
  const live = ambientTasks({ causes: [call, end] }, waiting.active)
  live.verify(call, entity)
  assert.throws(() => live.verify(call, 'e1623'), assert.AssertionError)
  assert.throws(
    () => ambientTasks({ causes: [call] }, live.active).verify(call, entity),
    /without live run/,
  )
  assert.throws(
    () => ambientTasks({ causes: [call, start] }).verify(call, entity),
    /without live run/,
  )
  for (const change of [
    { lifecycle: { sceneSession: 's087:11' } },
    { runnerId: 182 },
    { activityId: 180 },
  ]) {
    const other = { ...call, ...change }
    assert.throws(
      () => ambientTasks({ causes: [other] }, waiting.active).verify(other, entity),
      assert.AssertionError,
    )
  }
})
