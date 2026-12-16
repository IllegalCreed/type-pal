import assert from 'node:assert/strict'
import test from 'node:test'
import objects from '../../data/extracted/data/event-objects.json' with { type: 'json' }
import { sourceAutomaticLanguage } from './automatic-language-contract.mjs'
import { verifyBoundSourceCalls } from './automatic-language-receipts.mjs'
import { evidenceObserverScript } from './evidence-recorder.mjs'
import { verifyGameAutoBatches, verifyGameAutoCycles } from './game-auto-contract.mjs'
import { installOpeningMatrix } from './opening-matrix-observer.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { tracedStoryRuntime } from './story-runtime-test-fixture.mjs'

test('the native Game batch cannot borrow a command or a return from a neighbouring NPC or visit', async (t) => {
  const server = await tracedStoryRuntime(t, 'game')
  const { createInitialGameState, npcFromEventObject } =
    await server.ssrLoadModule('/src/core/game-state.ts')
  const api = await server.ssrLoadModule('/src/core/event-system.ts')
  const host = { __e2eGameLeaderSprite: () => 2 }
  new Function(
    'globalThis',
    evidenceObserverScript(installOpeningMatrix, createScriptCausalObserver),
  )(host)
  globalThis.__openingCauseGame = host.__openingCauseGame
  const state = createInitialGameState({ x: 160, y: 112, facing: 'down' })
  state.wNumScene = 2
  state.allEventObjects = objects.eventObjects.map((o) => npcFromEventObject(o))
  state.npcs = [10, 11].map((id) =>
    Object.assign(state.allEventObjects[id], {
      id,
      x: id * 16,
      y: 112,
      spriteNum: 1,
      sState: 1,
      sVanishTime: 0,
      autoLabel: 'L_0',
      facing: 'down',
      scriptedFrame: 0,
      nSpriteFrames: 3,
      autoCursor: { ip: 0 },
    }),
  )
  const commands = [{ op: 'raw', opcode: 0x87, operands: [0, 0, 0], label: 'L_0' }, { op: 'end' }]
  api.setGlobalEvents(commands)
  t.after(() => api.setGlobalEvents([]))
  api.tickAutoScripts(state)
  const trace = host.__readOpeningMatrix()
  assert.deepEqual(trace.errors, [])
  assert.deepEqual(
    state.npcs.map((actor) => actor.scriptedFrame),
    [1, 1],
  )
  // Drive the production batch directly. No exploration/mode invocation
  // is manufactured for this isolated call.
  const verify = (raw) =>
    verifyGameAutoCycles(
      raw,
      [
        { scene: 's001', entity: 'e10' },
        { scene: 's001', entity: 'e11' },
      ],
      verifyGameAutoBatches(raw, commands, { requireCaller: false }),
      commands,
    )
  const cycles = verify(trace)
  assert.deepEqual(
    cycles.map((call) => call.actor),
    ['e10', 'e11'],
  )
  for (const [phase, key] of [
    ['auto-before', 'batchId'],
    ['command', 'actor'],
    ['auto-step', 'actor'],
    ['auto-step', 'sceneVisit'],
    ['auto-step', 'batchId'],
  ]) {
    const index = trace.causes.findIndex((event) => event.phase === phase && event.actor === 10)
    const event = trace.causes[index]
    assert(Number.isSafeInteger(event[key]))
    const variant = { causes: trace.causes.with(index, { ...event, [key]: event[key] + 1 }) }
    assert.throws(
      () => verify(variant),
      /automatic (invocation|dispatch|return) (outside|changed)/,
      `${phase} ${key}`,
    )
  }

  // Both actors run the same instruction. A correct graph alone cannot
  // tell which actor actually produced a pair of boundary observations.
  const [first, second] = cycles
  const graphs = { label: 'L_0', source: sourceAutomaticLanguage(commands, 0) }
  const prove = (call) =>
    verifyBoundSourceCalls(trace, { scene: 's001', entity: 'e10' }, graphs, [call], commands)
  assert.deepEqual(prove(first), [
    { sceneVisit: first.sceneVisit, from: first.from, to: first.to, commands: [0] },
  ])
  assert.throws(
    () => prove({ ...first, from: second.from, to: second.to }),
    /detached from actual call/,
  )
})
