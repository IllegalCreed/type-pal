import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import original from '../../data/extracted/events/all.json' with { type: 'json' }
import village from '../../projects/pal/content/scenes/s004.json' with { type: 'json' }
import { automaticTiming } from './automatic-timing-fixture.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

async function runtime(t, id) {
  const self = { scene: 's004', entity: `e${id}` }
  const server = await storyRuntime(t, 'workspace')
  const load = (path) => server.ssrLoadModule(`/packages/${path}`)
  const { createInitialGameState, npcFromEventObject } = await load('game/src/core/game-state.ts')
  const { setGlobalEvents, tickAutoScripts } = await load('game/src/core/event-system.ts')
  const play = await automaticTiming(server)
  const { walkTick, consumeScheduledMoveRest, restAfterMoveAttempt } = await load(
    'reforge/src/entity-walk.ts',
  )
  const { commitDurableMotionEndpoint, wakeDurableMotionEndpoint } = await load(
    'reforge/src/motion-runtime-wiring.ts',
  )
  const source = original.segments[0].commands
  t.after(() => setGlobalEvents([]))
  function game(entry, start, terminal, passes = 1) {
    setGlobalEvents(source)
    const gs = createInitialGameState({ x: 160, y: 112, facing: 'down' })
    gs.wNumScene = 5
    gs.allEventObjects = objects.eventObjects.map((o) => npcFromEventObject(o))
    const npc = Object.assign(gs.allEventObjects[id], {
      x: (start.col - start.row) * 16,
      y: (start.col + start.row) * 8,
      autoCursor: { ip: entry },
    })
    gs.npcs = [npc]
    const events = [],
      movements = []
    for (let tick = 0; tick < 4000; tick++) {
      gs.frameNum = tick
      const ip = npc.autoCursor.ip,
        command = source[ip]
      const before = [npc.x, npc.y]
      tickAutoScripts(gs)
      if (npc.x !== before[0] || npc.y !== before[1])
        movements.push({
          at: tick * 100,
          ip,
          foot: [npc.x / 32 + npc.y / 16, npc.y / 16 - npc.x / 32],
        })
      // Source opcode 0x0f commits both fields in the same dispatch. Observe
      // the two authored commands independently to catch a wait between them.
      if (command.op === 'raw' && command.opcode === 15) {
        events.push({ kind: 'pose', facing: npc.facing, at: tick * 100 })
        events.push({ kind: 'frame', frame: npc.scriptedFrame, at: tick * 100 })
      }
      if (command.op === 'raw' && [16, 17].includes(command.opcode) && npc.autoCursor.ip !== ip)
        events.push({
          kind: 'arrival',
          at: tick * 100,
          ip,
          to: [npc.x / 32 + npc.y / 16, npc.y / 16 - npc.x / 32],
        })
      if (ip === terminal && --passes === 0) return { events, movements }
    }
    assert.fail('source route did not reach its terminal')
  }
  async function reforge(body, start) {
    const pending = [],
      events = [],
      movements = []
    let position = { ...start }
    await play(
      body,
      self,
      (motion, now) => ({
        advance(slot) {
          assert.equal(slot.kind, 'move')
          const rest = consumeScheduledMoveRest(slot.speed, slot.slowRestPending)
          slot.slowRestPending = rest.restPending
          if (!rest.attempt) return
          const step = walkTick(position, slot.to, slot.speed)
          if (step.pos.col !== position.col || step.pos.row !== position.row)
            movements.push({
              at: now(),
              to: [slot.to.col, slot.to.row],
              foot: [step.pos.col, step.pos.row],
            })
          position = step.pos
          slot.slowRestPending = restAfterMoveAttempt(slot.speed)
          if (step.done) {
            commitDurableMotionEndpoint(motion.coordinator, self.entity, slot)
            events.push({ kind: 'arrival', at: now(), to: [position.col, position.row] })
            pending.push(() => wakeDurableMotionEndpoint(motion.coordinator, self.entity, slot))
          }
        },
        settle() {
          for (const wake of pending.splice(0)) wake()
        },
        execute(command, owner) {
          // The two routes can signal e82. This single-actor replay checks
          // the recipient only; its separate runner is outside the route.
          if (command.kind === 'selectEntityBehavior') {
            assert.deepEqual(command.target, { scene: self.scene, entity: 'e82' })
            return
          }
          assert.deepEqual(command.target, self, 'route command addressed to another entity')
          if (command.kind === 'moveEntity')
            return motion.registerMove({
              source: 'auto',
              id: self.entity,
              to: command.to,
              speed: command.speed,
              sceneId: self.scene,
              signal: owner,
              activation: { ownerId: self.entity, epoch: 1 },
            })
          if (command.kind === 'setEntityFacing') {
            events.push({ kind: 'pose', facing: command.facing, at: now() })
            return
          }
          assert.equal(command.kind, 'setEntityFrame')
          events.push({ kind: 'frame', frame: command.frame, at: now() })
        },
      }),
      { limitMs: 399900 },
    )
    return { events, movements }
  }
  return { game, reforge }
}

// Actual automatic op execution is the timing oracle. A move's duration is intentionally
// opaque: modern vector movement is approved. Pauses are measured FROM the actual arrival.
function arrivalRelative(events, release = 0) {
  let origin = release
  return events.map((event) => {
    if (event.kind === 'arrival') {
      origin = event.at
      return { kind: 'arrival', to: event.to }
    }
    if (event.kind === 'frame')
      return { kind: 'frame', frame: event.frame, afterArrivalMs: event.at - origin }
    return { kind: 'pose', facing: event.facing, afterArrivalMs: event.at - origin }
  })
}

test('Xianglan return preserves each source pose slot, without splitting a single atomic pose', async (t) => {
  const run = await runtime(t, 83),
    start = { col: 139.5, row: 34, height: 0 }
  const source = run.game(888, start, 35633)
  // Actual release precedes the first eligible source tick at L_888 by one native beat.
  const expected = arrivalRelative(source.events, -100)
  const body = village.entities.find((e) => e.id === 'e83').behaviors.auto['legacy-002'].flow
    .stages[0].body
  const actual = await run.reforge(body, start)
  const turningPoint = [139.5, 43.5]
  assert.deepEqual(
    arrivalRelative(actual.events.filter((event) => !isDeepStrictEqual(event.to, turningPoint))),
    expected,
  )
  const sourceSteps = source.movements.filter((step) => step.ip === 890)
  const terminal = actual.movements.findIndex((step) => isDeepStrictEqual(step.foot, [140, 44]))
  assert(terminal >= 0 && sourceSteps.length > 0, 'return route did not reach the source turn')
  const relativeSteps = (steps) =>
    steps.map(({ at, foot }) => ({
      elapsed: at - steps[0].at,
      foot: foot.map((axis) => Math.round(axis * 1e9) / 1e9),
    }))
  assert.deepEqual(
    relativeSteps(actual.movements.slice(0, terminal + 1)),
    relativeSteps(sourceSteps),
  )
  const early = structuredClone(body)
  early[0].ms = 100
  const premature = await run.reforge(early, start)
  assert.notEqual(arrivalRelative(premature.events)[0].afterArrivalMs, expected[0].afterArrivalMs)
  const before = JSON.parse(
    await readFile(
      new URL('../../packages/migrate/baselines/pal/content/scenes/s004.json', import.meta.url),
      'utf8',
    ),
  )
  const old = await run.reforge(
    before.entities.find((e) => e.id === 'e83').behaviors.auto['legacy-002'].flow.stages[0].body,
    start,
  )
  assert.notDeepEqual(
    arrivalRelative(old.events),
    expected,
    'the retained old timing must be rejected',
  )
})

test('Xianglan stroll preserves automatic pause, atomic pose and reset timing', async (t) => {
  const run = await runtime(t, 83),
    start = { col: 157, row: 50, height: 0 },
    source = run.game(1303, start, 1348, 2),
    body = village.entities.find((entity) => entity.id === 'e83').behaviors.auto.default.flow
      .stages[0].body[0].body,
    actual = await run.reforge([...body, ...body], start)
  const movements = (items, events, target) =>
    items.flatMap((move, index) => {
      const to = target(move)
      if (index && JSON.stringify(to) === JSON.stringify(target(items[index - 1]))) return []
      const previous = events.findLast((event) => event.at < move.at)
      return [{ to, afterBoundaryMs: move.at - (previous?.at ?? 0) }]
    })
  assert.deepEqual(
    movements(actual.movements, actual.events, (move) => move.to),
    movements(source.movements, source.events, (move) => {
      const [x, y, h] = original.segments[0].commands[move.ip].operands
      return [x + y + h, y - x]
    }),
  )
  assert.deepEqual(arrivalRelative(actual.events), arrivalRelative(source.events))
  for (const [index, command] of body.entries())
    if (command.kind === 'setEntityFacing')
      assert.equal(body[index + 1].kind, 'setEntityFrame', 'every source pose remains atomic')
  const pose = body.findIndex((command) => command.kind === 'setEntityFacing'),
    end = body.findIndex(
      (command) => command.kind === 'moveEntity' && command.to.col === 142 && command.to.row === 59,
    ),
    noRest = structuredClone(body.slice(0, end + 1)),
    sourcePose = source.events.find((event) => event.kind === 'pose'),
    sourceGap = source.movements.find((event) => event.at > sourcePose.at).at - sourcePose.at
  noRest[pose + 2].ms = 0
  const wrong = await run.reforge(noRest, start),
    wrongPose = wrong.events.find((event) => event.kind === 'pose')
  assert.notEqual(
    wrong.movements.find((event) => event.at > wrongPose.at).at - wrongPose.at,
    sourceGap,
    'removing the ordinary post-pose rest must be rejected',
  )
})

test('Xiulan return tail retains the slow pause and subsequent atomic pose slots', async (t) => {
  const run = await runtime(t, 84),
    start = { col: 157, row: 62, height: 0 },
    source = run.game(1374, start, 1386, 2),
    body = village.entities.find((entity) => entity.id === 'e84').behaviors.auto.default.flow
      .stages[0].body[0].body,
    entry = body.findIndex(
      (command) => command.kind === 'moveEntity' && command.to.col === 141 && command.to.row === 62,
    )
  assert(entry >= 0)
  const actual = await run.reforge([...body.slice(entry), ...body], start),
    boundary = (events) =>
      events.find((event) => event.kind === 'arrival' && event.to[0] === 99 && event.to[1] === 30),
    sourceStep = source.movements.find((move) => move.ip === 1381),
    actualStep = actual.movements.find((move) => move.to[0] === 98 && move.to[1] === 30)
  assert.equal(
    actualStep.at - boundary(actual.events).at,
    sourceStep.at - boundary(source.events).at,
    'the source wait2 before the final slow move cannot become an ordinary adjacent move',
  )
  assert.deepEqual(arrivalRelative(actual.events), arrivalRelative(source.events))
  const oldTail = structuredClone(body.slice(entry)),
    beforeLastMove = oldTail.findIndex(
      (command) => command.kind === 'moveEntity' && command.to.col === 99 && command.to.row === 30,
    )
  oldTail[beforeLastMove + 1].ms = 100
  const wrong = await run.reforge(oldTail, start)
  assert.notEqual(
    wrong.movements.find((move) => move.to[0] === 98 && move.to[1] === 30).at -
      boundary(wrong.events).at,
    sourceStep.at - boundary(source.events).at,
    'the old adjacent pause cannot pass as the original wait2',
  )
})
