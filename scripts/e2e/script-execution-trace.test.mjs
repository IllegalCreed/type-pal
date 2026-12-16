import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { readOwnEntry } from '../../packages/reforge/src/scene-entity-values.ts'
import { verifyBoundAutomaticRuns } from './automatic-language-receipts.mjs'
import { checkOccurrenceLineage } from './causal-recording-contract.mjs'
import { checkLoopControl } from './loop-control-contract.mjs'
import { collector, pageLifecycleRuntime } from './opening-runtime-fixture.mjs'
import { instrumentOpeningTrace } from './opening-trace-plugin.mjs'
import { verifyRestoredPosition } from './restored-automatic-cycle.mjs'
import { checkScriptInvocations } from './script-invocation-contract.mjs'
import { checkStoryExecutions } from './story-execution-contract.mjs'
import { verifyStoryHolds } from './story-hold-schedule.mjs'
import { verifyStoryWaits } from './story-presentation-intent.mjs'
import { completedWorldDraw } from './world-draw-test-fixture.mjs'

test('actual parent/child invocation, sequential runner reuse and inherited effect retain distinct causal identities', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { ScriptProjectRuntime } = await server.ssrLoadModule(
    '/packages/reforge/src/runtime-script-project.ts',
  )
  const { ScriptRunnerCore } = await server.ssrLoadModule(
    '/packages/reforge/src/script-runner-core.ts',
  )
  const { compileBaseScriptFlow } = await server.ssrLoadModule(
    '/packages/reforge/src/script-compiler-core.ts',
  )
  const { RuntimeFrameSession } = await server.ssrLoadModule(
    '/packages/reforge/src/runtime-frame-session.ts',
  )
  const { inheritScriptWork } = await server.ssrLoadModule(
    '/packages/reforge/src/script-work-queue.ts',
  )
  const { buildEntityLifecycleReferenceIndex, emptyWorldScriptState } = await server.ssrLoadModule(
    '/packages/content/src/index.ts',
  )
  const target = { scene: 's001', entity: 'e11' },
    parent = { scene: 's001', entity: 'e10' },
    signal = new AbortController().signal,
    childSignal = new AbortController().signal,
    frames = new RuntimeFrameSession(100),
    digest = 'd'.repeat(64)
  host.__e2eSceneBoundary({ scene: 's001' })
  const scene = {
    id: 's001',
    mapId: 'map',
    entry: { pos: { col: 0, row: 0, height: 0 }, facing: 'down' },
    entities: [
      {
        id: 'e11',
        zone: true,
        pos: { col: 2, row: 2, height: 0 },
        pages: [{ id: 'normal', label: 'normal', trigger: 'talk' }],
        initialPage: 'normal',
        behaviors: {
          trigger: {
            talk: {
              label: 'talk',
              order: 0,
              flow: {
                kind: 'stages',
                initial: 'first',
                stages: [
                  {
                    id: 'first',
                    body: [{ kind: 'setFlag', flag: 'capture', value: true }],
                    next: 'again',
                  },
                  {
                    id: 'again',
                    body: [
                      {
                        kind: 'branch',
                        cond: { kind: 'flag', flag: 'capture', is: true },
                        then: [{ kind: 'setEntityState', target, state: 0 }],
                        else: [{ kind: 'setEntityState', target, state: 2 }],
                      },
                    ],
                    next: { kind: 'complete' },
                  },
                ],
              },
            },
          },
        },
      },
    ],
  }
  const world = {
    party: [],
    inventory: [],
    learnedSkills: {},
    money: 0,
    script: emptyWorldScriptState(),
  }
  let detach, timer
  const runtime = new ScriptProjectRuntime({ sharedScripts: {} }, world, digest, {
    lifecycleReferences: buildEntityLifecycleReferenceIndex([scene]),
    currentSceneId: () => scene.id,
    currentSceneSessionId: () => 1,
    scene: () => scene,
    executeEffect(command, _context, receivedSignal) {
      assert.equal(receivedSignal, signal)
      if (command.kind === 'setFlag' && command.flag === 'capture')
        detach = inheritScriptWork(receivedSignal, childSignal)
      if (command.kind === 'setFlag' && command.flag === 'tail') {
        timer = frames.wait(10, childSignal)
        detach()
      }
    },
    query: {
      hasItem: () => false,
      ownsItem: () => false,
      itemEquipped: () => false,
      allFullHp: () => true,
      money: () => 0,
      inParty: () => false,
      entityInScene: () => true,
      entitiesNear: () => false,
      facingEntity: () => true,
    },
    wait: (ms, owner) => frames.wait(ms, owner),
    waitWorldTick: async () => {},
    yieldMacroTask: async () => {},
    confirm: async () => true,
    startBattle: async () => 'victory',
    teleportOut: async () => false,
  })
  await runtime.runCommands(
    [
      { kind: 'runEntityTrigger', target },
      { kind: 'setFlag', flag: 'tail', value: true },
    ],
    { signal, self: parent },
  )
  assert.deepEqual(world.script.flags, { capture: true, tail: true })
  assert(timer)
  frames.clearWaits()
  await timer
  const nested = host.__readOpeningMatrix()
  assert.deepEqual(nested.errors, [])
  const starts = nested.causes.filter((e) => e.phase === 'run-started'),
    commands = nested.causes.filter((e) => e.phase === 'command'),
    wait = nested.causes.filter((e) => e.phase.startsWith('wait-'))
  assert.equal(starts.length, 2)
  assert.equal(starts[0].activityId, starts[1].activityId)
  assert.notEqual(starts[0].runId, starts[1].runId)
  assert.notEqual(starts[0].runnerId, starts[1].runnerId)
  assert.equal(starts[1].parentRunId, starts[0].runId)
  assert.equal(starts[1].parentOccurrence, commands[0].occurrence.id)
  assert.deepEqual(
    commands.map((e) => e.occurrence.self),
    [parent, target, parent],
  )
  assert.deepEqual(
    wait.map((e) => e.runId),
    [starts[1].runId, starts[1].runId],
  )
  assert(wait.every((e) => e.occurrence.id === commands[1].occurrence.id))
  const check = (trace) => {
    for (const proof of [checkScriptInvocations(trace), checkOccurrenceLineage(trace)])
      assert.equal(proof.status, 'proved', JSON.stringify(proof))
  }
  check(nested)
  const completion = nested.causes.find(
    (e) => e.phase === 'leaf-completed' && e.runId === starts[0].runId,
  )
  assert(completion)
  for (const insertBefore of [
    nested.causes.find((e) => e.phase === 'run-ended' && e.runId === starts[1].runId).order,
    nested.causes.at(-1).order + 2,
    completion.order + 1,
  ]) {
    const wrong = structuredClone(nested)
    for (const e of wrong.causes) e.order *= 4
    wrong.causes.push({ ...structuredClone(completion), order: insertBefore * 4 - 1 })
    wrong.causes.sort((a, b) => a.order - b.order)
    const proof = checkScriptInvocations(wrong)
    assert.equal(proof.status, 'rejected', `invalid completion at ${insertBefore}`)
    assert(proof.witness.before.order < proof.witness.event.order)
  }
  for (const [rule, corrupt, lineageRule] of [
    [
      'invocation-start-present',
      (events) =>
        events.splice(
          events.findIndex((e) => e.phase === 'run-started'),
          1,
        ),
    ],
    [
      'child-call-lineage',
      (events) =>
        events.splice(
          events.findIndex((e) => e.phase === 'call-started'),
          1,
        ),
    ],
    [
      'invocation-stable-identity',
      (events) => {
        events.find((e) => e.phase === 'run-ended').runId = starts[0].runId
      },
      'receipt-after-dispatch',
    ],
    [
      'deferred-owner-stable',
      (events) => {
        events.find((e) => e.phase === 'wait-end').runId = starts[0].runId
      },
      'receipt-after-dispatch',
    ],
    [
      'root-call-lineage',
      (events) => {
        for (const event of events.filter((e) => e.runId === starts[1].runId))
          for (const key of ['parentRunId', 'parentOccurrence', 'callId']) event[key] = null
      },
    ],
    [
      'fresh-call',
      (events) => {
        for (const event of events) {
          if (['call-started', 'call-ended'].includes(event.phase)) event.target = parent
          if (event.phase === 'run-started' && event.runId === starts[1].runId) event.self = parent
        }
      },
    ],
    [
      'deferred-owner-stable',
      (events) => {
        const end = events.find((e) => e.phase === 'wait-end')
        for (const key of [
          'runId',
          'activityId',
          'runnerId',
          'parentRunId',
          'parentOccurrence',
          'callId',
          'occurrence',
        ])
          end[key] = structuredClone(commands[2][key])
      },
    ],
  ]) {
    const copy = structuredClone(nested)
    corrupt(copy.causes)
    const proof = checkScriptInvocations(copy)
    assert.equal(proof.status, rule === 'invocation-start-present' ? 'unknown' : 'rejected')
    assert.equal(proof.witness.rule, rule)
    if (lineageRule) assert.equal(checkOccurrenceLineage(copy).witness.rule, lineageRule)
  }
  // Same runner and signal may start a new invocation, including a legal empty stage.
  const runner = new ScriptRunnerCore({ execute() {} }, signal)
  const flow = compileBaseScriptFlow(
    {
      kind: 'stages',
      initial: 'empty',
      stages: [{ id: 'empty', body: [], next: { kind: 'complete' } }],
    },
    { timing: 'auto', canonicalContentDigest: digest },
  )
  const options = { cursorController: { reachSafePoint: () => 'continue' } }
  await runner.runFlow(flow, options)
  await runner.runFlow(flow, options)
  const repeat = host.__readOpeningMatrix(),
    reused = repeat.causes.filter((e) => e.phase === 'run-started').slice(-2)
  assert.notEqual(reused[0].runId, reused[1].runId)
  assert.equal(reused[0].runnerId, reused[1].runnerId)
  assert.equal(reused.length, 2)
  assert(reused.every((e) => e.occurrence === null && e.parentRunId === null))
  check(repeat)
  await runner.runFlow(flow, { ...options, cursor: { kind: 'completed' } })
  assert.equal(
    host.__readOpeningMatrix().causes.length,
    repeat.causes.length,
    'completed cursor does not invent a runner invocation',
  )
  await runtime.runEntityBehavior(scene, target.entity, 'trigger', { signal })
  const privateBody = [
    {
      kind: 'branch',
      cond: { kind: 'not', cond: { kind: 'flag', flag: 'capture', is: true } },
      then: [{ kind: 'setEntityState', target, state: 2 }],
      else: [{ kind: 'setEntityState', target, state: 1 }],
    },
  ]
  await runtime.runItemPrivateScript(
    {
      test: {
        use: { effects: [{ kind: 'itemPrivateScript', script: { id: 'use', body: privateBody } }] },
      },
    },
    'test',
    'use',
    { signal },
  )
  assert.equal(world.script.entityState.s001.e11, 1)
  const specifications = [
    {
      name: 'second trigger stage',
      scene: scene.id,
      self: target,
      timing: 'interactive',
      stage: 'again',
      flow: scene.entities[0].behaviors.trigger.talk.flow,
      author: {
        kind: 'entity-behavior',
        scene: scene.id,
        entity: target.entity,
        channel: 'trigger',
        behavior: 'talk',
      },
      branches: { '["again",0]': 'then' },
    },
    {
      name: 'private successful branch',
      scene: scene.id,
      self: null,
      timing: 'interactive',
      scope: 'script',
      flow: { initial: '__script', stages: [{ id: '__script', body: privateBody }] },
      author: { kind: 'item-private', item: 'test', script: 'use' },
      branches: { '["__script",0]': 'else' },
    },
  ]
  const complete = host.__readOpeningMatrix()
  check(complete)
  const proof = checkStoryExecutions(complete, 'fixture', specifications)
  assert.equal(proof.status, 'proved', JSON.stringify(proof))
  assert.equal(proof.final.executions.length, specifications.length)
  for (const execution of proof.final.executions) {
    for (const [rule, mutate] of [
      ['required-author-execution', (events) => events.filter((e) => e.runId !== execution.runId)],
      ['required-author-execution', (events) => events.filter((e) => e.order !== execution.last)],
      [
        'successful-story-run',
        (events) => {
          events.find((e) => e.order === execution.end).resolved = false
          return events
        },
      ],
      [
        'required-author-execution',
        (events) => {
          events.find((e) => e.runId === execution.runId && e.phase === 'run-started').author.kind =
            'wrong'
          return events
        },
      ],
    ]) {
      const copy = structuredClone(complete)
      copy.causes = mutate(copy.causes)
      const result = checkStoryExecutions(copy, 'fixture', specifications)
      assert.equal(result.status, 'rejected')
      assert.equal(result.witness.rule, rule)
    }
  }
})

test('actual main position writer and sparse collector prove an unchanged factory restoration without inventing a change', async () => {
  const file = 'packages/reforge/src/main.ts'
  const source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const code = instrumentOpeningTrace(source, file).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  let declaration
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'applyWorldEntityPositionToScene')
      declaration = node
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert(declaration)
  for (const dx of [0, 1]) {
    const host = collector(),
      rootPosition = [60, -23, 0],
      capturedPosition = [60 + dx, -23, 0],
      entity = { id: 'e11', pos: { col: 60, row: -23, height: 0 } },
      canonical = { col: capturedPosition[0], row: -23, height: 0 },
      world = { script: { entityPos: { s001: { e11: canonical } } } },
      snapshot = (source) =>
        host.__openingMatrixPoint(source, {
          scene: 's001',
          actors: { e11: { position: Object.values(entity.pos) } },
        })
    snapshot('commit:scene-materialized')
    snapshot('before:scene-projection')
    const actual = new Function(
      'activeScene',
      'runtimeScript',
      'readOwnEntry',
      'syncRuntimeScriptScratch',
      'clearEntityGait',
      'motion',
      'clearMotionStick',
      '__openingPoint',
      ts.transpile(`${declaration.getText(ast)};return applyWorldEntityPositionToScene;`, {
        target: ts.ScriptTarget.ES2022,
      }),
    )(
      { scene: { id: 's001', entities: [entity] } },
      { entityPos: { e11: canonical } },
      readOwnEntry,
      () => {},
      () => {},
      { discardRestoredMove() {} },
      () => {},
      snapshot,
    )
    actual('e11')
    snapshot('commit:scene-ready')
    const trace = host.__readOpeningMatrix(),
      staging = trace.actors.filter((event) => event.id === 'e11'),
      projecting = trace.lifecycle.find((event) => event.phase === 'projecting'),
      ready = trace.lifecycle.find((event) => event.phase === 'ready'),
      inputs = {
        entity: 'e11',
        scene: 's001',
        rootPosition,
        capturedPosition,
        projecting,
        projection: { order: ready.order, world },
        ownOrder: ready.order,
      }
    assert.deepEqual(trace.errors, [])
    assert.deepEqual(Object.values(entity.pos), capturedPosition)
    assert.equal(staging.filter((event) => event.source === 'commit:entity.pos').length, dx)
    assert.equal(
      verifyRestoredPosition(staging, inputs).kind,
      dx ? 'position-change' : 'unchanged-factory-position',
    )
    if (dx)
      assert.throws(
        () =>
          verifyRestoredPosition(
            staging.filter((event) => event.source !== 'commit:entity.pos'),
            inputs,
          ),
        /lacks own position restoration/,
      )
    else {
      const wrong = structuredClone(inputs)
      wrong.projection.world.script.entityPos.s001.e11.col++
      assert.throws(() => verifyRestoredPosition(staging, wrong), /canonical position/)
      const moved = structuredClone(staging)
      moved[0].state.position[0]++
      assert.throws(() => verifyRestoredPosition(moved, inputs), /moved during staging/)
    }
  }
})

test('native loop words preserve lexical transfers, ambiguous branches, restored frames and end kinds', async (t) => {
  const { server, host } = await pageLifecycleRuntime(t)
  const { RuntimeFrameSession } = await server.ssrLoadModule(
    '/packages/reforge/src/runtime-frame-session.ts',
  )
  const { ScriptRunnerCore } = await server.ssrLoadModule(
    '/packages/reforge/src/script-runner-core.ts',
  )
  const { compileBaseScriptFlow } = await server.ssrLoadModule(
    '/packages/reforge/src/script-compiler-core.ts',
  )
  const self = { scene: 's001', entity: 'e10' },
    digest = 'a'.repeat(64)
  host.__openingMatrixPoint('render:world', {
    scene: 's001',
    actors: {},
    renderEvidence: completedWorldDraw(),
  })
  const wait = (ms) => ({ kind: 'wait', ms })
  const loop = (body) => ({ kind: 'loop', mode: 'forever', body })
  let world = {},
    activation = null
  for (const [key, value] of Object.entries({
    __openingCauseSnapshot: () => host.__openingCauseWorld(world),
    __openingCauseLifecycleSnapshot: () => ({
      activations: activation ? [activation] : [],
      restored: [],
    }),
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    globalThis[key] = value
    host[key] = value
    t.after(() => {
      if (before) Object.defineProperty(globalThis, key, before)
      else delete globalThis[key]
    })
  }
  async function record(body, { resume = null, live = false } = {}) {
    const flow = {
      kind: 'stages',
      initial: 'initial',
      stages: [{ id: 'initial', body, next: { kind: 'complete' } }],
    }
    const scenes = {
      s001: { entities: [{ id: 'e10', behaviors: { auto: { default: { flow } } } }] },
    }
    const controller = new AbortController()
    const frames = new RuntimeFrameSession(100)
    activation = { ...self, sceneSession: 'test-session', epoch: 1, signal: controller.signal }
    world = {
      script: {
        entityState: {},
        behaviors: {
          entities: {
            s001: {
              e10: {
                auto: {
                  cursor: {
                    behavior: 'default',
                    at: { kind: 'stage', stage: 'initial' },
                    ...(resume ? { resume } : {}),
                  },
                },
              },
            },
          },
        },
      },
    }
    const runner = new ScriptRunnerCore(
      {
        gameplayNow: () => 0,
        evalCondition: () => false,
        yieldMacroTask: async () => {},
        execute: (command, _context, signal) =>
          live ? frames.wait(command.ms, signal) : undefined,
      },
      controller.signal,
    )
    host.__openingCauseBinding(runner, {
      kind: 'entity-behavior',
      ...self,
      channel: 'auto',
      behavior: 'default',
      sceneSession: 'test-session',
    })
    const before = host.__readOpeningMatrix().causes.length
    host.__openingCauseAuto('auto-started', controller.signal, {
      entity: self.entity,
      epoch: 1,
      sceneSession: 'test-session',
    })
    const execution = runner.runFlow(
      compileBaseScriptFlow(flow, { timing: 'auto', canonicalContentDigest: digest }),
      {
        self,
        cursor: { kind: 'stage', stage: 'initial' },
        ...(resume ? { resume } : {}),
        cursorController: {
          reachSafePoint: () => 'continue',
          checkpointEnabled: true,
          checkpoint: () => 'continue',
        },
      },
    )
    if (live) {
      await new Promise(setImmediate)
      host.__openingMatrixPoint('render:world', {
        scene: 's001',
        actors: {},
        renderEvidence: completedWorldDraw({ atMs: 0 }),
      })
    } else await execution
    const observed = host.__readOpeningMatrix()
    const trace = {
      causes: observed.causes.slice(before),
      worldRenders: live ? observed.worldRenders.slice(-1) : [],
      renderScope: {
        afterOrder: -1,
        throughOrder: live ? observed.worldRenders.at(-1).order : observed.causes.at(-1).order,
      },
    }
    let aborted
    if (live) {
      controller.abort()
      await assert.rejects(execution, { name: 'AbortError' })
      aborted = { causes: host.__readOpeningMatrix().causes.slice(before) }
    }
    return { trace, aborted, scenes }
  }
  const { trace, scenes } = await record([
    {
      kind: 'repeat',
      id: 'outer',
      count: 2,
      body: [
        loop([
          {
            kind: 'branch',
            cond: { kind: 'chance', percent: 50 },
            then: [wait(0), wait(1), { kind: 'breakLoop' }],
            else: [wait(0), wait(2), { kind: 'breakLoop' }],
          },
        ]),
        wait(3),
        loop([{ kind: 'continueLoop', loop: 'outer' }]),
        wait(999),
      ],
    },
    { kind: 'finishStep', next: { kind: 'complete' } },
  ])
  const verify = (raw, definitions = scenes) => checkLoopControl(raw, definitions)
  // An explicitly bound automatic language owes its complete control word even
  // when it contains only repeat, with no forever-loop command to select it.
  const repeated = await record([
    { kind: 'repeat', count: 2, body: [wait(100)] },
    { kind: 'finishStep', next: { kind: 'complete' } },
  ])
  const verifyRepeat = (raw) =>
    checkLoopControl(raw, repeated.scenes, {
      requiredAuthors: [{ ...self, channel: 'auto', behavior: 'default' }],
    })
  const repeatProof = verifyRepeat(repeated.trace)
  assert.equal(repeatProof.status, 'proved')
  assert.equal(repeatProof.checked, 1)
  const binding = { ...self, channel: 'auto', behavior: 'default', stage: 'initial' }
  assert.equal(
    verifyBoundAutomaticRuns(repeated.trace, [binding], repeated.scenes).starts.length,
    1,
  )
  assert.throws(
    () =>
      verifyBoundAutomaticRuns(
        repeated.trace,
        [{ ...binding, stage: 'another-canonical-stage' }],
        repeated.scenes,
      ),
    /unproved stage/,
  )
  const missingIteration = structuredClone(repeated.trace)
  const secondWait = missingIteration.causes.filter(
    (event) => event.phase === 'command' && event.occurrence.command.command?.kind === 'wait',
  )[1]
  missingIteration.causes = missingIteration.causes.filter(
    (event) => event.occurrence?.id !== secondWait.occurrence.id,
  )
  assert.equal(verifyRepeat(missingIteration).status, 'rejected')
  const loopProof = verify(trace)
  assert.equal(loopProof.status, 'proved')
  assert.equal(loopProof.checked, 1)
  for (const corrupt of [
    (copy) => {
      const e = copy.causes.find(
        (e) => e.phase === 'command' && e.occurrence.command.kind === 'breakLoop',
      )
      copy.causes = copy.causes.filter((x) => x !== e)
    },
    (copy) => {
      copy.causes.find(
        (e) => e.phase === 'command' && e.occurrence.command.kind === 'continueLoop',
      ).occurrence.command.loop = 'missing'
    },
    (copy) => {
      copy.causes.find(
        (e) => e.phase === 'command' && e.occurrence.command.command?.ms === 3,
      ).occurrence.path = ['initial', 1]
    },
    (copy) => {
      copy.causes = copy.causes.filter((e) => e.phase !== 'stage-settled')
    },
    (copy) => {
      const e = copy.causes.findLast((e) => e.phase === 'leaf-completed')
      copy.causes = copy.causes.filter((x) => x !== e)
    },
    (copy) => {
      copy.causes.find((e) => e.phase === 'run-ended').aborted = true
    },
    (copy) => {
      copy.causes.find(
        (e) => e.phase === 'command' && e.occurrence.command.kind === 'branch',
      ).engine = 'game'
    },
    (copy) => {
      copy.causes.find((e) => e.phase === 'command' && e.occurrence.command.kind === 'branch')
        .activityId++
    },
  ]) {
    const copy = structuredClone(trace)
    corrupt(copy)
    assert.equal(verify(copy).status, 'rejected', String(corrupt))
  }
  for (const count of [1, 3]) {
    const changed = structuredClone(scenes)
    changed.s001.entities[0].behaviors.auto.default.flow.stages[0].body[0].count = count
    assert.equal(verify(trace, changed).status, 'rejected')
  }
  const resumedBody = [
    { kind: 'repeat', count: 2, body: [loop([wait(11), { kind: 'breakLoop' }]), wait(33)] },
  ]
  for (const index of [0, 2]) {
    const resume = {
      digest,
      frames: [
        { index: 0, control: { kind: 'repeat', iteration: 2 } },
        { index: 0, control: { kind: 'loop', phase: 'body' } },
        { index },
      ],
    }
    const result = await record(resumedBody, { resume })
    assert.equal(verify(result.trace, result.scenes).status, 'proved')
    const wrong = structuredClone(result.trace)
    const start = wrong.causes.find((e) => e.phase === 'run-started')
    start.resume.frames[0].control.iteration = 1
    start.world.script.behaviors.entities.s001.e10.auto.cursor.resume.frames[0].control.iteration = 1
    assert.equal(verify(wrong, result.scenes).status, 'rejected')
  }
  const deepBody = [
    {
      kind: 'repeat',
      count: 2,
      body: [
        loop([
          {
            kind: 'branch',
            cond: { kind: 'chance', percent: 50 },
            then: [
              loop([
                {
                  kind: 'branch',
                  cond: { kind: 'chance', percent: 50 },
                  then: [wait(11), { kind: 'breakLoop' }],
                  else: [wait(12), { kind: 'breakLoop' }],
                },
              ]),
              { kind: 'breakLoop' },
            ],
            else: [{ kind: 'breakLoop' }],
          },
        ]),
        wait(33),
      ],
    },
  ]
  const deepResume = {
    digest,
    frames: [
      { index: 0, control: { kind: 'repeat', iteration: 2 } },
      { index: 0, control: { kind: 'loop', phase: 'body' } },
      { index: 0, control: { kind: 'branch', arm: 'then' } },
      { index: 0, control: { kind: 'loop', phase: 'body' } },
      { index: 0, control: { kind: 'branch', arm: 'else' } },
      { index: 0 },
    ],
  }
  const deep = await record(deepBody, { resume: deepResume })
  assert.equal(verify(deep.trace, deep.scenes).status, 'proved')
  for (const mutate of [
    (resume) => {
      resume.digest = 'b'.repeat(64)
    },
    (resume) => {
      resume.frames.at(-1).index = 1
    },
    (resume) => {
      resume.frames[2].control.arm = 'else'
    },
    (resume) => {
      resume.frames.at(-1).index = 99
    },
    (resume) => {
      resume.frames.at(-1).control = { kind: 'leaf', command: 'wait', phase: 'wait' }
    },
    (resume) => {
      resume.frames.push(...Array.from({ length: 257 }, () => ({ index: 0 })))
    },
    (resume) => {
      resume.frames[0].control.extra = true
    },
  ]) {
    const changed = structuredClone(deep.trace),
      start = changed.causes.find((e) => e.phase === 'run-started')
    mutate(start.resume)
    start.world.script.behaviors.entities.s001.e10.auto.cursor.resume = structuredClone(
      start.resume,
    )
    assert.equal(verify(changed, deep.scenes).status, 'rejected')
  }
  const lostResume = structuredClone(trace)
  lostResume.causes.find(
    (e) => e.phase === 'run-started',
  ).world.script.behaviors.entities.s001.e10.auto.cursor.resume = deepResume
  assert.equal(verify(lostResume).status, 'rejected')
  const prefix = await record([loop([wait(10)])], { live: true })
  const holds = {
    waits: verifyStoryWaits(prefix.trace),
    dialogues: [],
    motion: [],
    partyMotion: [],
  }
  const mixed = { ...prefix.trace, causes: [...trace.causes, ...prefix.trace.causes] }
  // A completed earlier invocation cannot own the live loop's sole wait or paint.
  const waitCommand = prefix.trace.causes.find(
    (e) => e.phase === 'command' && e.occurrence.command.command?.kind === 'wait',
  )
  const [liveDraw] = prefix.trace.worldRenders
  const held = verifyStoryHolds(mixed, [self], holds)
  assert.deepEqual(held, [
    {
      order: liveDraw.order,
      renderId: liveDraw.renderId,
      reasons: [{ runId: waitCommand.runId, kind: 'wait', order: waitCommand.order }],
    },
  ])
  const stale = trace.causes.find(
    (e) => e.phase === 'command' && e.occurrence.command.command?.kind === 'wait',
  )
  assert.notEqual(stale.runId, waitCommand.runId)
  const borrowed = holds.waits.map((wait) => ({ ...wait, runId: stale.runId }))
  assert.throws(
    () => verifyStoryHolds(mixed, [self], { ...holds, waits: borrowed }),
    /unexplained draw/,
  )
  assert.throws(() => verifyStoryHolds(mixed, [self], { ...holds, waits: [] }), /unexplained draw/)
  assert.equal(verify(prefix.trace, prefix.scenes).final.runs[0].outcome, 'proved-prefix')
  assert.equal(verify(prefix.aborted, prefix.scenes).final.runs[0].outcome, 'proved-aborted-prefix')
  const noActivation = structuredClone(prefix.trace)
  noActivation.causes.at(-1).lifecycle.activations = []
  assert.equal(verify(noActivation, prefix.scenes).status, 'rejected')
  const noAbort = structuredClone(prefix.aborted)
  noAbort.causes = noAbort.causes.filter((e) => e.phase !== 'auto-aborted')
  assert.equal(verify(noAbort, prefix.scenes).status, 'rejected')
})
