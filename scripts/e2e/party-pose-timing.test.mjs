import assert from 'node:assert/strict'
import test from 'node:test'
import { tsImport } from 'tsx/esm/api'
import { replayPoseHolds } from './continuous-step-preflight.mjs'
import { partyPoseTimers, verifyPartyPoseTimer } from './party-pose-timing.mjs'

const { ForegroundPoseCadence } = await tsImport(
  '../../packages/reforge/src/world-motion-runtime.ts',
  import.meta.url,
)

// Two authored 100 ms holds. The first wakes 16.6 ms late, so the second
// still ends at +200 ms while the world owns the screen.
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
      occurrence: structuredClone(occurrence),
      clock: { ...clock },
      poseContext,
      order: rows.length,
      engine: 'reforge',
      runId: 89,
      runnerId: 90,
      activityId: 88,
      scene: 's001',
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
  const foot = (id, waitId, delta, clock, end, deadline) => {
    const step = leaf(id, { kind: 'nudgeParty', dx: delta, dy: delta })
    const hold = leaf(id + 1, { kind: 'wait', ms: 100 })
    record('command', step, clock)
    record('leaf-completed', step, clock, { source: 'script-runner-core' })
    record('command', hold, clock)
    record('wait-start', hold, clock, {
      waitId,
      now: clock.now,
      deadline,
      ms: deadline - clock.now,
    })
    record('wait-end', hold, end, { waitId, now: end.now, reason: 'deadline' })
    record('leaf-completed', hold, end, { source: 'script-runner-core' })
  }
  const middle = { frameId: 6277, now: 144516 }
  foot(2069, 918, -10, { frameId: 6270, now: 144399.4 }, middle, 144499.4)
  foot(2073, 919, -6, middle, { frameId: 6283, now: 144599.4 }, 144599.4)
  return rows
}

function check(events) {
  const plans = partyPoseTimers(events)
  for (const event of events) if (event.phase === 'wait-start') verifyPartyPoseTimer(event, plans)
  return plans
}

test('a late wake preserves the next deadline only for a completed pose in the same run', async (t) => {
  const base = steps()
  const plans = check(base)
  assert.equal(plans.size, 2)
  assert.equal(plans.get(base[9]).deadline, 144599.4)
  assert.equal(plans.get(base[9]).prior, 918)
  for (const [label, corrupt, reason] of [
    ['timer absent', (rows) => rows.splice(3, 2), /next foreground command before pose settlement/],
    [
      'settlement absent',
      (rows) => rows.splice(4, 1),
      /next foreground command before pose settlement/,
    ],
    ['second pose incomplete', (rows) => rows.splice(7, 1), /missing party pose completion/],
    [
      'cancelled instead of elapsed',
      (rows) => {
        rows[4].reason = 'abort'
      },
      /pose timer was cancelled/,
    ],
    [
      'different run cannot inherit lateness',
      (rows) => {
        for (const row of rows.slice(6)) row.runId++
      },
      /pose ended before its scheduled deadline/,
    ],
    [
      'turn with no gesture',
      (rows) => {
        for (const row of rows.slice(6, 8))
          row.occurrence.command.command = { kind: 'setPartyFacing', facing: 'left' }
      },
      /declared wait differs/,
    ],
    [
      'late registration gets a full interval',
      (rows) => {
        rows[9].ms = 100
        rows[9].deadline = rows[9].now + 100
      },
      /timer duration differs/,
    ],
    [
      'shortened again',
      (rows) => {
        rows[9].ms--
      },
      /timer duration differs/,
    ],
    [
      'wrong gameplay clock',
      (rows) => {
        rows[10].now--
      },
      /pose timer end clock differs/,
    ],
  ])
    await t.test(label, () => {
      const rows = steps()
      corrupt(rows)
      assert.throws(() => check(rows), reason)
    })
})

test('timing alone cannot bind a pose or its timer to a foreground action', async (t) => {
  for (const [index, field, expected] of [
    [1, 'sceneVisit', /leaf-completed changed sceneVisit/],
    [9, 'runnerId', /wait-start changed runnerId/],
    [10, 'activityId', /wait-end changed activityId/],
    [10, 'sceneVisit', /wait-end changed sceneVisit/],
  ]) {
    const rows = steps().slice(0, index === 1 ? 6 : 12)
    assert.equal(check(rows).size, rows.length / 6)
    await t.test(`${rows[index].phase} ${field}`, () => {
      rows[index][field]++
      assert.throws(() => check(rows), expected)
    })
  }
  await t.test('different wait with identical deadline', () => {
    const rows = steps()
    rows[10].occurrence.id++
    assert.throws(() => check(rows), /wait-end changed occurrence/)
  })
})

test('recording preflight catches a host that starts the next interval at a late wake', () => {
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

test('a confirmed page still owns the screen until clear, including a late pose', () => {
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
  start.deadline = end.now = end.clock.now = rows[11].clock.now = start.now + start.ms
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
