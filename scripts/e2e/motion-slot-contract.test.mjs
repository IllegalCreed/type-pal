import assert from 'node:assert/strict'
import test from 'node:test'
import { motionSession } from './motion-session-fixture.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'

test('real motion queues retain invocation identity through commit, acknowledgement, takeover and cancellation', async (t) => {
  const { motion, start, target, causes, errors } = await motionSession(t)
  const step = { kind: 'stepEntity', target, dir: 'left' }
  let run = await start(step)
  run.slot.commitAttempt()
  run.slot.commitAttempt() // Native idempotence: the recorder must not invent another commit.
  run.slot.resolve()
  run.slot.resolve()
  await run.done
  assert.equal(run.ack().outcome, 'attempted')
  run = await start(step)
  run.slot.dropByAuthority()
  await run.done
  assert.deepEqual(run.ack(), { outcome: 'droppedByAuthority' })
  motion.coordinator.authority.set('e62', { kind: 'script' })
  run = await start(step)
  await run.done
  assert.equal(run.slot, undefined)
  assert.deepEqual(run.ack(), { outcome: 'droppedByAuthority' })
  motion.coordinator.authority.delete('e62')
  for (const committed of [false, true]) {
    run = await start(step)
    if (committed) run.slot.commitAttempt()
    run.controller.abort()
    await assert.rejects(run.done, { name: 'AbortError' })
  }
  const to = { col: 130, row: 72, height: 0 }
  motion.restoreEntity('e62', {
    move: { owner: 'e62', to, speed: 'slow', slowRestPending: true, slowCadence: true },
  })
  run = await start({ kind: 'moveEntity', target, to, speed: 'slow' })
  assert.equal(run.slot.slowRestPending, true)
  run.slot.commitSettlement()
  run.slot.cancel('late cancellation cannot roll back committed movement')
  run.slot.resolve()
  await run.done
  assert.equal(run.ack(), run.slot.commandEpoch)
  assert.deepEqual(errors, [])
  const proof = verifyMotionSlotLifetimes(causes)
  assert.equal(proof.slots.size, 5)
  assert.equal(proof.dropped.length, 1)
  assert.equal([...proof.slots.values()].filter((e) => e.phase === 'cancelled').length, 2)
  const carried = causes.findIndex(
    (event) => event.phase === 'motion-slot-registered' && event.slot.kind === 'move',
  )
  const previous = causes.slice(0, carried + 1)
  const current = causes.slice(carried + 1)
  const continued = verifyMotionSlotLifetimes(current, previous)
  const id = causes[carried].slotId
  assert.deepEqual([...continued.slots.keys()], [id])
  assert.deepEqual(continued.slots.get(id), proof.slots.get(id))
  assert.deepEqual(continued.dropped, [])
  assert.throws(
    () => verifyMotionSlotLifetimes(current, previous.slice(0, -1)),
    /lacks registration/,
  )
  assert.throws(
    () => verifyMotionSlotLifetimes(current, [...previous, current[0]]),
    /motion history overlaps/,
  )
  // The previous recorder in 005 numbers a shared visit differently from
  // 006. The two receipts inside 006 still have to share the new visit.
  const earlierVisit = previous.map((row) => ({ ...row, sceneVisit: 11 }))
  assert.equal(verifyMotionSlotLifetimes(current, earlierVisit).slots.get(id).phase, 'settled')
  const rebound = structuredClone(current)
  rebound.find((event) => event.phase === 'motion-slot-settled').sceneVisit++
  await t.test('a carried slot must stay in its new local visit', () => {
    assert.throws(
      () => verifyMotionSlotLifetimes(rebound, earlierVisit),
      /motion slot changed visit within recording/,
    )
  })
  for (const [name, corrupt, reason] of [
    [
      'another invocation',
      (events) => {
        events.find((e) => e.phase === 'motion-slot-settled').runId++
      },
      /changed author occurrence/,
    ],
    [
      'another runner',
      (events) => {
        events.find((e) => e.phase === 'motion-slot-settled').runnerId++
      },
      /changed author occurrence/,
    ],
    [
      'a different scene',
      (events) => {
        events.find((e) => e.phase === 'motion-slot-settled').scene = 's004'
      },
      /changed scene/,
    ],
    [
      'a missing runner',
      (events) => {
        for (const row of events) delete row.runnerId
      },
      /lacks actual script invocation/,
    ],
    [
      'another visit',
      (events) => {
        events.find((e) => e.phase === 'motion-slot-settled').sceneVisit++
      },
      /changed visit within recording/,
    ],
    [
      'a different queued direction',
      (events) => {
        const first = events.find((e) => e.phase === 'motion-slot-registered')
        for (const row of events.filter((row) => row.slotId === first.slotId)) {
          row.slot.dir = 'up'
          row.current.dir = 'up'
        }
      },
      /step slot direction differs/,
    ],
    [
      'a different queued endpoint',
      (events) => {
        for (const row of events.filter((row) => row.slot?.kind === 'move')) {
          row.slot.to = { ...row.slot.to, col: 131 }
          row.current.to = { ...row.slot.to }
        }
      },
      /move slot endpoint differs/,
    ],
    [
      'a different queued speed',
      (events) => {
        for (const row of events.filter((row) => row.slot?.kind === 'move')) {
          row.slot.speed = 'normal'
          row.current.speed = 'normal'
        }
      },
      /move slot speed differs/,
    ],
    [
      'a missing commit',
      (events) => {
        events.splice(
          events.findIndex((e) => e.phase === 'motion-slot-committed'),
          1,
        )
      },
      /acknowledgement contradicts commit/,
    ],
    [
      'a second acknowledgement',
      (events) => {
        const event = events.find((e) => e.phase === 'motion-slot-settled')
        events.push({ ...event, order: events.at(-1).order + 1 })
      },
      /changed after terminal/,
    ],
    [
      'a restarted cadence',
      (events) => {
        events.find(
          (e) => e.phase === 'motion-slot-registered' && e.slot.kind === 'move',
        ).slot.slowRestPending = false
      },
      /resumed cadence phase differs/,
    ],
  ]) {
    await t.test(`queue rejects ${name}`, () => {
      const changed = structuredClone(causes)
      corrupt(changed)
      assert.throws(() => verifyMotionSlotLifetimes(changed), reason)
    })
  }
  await t.test('immediate step drop requires authority over the actual target', () => {
    const dropped = structuredClone(proof.dropped[0])
    dropped.entity = 'constructor'
    dropped.occurrence.command.command.target.entity = dropped.entity
    dropped.occurrence.self.entity = dropped.entity
    dropped.lifecycle.authority = {}
    assert.throws(() => verifyMotionSlotLifetimes([dropped]), /drop lacks live authority/)
    dropped.lifecycle.authority = { constructor: { kind: 'script' } }
    assert.deepEqual(verifyMotionSlotLifetimes([dropped]).dropped, [dropped])
  })
})
