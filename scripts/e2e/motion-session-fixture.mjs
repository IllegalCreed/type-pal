import assert from 'node:assert/strict'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { tracedReforgeRuntime } from './story-runtime-test-fixture.mjs'

// Each test drives its own instrumented queue. World cadence and drawing
// belong to the caller, so these receipts can also represent an unfinished run.
export async function motionSession(t) {
  const server = await tracedReforgeRuntime(t)
  const { WorldMotionRuntime } = await server.ssrLoadModule('/src/world-motion-runtime.ts')
  const { ScriptRunnerCore } = await server.ssrLoadModule('/src/script-runner-core.ts')
  const { compileBaseScriptFlow } = await server.ssrLoadModule('/src/script-compiler-core.ts')
  const motion = new WorldMotionRuntime(100),
    causes = [],
    errors = []
  let order = 0,
    activeSignal
  const actor = { pos: { col: 0, row: 0, height: 0 } }
  const player = { pos: { col: 0, row: 0, height: 0 } }
  const nextOrder = () => ++order
  const pose = ({ pos }) => ({ state: { position: [pos.col, pos.row, pos.height], visible: true } })
  createScriptCausalObserver({
    append: (list, event) => {
      const copy = structuredClone({ ...event, order: nextOrder() })
      list.push(copy)
      causes.push(copy)
    },
    context: () => ({
      scene: 's003',
      sceneVisit: 1,
      tick: motion.worldTick,
      poses: { e62: pose(actor), party: pose(player) },
    }),
    snapshotGame() {},
    fail: (error) => errors.push(error),
    scenes: ['s003'],
  })
  globalThis.__openingCauseLifecycleSnapshot = () => ({
    activations: activeSignal ? [{ entity: 'e62', epoch: 1, signal: activeSignal }] : [],
    restored: [],
    authority: Object.fromEntries(motion.coordinator.authority),
  })
  const target = { scene: 's003', entity: 'e62' }
  function schedule(command, signal) {
    if (command.kind === 'moveParty')
      return motion.schedulePartyMove(command.to, command.speed, signal)
    if (command.kind !== 'stepEntity' && command.kind !== 'moveEntity') {
      assert.fail(`unsupported motion command: ${command.kind}`)
    }
    const input = {
      id: command.target.entity,
      sceneId: command.target.scene,
      signal,
      activation: { ownerId: target.entity, epoch: 1 },
    }
    if (command.kind === 'stepEntity')
      return motion.registerAutoStep({ ...input, dir: command.dir })
    return motion.registerMove({ ...input, source: 'auto', to: command.to, speed: command.speed })
  }

  async function start(command) {
    const timing = command.kind === 'moveParty' ? 'interactive' : 'auto'
    const controller = new AbortController()
    activeSignal = controller.signal
    const entered = Promise.withResolvers()
    let acknowledgement
    const flow = compileBaseScriptFlow(
      {
        kind: 'stages',
        initial: 'initial',
        stages: [{ id: 'initial', body: [command], next: { kind: 'complete' } }],
      },
      { timing, canonicalContentDigest: 'a'.repeat(64) },
    )
    const done = new ScriptRunnerCore(
      {
        execute(actual, context, signal) {
          assert.equal(context.timing, timing)
          const pending = schedule(actual, signal)
          entered.resolve()
          return pending.then((value) => {
            acknowledgement = value
          })
        },
      },
      controller.signal,
    ).runFlow(flow, { self: target, cursorController: { reachSafePoint: () => 'continue' } })
    await Promise.race([
      entered.promise,
      done.then(() => assert.fail('script ended without entering the motion host')),
    ])
    return {
      controller,
      done,
      slot:
        command.kind === 'moveParty' ? motion.partyMove : motion.coordinator.autoSlots.get('e62'),
      ack: () => acknowledgement,
    }
  }
  return { server, motion, actor, player, start, target, causes, errors, nextOrder }
}
