import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import ts from 'typescript'
import { readOwnEntry } from '../../packages/reforge/src/scene-entity-values.ts'
import { checkAutomaticLifecycle } from './automatic-lifecycle-contract.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import {
  lifecycleObserver,
  observeCoordinator,
  observedDeclaration,
} from './script-lifecycle-fixture.mjs'
import { storyRuntime } from './story-runtime-test-fixture.mjs'

test('actual coordinator mutations, repeated takes and release-all are independently checked against host checkpoints', () => {
  const probe = lifecycleObserver()
  // Prepare the target scene before the live scene/lifecycle exists, as the real
  // restore entry does. This is saved input, not a checkpoint of live authority.
  const Player = new Function(
    'globalThis',
    `${observedDeclaration('entity-action-player', 'EntityActionPlayer')};return EntityActionPlayer`,
  )(probe.host)
  const prepare = new Function(
    'globalThis',
    'entityActions',
    `${observedDeclaration('main', 'prepareSceneActions')};return prepareSceneActions`,
  )(probe.host, new Player())
  assert.equal(typeof prepare({ id: 's003' }, new Map(), { actions: [] }), 'function')
  assert.equal(probe.read().causes[0].phase, 'action-preparing')
  assert.equal(probe.read().causes[0].lifecycle, null)
  const coordinator = observeCoordinator(probe)
  const runner = {},
    signal = new AbortController().signal
  probe.host.__openingCauseRun(runner, signal, {})
  const command = () =>
    probe.host.__openingCauseStep(runner, {
      self: { scene: 's003', entity: 'e59' },
      timing: 'interactive',
      command: { kind: 'leaf', command: { kind: 'wait', ms: 10 } },
    })
  command()
  coordinator.setAuthority('e59', { kind: 'script' })
  coordinator.setAuthority('e59', { kind: 'script' })
  command()
  coordinator.setAuthority('party', { kind: 'mount', parent: 'e116', dx: 0, dy: 0 })
  coordinator.releaseAllAuthority()
  coordinator.invalidateSceneSession()
  assert.equal(coordinator.releaseAuthority('e59'), false)
  command()
  probe.host.__openingCauseEnded(runner, { aborted: false, resolved: true })
  assert.deepEqual(probe.errors, [])
  const raw = probe.read()
  assert.equal(checkAutomaticLifecycle(raw).status, 'proved')
  assert.equal(raw.causes.filter((e) => e.phase === 'authority-changed').length, 5)
  const omitted = structuredClone(raw)
  omitted.causes.splice(
    omitted.causes.findIndex((e) => e.phase === 'authority-changed'),
    1,
  )
  assert.equal(checkAutomaticLifecycle(omitted).status, 'rejected')
  const missingSession = structuredClone(raw)
  missingSession.causes = missingSession.causes.filter((e) => e.phase !== 'session-invalidated')
  assert.equal(checkAutomaticLifecycle(missingSession).witness.rule, 'session-transition-observed')
  const forged = structuredClone(raw)
  forged.causes.find((e) => e.phase === 'authority-changed').epochAfter++
  assert.equal(checkAutomaticLifecycle(forged).status, 'rejected')
  const inconsistent = structuredClone(raw)
  const changed = inconsistent.causes.find((e) => e.phase === 'authority-changed')
  delete changed.lifecycle.authority[changed.actor]
  const { status, witness } = checkAutomaticLifecycle(inconsistent)
  assert.equal(status, 'rejected')
  assert.equal(witness.rule, 'authority-mutations-complete')
  assert.deepEqual(witness.before.authority, {})
  assert.deepEqual(witness.before.epochs, {})
  assert.equal(witness.before.commits, 0)
  assert.deepEqual(witness.expected.authority, { [changed.actor]: changed.after })
  assert.deepEqual(witness.expected.epochs, { [changed.actor]: changed.epochAfter })
  const absent = structuredClone(raw)
  for (const event of absent.causes) delete event.lifecycle
  assert.equal(checkAutomaticLifecycle(absent).status, 'unknown')
})

test('real wake gate observes only actual blocked waits, settlement and cancellation without probing eligibility again', async () => {
  const probe = lifecycleObserver(),
    code = observedDeclaration('script-wake-gate', 'ScriptWakeGate')
  // Real ScriptWorkWait has no external imports. Keep its real exactly-once settlement.
  const queue = await readFile(
    new URL('../../packages/reforge/src/script-work-queue.ts', import.meta.url),
    'utf8',
  )
  const queueCode = ts.transpile(queue.replaceAll('export ', ''), {
    target: ts.ScriptTarget.ES2022,
  })
  const Gate = new Function('globalThis', `${queueCode};${code};return ScriptWakeGate`)(probe.host)
  probe.host.__openingCauseLifecycleSnapshot = () => ({
    scene: 's003',
    sceneSession: 's003:1',
    authority: {},
    epochs: {},
    activations: [],
    restored: [],
  })
  const gate = new Gate(),
    controller = new AbortController(),
    runner = {}
  probe.host.__openingCauseRun(runner, controller.signal, {})
  probe.host.__openingCauseStep(runner, {
    timing: 'interactive',
    command: { kind: 'leaf', command: { kind: 'wait', ms: 10 } },
  })
  let eligible = false,
    calls = 0
  const pending = gate.wait(controller.signal, () => {
    calls++
    return eligible
  })
  gate.notify()
  eligible = true
  gate.notify()
  await pending
  assert.equal(calls, 3)
  await gate.wait(controller.signal, () => {
    calls++
    return true
  })
  const cancelled = gate.wait(controller.signal, () => false)
  controller.abort()
  await assert.rejects(cancelled, { name: 'AbortError' })
  gate.notify()
  probe.host.__openingCauseEnded(runner, { aborted: true, resolved: false })
  assert.deepEqual(probe.errors, [])
  const raw = probe.read()
  assert.deepEqual(
    raw.causes.filter((e) => e.phase.startsWith('gate-')).map((e) => e.phase),
    ['gate-wait', 'gate-ready', 'gate-wait', 'gate-rejected'],
  )
  assert.equal(checkAutomaticLifecycle(raw).status, 'proved')
  const wrong = structuredClone(raw)
  wrong.causes.find((e) => e.phase === 'gate-ready').signalActivityId++
  assert.equal(checkAutomaticLifecycle(wrong).status, 'rejected')
})

test('real startAutoRunner records activation, observed abort and actual finally; missing start cannot prove automatic dispatch', async (t) => {
  const probe = lifecycleObserver()
  const code = observedDeclaration('main', 'startAutoRunner')
  const server = await storyRuntime(t)
  const { baseSceneView } = await server.ssrLoadModule('/src/runtime-project-view.ts')
  const { selectEntityBehavior } = await server.ssrLoadModule('/src/script-world.ts')
  const { emptyWorldScriptState } = await server.ssrLoadModule('@type-pal/content')
  const canonical = canonicalScenes.s003
  const actor = canonical.entities.find((e) => e.id === 'e59')
  const target = { scene: canonical.id, entity: actor.id }
  const world = emptyWorldScriptState()
  selectEntityBehavior(world, actor, target, 'auto', { kind: 'use', value: 'legacy-001' })
  const scene = baseSceneView(canonical, world)
  const entity = scene.entities.find((e) => e.id === actor.id)
  assert(entity.pages[0].auto.stages.length)
  // Hold the first command at the runtime boundary. The real start/abort/finally
  // host owns this test; route geometry is checked by the movement contracts.
  const flow = actor.behaviors.auto['legacy-001'].flow
  const move = flow.stages.find((stage) => stage.id === flow.initial).body[0]
  assert.equal(move.kind, 'moveEntity')
  let workFinished = 0,
    resolveRun
  const sceneRuntimeStates = {}
  const scope = {
    globalThis: probe.host,
    nextAutoActivationEpoch: 1,
    autoActivations: new Map(),
    autoActivationBySignal: new WeakMap(),
    lifecycleEntryFor: () => ({ phase: 'active' }),
    sceneResources: { peek: (id) => (id === canonical.id ? canonical : undefined) },
    activeScene: { scene },
    sceneRuntimeStates,
    savedSceneRuntime: readOwnEntry.bind(null, sceneRuntimeStates),
    restoredWaits: new Map(),
    currentMotionSceneSessionId: () => 's003:1',
    scriptWork: { begin: () => () => workFinished++ },
    entityActions: { attachRestoredOwner() {} },
    motion: { worldTick: 0, gaitActivationOwner: () => null },
    clearEntityGait() {},
    isAbortError: (e) => e.name === 'AbortError',
    scriptRuntime: {
      runEntityBehavior: (source, id, channel, { signal }) => {
        assert.equal(source, canonical)
        assert.equal(id, actor.id)
        assert.equal(channel, 'auto')
        const runner = {}
        probe.host.__openingCauseRun(runner, signal, {})
        probe.host.__openingCauseStep(runner, {
          self: { scene: 's003', entity: 'e59' },
          timing: 'auto',
          command: { kind: 'leaf', command: move },
        })
        return new Promise((resolve) => {
          resolveRun = () => {
            probe.host.__openingCauseEnded(runner, {
              aborted: signal.aborted,
              resolved: !signal.aborted,
            })
            resolve(true)
          }
        })
      },
    },
  }
  probe.host.__openingCauseLifecycleSnapshot = () => ({
    scene: 's003',
    sceneSession: 's003:1',
    authority: {},
    epochs: {},
    restored: [],
    activations: [...scope.autoActivations.values()].map((a) => ({
      entity: a.entityId,
      signal: a.controller.signal,
      epoch: a.epoch,
      sceneSession: a.sceneSessionId,
    })),
  })
  const start = new Function(...Object.keys(scope), `${code};return startAutoRunner`)(
    ...Object.values(scope),
  )
  start(entity)
  start(entity)
  const activation = scope.autoActivations.get('e59')
  probe.host.__openingCauseFrame({ now: 10 })
  const active = structuredClone(probe.read())
  activation.controller.abort()
  resolveRun()
  await Promise.resolve()
  assert.equal(workFinished, 1)
  assert.equal(scope.autoActivations.size, 0)
  assert.deepEqual(probe.errors, [])
  const raw = probe.read()
  assert.equal(checkAutomaticLifecycle(raw).status, 'proved')
  assert.equal(checkAutomaticLifecycle(active).status, 'proved')
  const boundary = structuredClone(active)
  boundary.causes.at(-1).lifecycle.activations[0].epoch++
  assert.equal(checkAutomaticLifecycle(boundary).witness?.rule, 'activation-end-observed')
  const reassigned = structuredClone(raw)
  const dispatch = reassigned.causes.find((e) => e.phase === 'command')
  dispatch.lifecycle.activations[0].entity = 'e60'
  assert.equal(checkAutomaticLifecycle(reassigned).witness?.rule, 'live-automatic-owner')
  const missing = structuredClone(raw)
  missing.causes = missing.causes.filter((e) => e.phase !== 'auto-started')
  assert.equal(checkAutomaticLifecycle(missing).status, 'unknown')
  probe.host.__openingCauseFrame({ now: 20 })
  const missingEnd = probe.read()
  missingEnd.causes = missingEnd.causes.filter((e) => e.phase !== 'auto-ended')
  assert.equal(checkAutomaticLifecycle(missingEnd).witness.rule, 'activation-end-observed')
  const taken = structuredClone(raw)
  for (const e of taken.causes) e.lifecycle.authority.e59 = { kind: 'script' }
  assert.equal(checkAutomaticLifecycle(taken).witness.rule, 'taken-owner-cannot-dispatch')
})

test('host snapshot hooks are installed before boot recovery and activation', async () => {
  const file = 'packages/reforge/src/main.ts',
    source = await readFile(new URL(`../../${file}`, import.meta.url), 'utf8')
  const { instrumentOpeningTrace } = await import('./opening-trace-plugin.mjs')
  const code = instrumentOpeningTrace(source, file).code
  const ast = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const boot = ast.statements.find(
    (n) => ts.isFunctionDeclaration(n) && n.name?.text === 'bootWorld',
  )
  assert.equal(ast.parseDiagnostics.length, 0)
  const statements = boot.body.statements
  const ready = statements.findIndex(
    (statement) =>
      ts.isVariableStatement(statement) &&
      statement.declarationList.declarations.some(
        (d) => d.name.getText(ast) === 'currentMotionSceneSessionId',
      ),
  )
  assert(ready >= 0, 'scene session provider missing')
  const hooks = ['__openingCauseSnapshot', '__openingCauseLifecycleSnapshot'].map((name) => {
    const writers = statements.filter(
      (s) =>
        ts.isExpressionStatement(s) &&
        ts.isBinaryExpression(s.expression) &&
        s.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        s.expression.left.getText(ast) === `globalThis.${name}`,
    )
    assert.equal(writers.length, 1, name)
    const index = statements.indexOf(writers[0])
    assert(index > ready, `${name} installed before scene session provider`)
    return index
  })
  // Include startup branches but ignore later calls inside nested functions.
  const seen = new Set()
  const startup = ['doLoad', 'restorePayload', 'startAutoRunners']
  for (const [index, statement] of statements.entries()) {
    function check(node) {
      if (ts.isFunctionLike(node)) return
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        startup.includes(node.expression.text)
      ) {
        const name = node.expression.text
        assert(
          hooks.every((hook) => hook < index),
          `snapshot must precede startup call: ${name}`,
        )
        seen.add(name)
      }
      ts.forEachChild(node, check)
    }
    check(statement)
  }
  assert.deepEqual(seen, new Set(startup))
})

test('a failed lifecycle snapshot on abort does not escape into gameplay', () => {
  const probe = lifecycleObserver(),
    controller = new AbortController()
  probe.host.__openingCauseAuto('auto-started', controller.signal, {
    entity: 'e59',
    epoch: 1,
    sceneSession: 's003:1',
  })
  probe.host.__openingCauseLifecycleSnapshot = () => {
    throw new Error('snapshot failure')
  }
  assert.doesNotThrow(() => controller.abort())
  assert.deepEqual(probe.errors, ['Error: snapshot failure'])
})
