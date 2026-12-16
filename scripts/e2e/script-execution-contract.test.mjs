import assert from 'node:assert/strict'
import test from 'node:test'
import { expectedScriptCommands, verifyFiniteScriptRuns } from './script-execution-contract.mjs'
import { storyExecutionSpecifications } from './story-execution-specs.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('finite author model accepts actual compiler/runner entry and nested repetition; every lost command is a counterexample', async (t) => {
  const server = await storyRuntime(t)
  const { ScriptRunnerCore } = await server.ssrLoadModule('/src/script-runner-core.ts')
  const { compileBaseScriptFlow } = await server.ssrLoadModule('/src/script-compiler-core.ts')
  const target = { scene: 'room', entity: 'someone' }
  const flow = {
    kind: 'stages',
    initial: 'hello',
    stages: [
      {
        id: 'hello',
        entry: { prepare: [{ kind: 'takeEntity', target }], reveal: { kind: 'cut' } },
        body: [
          {
            kind: 'repeat',
            count: 2,
            label: 'editor-only label',
            body: [
              { kind: 'setEntityFacing', target, facing: 'left' },
              { kind: 'repeat', count: 2, body: [{ kind: 'setEntityFrame', target, frame: 1 }] },
            ],
          },
          { kind: 'releaseEntity' },
          { kind: 'stepEntity', target, dir: 'down' },
        ],
        next: { kind: 'complete' },
      },
    ],
  }
  const executed = []
  const runner = new ScriptRunnerCore(
    { execute: (command) => executed.push(command), revealSceneEntry: async () => {} },
    new AbortController().signal,
  )
  const events = []
  runner.onStep = (step) =>
    events.push({
      phase: 'command',
      engine: 'reforge',
      scene: 'room',
      sceneVisit: 1,
      order: events.length + 1,
      runId: 7,
      occurrence: {
        ...structuredClone(step),
        id: events.length + 1,
        self: null,
        timing: 'interactive',
        scope: 'flow',
      },
    })
  await runner.runFlow(
    compileBaseScriptFlow(flow, {
      timing: 'interactive',
      canonicalContentDigest: 'd'.repeat(64),
      allowSceneEntry: true,
    }),
    {
      runSceneEntry: true,
      allowSceneEntry: true,
      cursorController: { reachSafePoint: () => 'continue' },
    },
  )
  assert.equal(executed.length, 9)
  const specifications = [
    { name: 'arbitrary scene', scene: 'room', self: null, timing: 'interactive', flow },
  ]
  assert.equal(verifyFiniteScriptRuns(events, specifications)[0].commands, events.length)
  for (let i = 0; i < events.length; i++)
    assert.throws(
      () =>
        verifyFiniteScriptRuns(
          events.filter((_, j) => i !== j),
          specifications,
        ),
      /execution-transition|execution-complete/,
    )
  for (const mutate of [
    (copy) => copy.splice(2, 0, structuredClone(copy[2])),
    (copy) => {
      ;[copy[2], copy[3]] = [copy[3], copy[2]]
    },
    (copy) => {
      copy[2].occurrence.self = target
    },
    (copy) => {
      copy[2].occurrence.command.command.facing = 'right'
    },
    (copy) => {
      copy[1].occurrence.command.count++
    },
  ]) {
    const copy = structuredClone(events)
    mutate(copy)
    assert.throws(() => verifyFiniteScriptRuns(copy, specifications), /execution-/)
  }
  assert.throws(() => verifyFiniteScriptRuns([], specifications), /required finite run/)
})

test('a scene continuation must select a source automatic behavior after the same load settles', () => {
  const self = { scene: 'dock', entity: 'boat' }
  const target = { scene: 'dock', entity: 'rower' }
  const load = { kind: 'loadScene', scene: 'island' }
  const select = {
    kind: 'selectEntityBehavior',
    channel: 'auto',
    target,
    selection: { kind: 'use', value: 'row-away' },
  }
  const author = { kind: 'entity-behavior', ...self, channel: 'trigger', behavior: 'depart' }
  const spec = {
    name: 'dock departure',
    scene: 'dock',
    self,
    timing: 'interactive',
    author,
    continuationScene: 'island',
    flow: { kind: 'stages', initial: 'depart', stages: [{ id: 'depart', body: [load, select] }] },
  }
  const runner = { engine: 'reforge', runId: 1, activityId: 2, runnerId: 3 }
  const cause = (order, phase, scene, sceneVisit) => ({
    ...runner,
    order,
    phase,
    scene,
    sceneVisit,
  })
  const occurrence = (index, command) => ({
    id: index + 1,
    self,
    timing: 'interactive',
    scope: 'flow',
    path: ['depart', index],
    command: { kind: 'leaf', command },
  })
  const observedSelection = (selection) => ({
    script: { behaviors: { entities: { dock: { rower: { auto: { selection } } } } } },
  })
  const loading = { ...cause(2, 'command', 'dock', 1), occurrence: occurrence(0, load) }
  const pending = {
    ...cause(7, 'command', 'island', 2),
    occurrence: occurrence(1, select),
    world: observedSelection({ kind: 'disabled' }),
    worldSource: 'observe:causal',
  }
  const causes = [
    { ...cause(1, 'run-started', 'dock', 1), author },
    loading,
    { ...loading, ...cause(6, 'leaf-completed', 'island', 2), source: 'script-runner-core' },
    pending,
    {
      ...pending,
      ...cause(8, 'leaf-completed', 'island', 2),
      source: 'script-runner-core',
      world: observedSelection(select.selection),
    },
  ]
  const boundaries = ['materialized', 'ready'].map((phase, index) => ({
    kind: 'scene-lifecycle',
    phase,
    scene: 'island',
    sceneVisit: 2,
    order: 3 + index,
    source: `commit:scene-${phase}`,
  }))
  const [proved] = verifyFiniteScriptRuns(causes, [spec], boundaries)
  assert.deepEqual(proved.continuation, {
    scene: 'island',
    sceneVisit: 2,
    load: 2,
    materialized: 3,
    ready: 4,
    loaded: 6,
    command: 7,
    completed: 8,
  })
  for (const receipt of [pending, causes.at(-1)]) {
    const detached = causes.map((row) => (row === receipt ? { ...row, worldSource: null } : row))
    assert.throws(
      () => verifyFiniteScriptRuns(detached, [spec], boundaries),
      /arrival-selection-source/,
      receipt.phase,
    )
  }
  assert.throws(
    () => verifyFiniteScriptRuns(causes, [spec], boundaries.slice(0, 1)),
    /arrival-lifecycle/,
  )
  assert.throws(
    () =>
      verifyFiniteScriptRuns(
        causes.map((e) => (e === pending ? { ...e, order: 5 } : e)),
        [spec],
        boundaries,
      ),
    /arrival-order/,
  )
  assert.throws(
    () => verifyFiniteScriptRuns([...causes, { ...loading, runId: 99 }], [spec], boundaries),
    /arrival-owner/,
  )
  assert.throws(
    () =>
      verifyFiniteScriptRuns(
        causes.map((e) => (e === pending ? { ...e, runnerId: 6 } : e)),
        [spec],
        boundaries,
      ),
    /arrival-runner/,
  )
  assert.throws(
    () =>
      verifyFiniteScriptRuns([...causes, { ...pending, order: 5, runId: 99 }], [spec], boundaries),
    /arrival-selection/,
  )
  assert.throws(
    () =>
      verifyFiniteScriptRuns(
        causes.map((e) => (e.order === 8 ? { ...e, world: pending.world } : e)),
        [spec],
        boundaries,
      ),
    /arrival-selection/,
  )
})

test('all six independent author paths are supported before any matching recording is available', () => {
  for (const fragment of ['001', '002', '003', '004', '005', '006']) {
    const specs = storyExecutionSpecifications(fragment)
    assert(specs.length > 0, `missing authored paths in ${fragment}`)
    for (const spec of specs) assert(expectedScriptCommands(spec).length > 0, spec.name)
  }
  const spec = structuredClone(
    storyExecutionSpecifications('006').find((s) => s.name === '上岛后逍遥与张四告别'),
  )
  spec.flow.stages.find((s) => s.id === spec.flow.initial).body.unshift({ kind: 'futureEffect' })
  assert.throws(() => expectedScriptCommands(spec), /unsupported command/)
})

function finitePath(body, branches = {}) {
  return expectedScriptCommands({
    name: 'finite path',
    flow: { kind: 'stages', initial: 'first', stages: [{ id: 'first', body }] },
    branches,
  })
}

test('finite preflight excludes paths that would execute past a nested exit', () => {
  const stop = { kind: 'finishStep', next: { kind: 'complete' } }
  const turn = { kind: 'setEntityFacing', target: { scene: 'room', entity: 'cat' }, facing: 'left' }
  const branch = { kind: 'branch', cond: { kind: 'flag', flag: 'leave', is: true }, then: [stop] }
  const body = [{ kind: 'repeat', count: 2, body: [branch] }, turn]
  const path = JSON.stringify(['first', 0, 'body', 0])
  assert.deepEqual(
    finitePath(body, { [path]: 'else' }).map((step) => step.path),
    [
      ['first', 0],
      ['first', 0, 'body', 0],
      ['first', 0, 'body', 0],
      ['first', 1],
    ],
  )
  assert.throws(() => finitePath(body, { [path]: 'then' }), /early finish/)
  const script = {
    name: 'private script',
    scope: 'script',
    flow: {
      initial: '__script',
      stages: [{ id: '__script', body: [{ kind: 'returnScript' }, turn] }],
    },
  }
  assert.throws(() => expectedScriptCommands(script), /early return/)
})

test('finite preflight requires positive repeats that fit the recorder', () => {
  const repeat = (count) => ({ kind: 'repeat', count, body: [{ kind: 'wait', ms: 100 }] })
  assert.throws(() => finitePath([repeat(2 ** 32)]), /recording budget/)
  assert.throws(() => finitePath([repeat(0)]), /invalid repeat count/)
})
