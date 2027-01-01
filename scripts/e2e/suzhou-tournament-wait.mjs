import assert from 'node:assert/strict'
import { suzhouEntry, suzhouPrevious } from './suzhou-stage-entry.mjs'

// A pose may spend the previous timer's overshoot and pass its own to
// the next beat. Carry the native invocation and its cadence, including
// an earlier cut if this segment already started inside that invocation.
// Only the visit ordinal is local to an observer. Never alter either trace.
function inheritWaitHistory(history, story, command) {
  const { scene, runId, activityId, runnerId } = command
  const first = story.causes[0]
  assert.equal(first.scene, scene)
  const visit = first.sceneVisit
  function replay(previous) {
    assert(previous, 'open timer lacks original automatic invocation')
    const last = previous.causes.at(-1)
    assert.equal(last.scene, scene)
    const segment = []
    let started = false
    for (const c of previous.causes) {
      // A loop may have resumed from a saved scene earlier in this
      // visit. Its restoration is owned by the entity, outside the run.
      if (
        c.phase === 'runtime-wait-restored' &&
        c.entity === command.occurrence.self.entity &&
        c.scene === scene &&
        c.sceneVisit === last.sceneVisit
      ) {
        segment.push(c)
        continue
      }
      if (c.runId === runId) {
        assert.deepEqual(
          [c.scene, c.sceneVisit, c.activityId, c.runnerId],
          [scene, last.sceneVisit, activityId, runnerId],
          'continued wait changed owner',
        )
        if (c.phase === 'run-started') started = true
      } else if (c.phase !== 'cadence' || c.scene !== scene || c.sceneVisit !== last.sceneVisit)
        continue
      segment.push(c)
    }
    if (!started) replay(suzhouPrevious(previous))
    for (const c of segment) {
      const carried = { ...c, sceneVisit: visit }
      if (c.phase === 'runtime-wait-restored') history.restore(carried)
      else history.observe(carried)
    }
  }
  replay(suzhouPrevious(story))
}

// A pending automatic wait crosses a frozen observer boundary without
// being recreated. Verify the actual start and timer in the earlier
// trace, then require its wake on the first due engine clock in this one.
export function openWait(story, scene, entity) {
  const { payload, previousTrace } = suzhouEntry(story, false)
  const saved = payload.sceneRuntime[scene].automatic[entity]
  const { cursor, wait } = saved
  assert(previousTrace && wait && wait.kind === 'command', 'missing open automatic wait')
  const owner = (c) =>
    c.scene === scene && c.occurrence?.self?.entity === entity && c.occurrence.timing === 'auto'
  const old = previousTrace.causes.filter(owner)
  const command = old.findLast((c) => c.phase === 'command')
  const { occurrence, runId, activityId } = command
  const { ms, kind } = occurrence.command.command
  assert.deepEqual([kind, ms], ['wait', wait.durationMs])
  const address = [cursor.at.stage]
  for (const f of cursor.resume.frames) {
    address.push(f.index)
    if (f.control) address.push(f.control.kind === 'branch' ? 'branch' : 'body')
  }
  assert.deepEqual(occurrence.path, address, 'open wait cursor moved')
  const prior = old.filter((c) => c.occurrence.id === occurrence.id && c.phase !== 'wait-remaining')
  assert.deepEqual(
    prior.slice(0, 3).map((c) => c.phase),
    ['command', 'wait-start', 'runtime-wait-consumed'],
  )
  const [, begin, used] = prior
  let scheduled = ms - (used.poseElapsedMs ?? 0)
  if (used.origin) {
    const saved = previousTrace.causes.filter(
      (c) =>
        c.phase === 'runtime-wait-restored' &&
        c.scene === scene &&
        c.sceneVisit === command.sceneVisit &&
        c.snapshotId === used.origin.snapshotId &&
        c.entity === entity,
    )
    assert.equal(saved.length, 1, 'open timer must have one restore')
    const [source] = saved
    assert(source.order < command.order && used.poseElapsedMs === undefined)
    assert.equal(used.origin.entity, entity)
    assert.deepEqual(source.value, { kind: 'command', durationMs: ms, remainingMs: begin.ms })
    assert.deepEqual(used.resumed, source.value)
    scheduled = source.value.remainingMs
  } else assert.deepEqual([used.origin, used.resumed], [null, null])
  assert.deepEqual([used.durationMs, used.remainingMs], [ms, begin.ms])
  assert.deepEqual([begin.deadline, begin.ms], [begin.now + begin.ms, scheduled])
  assert(begin.order > command.order && used.order > begin.order)
  const last = previousTrace.causes.findLast((c) => c.phase === 'clock')
  assert.equal(command.sceneVisit, last.sceneVisit, 'stale automatic visit')
  assert.deepEqual([used.waitId, used.entity], [begin.waitId, entity], 'open timer owner differs')
  for (const c of prior)
    assert.deepEqual(
      [c.runId, c.activityId, c.runnerId, c.occurrence],
      [runId, activityId, command.runnerId, occurrence],
      'continued wait changed owner',
    )
  let deadline = begin.deadline
  for (let i = 3; i < prior.length; i += 2) {
    const pause = prior[i],
      resume = prior[i + 1]
    assert.deepEqual(
      [pause.phase, resume?.phase, pause.waitId, resume?.waitId],
      ['wait-pause', 'wait-resume', begin.waitId, begin.waitId],
      'open timer lost pause or resumed after settlement',
    )
    assert.equal(pause.remainingMs, Math.max(0, deadline - pause.now), 'open timer pause differs')
    deadline = resume.now + pause.remainingMs
    assert.equal(resume.deadline, deadline, 'open timer resume differs')
  }
  const remaining = deadline - last.now
  assert(
    remaining > 0 && Math.abs(remaining - wait.remainingMs) < 1e-6,
    'wrong live wait remainder',
  )
  return { command, begin, used, owner, deadline }
}

export function continuingWait(story, scene, entity, history) {
  const { command, begin, used, owner, deadline } = openWait(story, scene, entity)
  const { occurrence, runId, activityId, runnerId } = command
  if (history) inheritWaitHistory(history, story, command)
  const local = story.causes.filter(owner)
  const due = story.causes.find((c) => c.phase === 'clock' && !c.frozen && c.now >= deadline)
  const carried = local.filter(
    (c) => c.occurrence.id === occurrence.id && c.phase !== 'wait-remaining',
  )
  assert.deepEqual(
    carried.map((c) => c.phase),
    ['wait-end', 'leaf-completed'],
  )
  const [wake, done] = carried
  assert(due && due.order < wake.order && wake.order < done.order)
  for (const c of carried)
    assert.deepEqual(
      [c.runId, c.activityId, c.runnerId, c.occurrence, c.sceneVisit],
      [runId, activityId, runnerId, occurrence, story.causes[0].sceneVisit],
      'continued wake changed owner',
    )
  assert.deepEqual(
    [used.waitId, wake.waitId, wake.reason, wake.clock, done.clock],
    [begin.waitId, begin.waitId, 'deadline', due.clock, due.clock],
  )
  assert(
    !local.some((c) => c.phase === 'command' && c.order < done.order),
    'command before continued wake',
  )
  const late = due.now - deadline
  assert(late >= 0 && late < 100, 'late automatic wake')
  return { command, begin, used, done, late }
}
