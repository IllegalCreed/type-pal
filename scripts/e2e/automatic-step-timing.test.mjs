import assert from 'node:assert/strict'
import test from 'node:test'
import { automaticTiming } from './automatic-timing-fixture.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('automatic steps commit on eligible ticks and only the last pose is drawn', async (t) => {
  const server = await storyRuntime(t, 'workspace')
  const play = await automaticTiming(server)
  const { stepEntityPos } = await server.ssrLoadModule('/packages/reforge/src/entity-walk.ts')
  const target = { scene: 'room', entity: 'bird' }
  const step = { kind: 'stepEntity', target, dir: 'down' }
  const wait = { kind: 'wait', ms: 100 }
  const frame = { kind: 'setEntityFrame', target, frame: 0 }
  async function run(body, timing = {}) {
    let position = { col: 0, row: 0, height: 0 }
    const commits = [],
      draws = []
    await play(
      body,
      target,
      (motion, now) => ({
        advance(slot) {
          assert.equal(slot.kind, 'step')
          position = stepEntityPos(position, slot.dir)
          commits.push({
            kind: 'step',
            at: now(),
            tick: motion.worldTick,
            position: { ...position },
          })
          slot.commitAttempt()
          slot.resolve()
        },
        draw() {
          draws.push({ at: now(), last: commits.at(-1)?.kind })
        },
        execute(command, owner) {
          assert.deepEqual(command.target, target)
          if (command.kind === 'stepEntity')
            return motion.registerAutoStep({
              id: target.entity,
              sceneId: target.scene,
              dir: command.dir,
              signal: owner,
              activation: { ownerId: target.entity, epoch: 1 },
            })
          assert.equal(command.kind, 'setEntityFrame')
          commits.push({ kind: 'frame', at: now() })
        },
      }),
      { ...timing, limitMs: 1000 },
    )
    return { commits, draws }
  }
  const continuous = await run([step, step, wait, frame])
  assert.deepEqual(
    continuous.commits.map(({ kind, at }) => [kind, at]),
    [
      ['step', 100],
      ['step', 200],
      ['frame', 300],
    ],
  )
  assert.deepEqual(
    continuous.commits.filter((c) => c.kind === 'step').map((c) => c.position),
    [
      { col: 0, row: 0.25, height: 0 },
      { col: 0, row: 0.5, height: 0 },
    ],
  )
  assert(continuous.draws.some((draw) => draw.at === 200 && draw.last === 'step'))
  const doubled = await run([step, wait, step, wait, frame])
  assert.deepEqual(
    doubled.commits.map(({ kind, at }) => [kind, at]),
    [
      ['step', 100],
      ['step', 300],
      ['frame', 400],
    ],
  )
  const overwritten = await run([step, step, frame])
  assert.deepEqual(
    overwritten.commits.map(({ kind, at }) => [kind, at]),
    [
      ['step', 100],
      ['step', 200],
      ['frame', 200],
    ],
  )
  assert.deepEqual(
    overwritten.draws.filter((draw) => draw.at === 200),
    [{ at: 200, last: 'frame' }],
  )
  const phased = await run([step, step, wait, frame], { frameMs: 16, offset: 38 })
  assert.deepEqual(
    phased.commits.filter((c) => c.kind === 'step').map((c) => c.tick),
    [1, 2],
  )
  assert.equal(phased.commits[0].at, 102)
  assert.notEqual(
    phased.commits[0].at - 38,
    100,
    'a next-slot wait is not a fixed wall-clock 100ms promise',
  )
  const phasedDouble = await run([step, wait, step, wait, frame], { frameMs: 16, offset: 38 })
  assert.deepEqual(
    phasedDouble.commits.filter((c) => c.kind === 'step').map((c) => c.tick),
    [1, 3],
  )
})
