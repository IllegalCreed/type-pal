import assert from 'node:assert/strict'
import test from 'node:test'
import { tsImport } from 'tsx/esm/api'
import { replayPoseHolds } from './continuous-step-preflight.mjs'
import { partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'

// 004 upstairs. The first 100 ms hold wakes at +116.6. The second foot
// still belongs at +200, with the full 100 ms in the script.
function steps() {
  const rows = []
  const record = (phase, occurrence, clock, fields) => {
    const poseContext =
      phase === 'command'
        ? {
            foreground: true,
            uncovered: true,
            heldDialog: false,
            dialogVisible: false,
            battle: false,
          }
        : undefined
    rows.push({
      phase,
      occurrence,
      clock,
      poseContext,
      order: rows.length,
      runId: 89,
      sceneVisit: 1,
      ...fields,
    })
  }
  const leaf = (id, command) => ({
    id,
    command: { kind: 'leaf', command },
    self: { scene: 's001', entity: 'e46' },
    timing: 'interactive',
  })
  const foot = (id, waitId, clock, end, deadline) => {
    const delta = id === 2069 ? -10 : -6
    const step = leaf(id, { kind: 'nudgeParty', dx: delta, dy: delta })
    const hold = leaf(id + 1, { kind: 'wait', ms: 100 })
    record('command', step, clock)
    record('leaf-completed', step, clock)
    record('command', hold, clock)
    record('wait-start', hold, clock, {
      waitId,
      now: clock.now,
      deadline,
      ms: deadline - clock.now,
    })
    record('wait-end', hold, end, { waitId, now: end.now, reason: 'deadline' })
    record('leaf-completed', hold, end)
  }
  const middle = { frameId: 6277, now: 144516 }
  foot(2069, 918, { frameId: 6270, now: 144399.4 }, middle, 144499.4)
  foot(2073, 919, middle, { frameId: 6283, now: 144599.4 }, 144599.4)
  return rows
}

test('a shortened timer needs the same party movement and the previous deadline', () => {
  const check = (events) => {
    const plans = partyPoseTimers(events)
    for (const event of events) if (event.phase === 'wait-start') verifyPartyPoseTimer(event, plans)
    return plans.size
  }
  assert.equal(check(steps()), 2)
  for (const corrupt of [
    (rows) => rows.splice(3, 2),
    (rows) => rows.splice(4, 1),
    (rows) => rows.splice(7, 1),
    (rows) => {
      rows[4].reason = 'abort'
    },
    (rows) => {
      for (const row of rows.slice(6)) row.runId++
    },
    (rows) => {
      rows[6].occurrence.command.command = { kind: 'setPartyFacing', facing: 'left' }
    },
    (rows) => {
      rows[9].ms = 100
      rows[9].deadline = rows[9].now + 100
    },
    (rows) => {
      rows[9].ms--
    },
    (rows) => {
      rows[10].now--
    },
  ]) {
    const events = steps()
    corrupt(events)
    assert.throws(() => check(events))
  }
})

test('recording preflight catches a host that starts the next interval at a late wake', async () => {
  const { ForegroundPoseCadence } = await tsImport(
    '../../packages/reforge/src/world-motion-runtime.ts',
    import.meta.url,
  )
  const rows = steps()
  assert.equal(replayPoseHolds(rows, new ForegroundPoseCadence()), 2)
  const restarted = new ForegroundPoseCadence()
  const observe = restarted.observe.bind(restarted)
  restarted.observe = (...args) => {
    if (args[0].kind === 'nudgeParty') restarted.clear()
    return observe(...args)
  }
  assert.throws(() => replayPoseHolds(rows, restarted), /misses scheduled deadline/)
})

test('a confirmed page still owns the screen until clear, including a late pose', async () => {
  const { ForegroundPoseCadence } = await tsImport(
    '../../packages/reforge/src/world-motion-runtime.ts',
    import.meta.url,
  )
  const rows = steps()
  for (const row of rows) {
    if (row.poseContext) row.poseContext.dialogVisible = true
    if (row.occurrence.command.command.kind === 'nudgeParty')
      row.occurrence.command.command = {
        kind: 'setPartyFacing',
        facing: 'down',
        gesture: row.order < 6 ? 2 : 3,
      }
  }
  const start = rows[9]
  const end = rows[10]
  start.ms = 100
  start.deadline = end.now = end.clock.now = start.now + start.ms
  rows.unshift({
    phase: 'dialogue',
    source: 'advance',
    afterSlots: [{ phase: 'retained', active: false }],
  })
  const plans = partyPoseTimers(rows)
  assert.equal(plans.get(start).scheduled, false)
  verifyPartyPoseTimer(start, plans)
  assert.equal(replayPoseHolds(rows, new ForegroundPoseCadence()), 2)
  const blind = new ForegroundPoseCadence()
  blind.observeForeground = blind.observe.bind(blind)
  assert.throws(() => replayPoseHolds(rows, blind), /wrong screen ownership/)
  const legacy = rows.map(({ poseContext, ...row }) => row)
  assert.throws(() => partyPoseTimers(legacy), /missing pose context/)
  assert.throws(() => replayPoseHolds(legacy, blind), /missing pose context/)
  assert.throws(
    () => replayPoseHolds(legacy, blind, { historical: true }),
    /wrong screen ownership/,
  )
  assert.equal(replayPoseHolds(legacy, new ForegroundPoseCadence(), { historical: true }), 2)
  start.ms = 144599.4 - start.now
  start.deadline = 144599.4
  assert.throws(() => replayPoseHolds(rows, new ForegroundPoseCadence()), /timer duration differs/)
  rows[7].poseContext.dialogVisible = false
  assert.throws(() => partyPoseTimers(rows), /slots contradict/)
  delete rows[7].poseContext
  assert.throws(() => replayPoseHolds(rows, new ForegroundPoseCadence()), /missing pose context/)
})
