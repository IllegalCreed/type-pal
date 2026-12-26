import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'
import { checkScriptInvocations } from './script-invocation-contract.mjs'

function sceneObserver() {
  const errors = []
  const recorder = createEvidenceRecorder({
    context: () => ({}),
    errors,
    onOverflow: () => assert.fail('unexpected overflow'),
  })
  const host = { performance, structuredClone }
  const install = runInNewContext(`(${createScriptCausalObserver})`, host)
  const observer = install({
    append: recorder.append,
    context: () => ({ scene: 's003', sceneVisit: 1, tick: 42 }),
    fail: recorder.fail,
    scenes: ['s003'],
  })
  return { host, errors, read: observer.read }
}

test('an automatic activation ending during a snapshot failure drops only the observer abort handler', () => {
  const { host, errors, read } = sceneObserver()
  const controller = new AbortController()
  const { signal } = controller
  const other = () => {}
  signal.addEventListener('abort', other)
  host.__openingCauseAuto('auto-started', signal, {
    entity: 'e59',
    epoch: 1,
    sceneSession: 's003:1',
  })
  assert.equal(getEventListeners(signal, 'abort').length, 2)
  host.__openingCauseLifecycleSnapshot = () => {
    throw new Error('cannot sample runtime')
  }
  host.__openingCauseAuto('auto-ended', signal)
  assert.deepEqual(getEventListeners(signal, 'abort'), [other])
  controller.abort()
  assert.deepEqual(errors, ['Error: cannot sample runtime'])
  assert.deepEqual(
    Array.from(read(), (row) => row.phase),
    ['auto-started'],
  )
})

test('capturing a restored wait retains its literal entity ID and source snapshot', () => {
  const { host, errors, read } = sceneObserver()
  // The observer keys snapshots by object identity. The runtime validates the actual cursor.
  const saved = { entities: {}, automatic: {}, actions: [], chaseClaims: [] }
  const wait = { kind: 'command', durationMs: 400, remainingMs: 150 }
  host.__openingCauseRuntimeRestoreWait({}, '__proto__', wait)
  host.__openingCauseRuntimeWaitCapture(saved, '__proto__', null, wait, wait)
  host.__openingCauseRuntimeCapture(saved, { scene: 's003' })
  assert.deepEqual(errors, [])
  const [restored, capture] = read()
  assert.equal(capture.phase, 'runtime-captured')
  assert.notEqual(capture.snapshotId, restored.snapshotId)
  assert.deepEqual(Object.keys(capture.waits), ['__proto__'])
  assert.deepEqual(capture.waits.__proto__, {
    value: wait,
    origin: { kind: 'restored', snapshotId: restored.snapshotId, entity: '__proto__' },
  })
})

test('entity calls keep a positive numeric bridge ID across dispatch, child and return', () => {
  const { host, errors, read } = sceneObserver()
  const signal = new AbortController().signal
  const parent = {},
    child = {}
  const context = { timing: 'interactive', scope: 'flow', stage: 'first' }
  const self = { scene: 's003', entity: 'e56' }
  const target = { scene: 's003', entity: 'e59' }
  const end = { aborted: false, resolved: true }
  host.__openingCauseRun(parent, signal, { ...context, self })
  host.__openingCauseStep(parent, {
    self,
    timing: context.timing,
    scope: context.scope,
    path: [context.stage, 0],
    command: { kind: 'leaf', command: { kind: 'runEntityTrigger', target } },
  })
  const call = host.__openingCauseCallStart(signal, target)
  host.__openingCauseRun(child, signal, { ...context, self: target })
  host.__openingCauseEnded(child, end)
  host.__openingCauseCallEnd(signal, call)
  host.__openingCauseLeafCompleted(parent)
  host.__openingCauseEnded(parent, end)
  assert.deepEqual(errors, [])
  const causes = structuredClone(read())
  assert.equal(checkScriptInvocations({ causes }).status, 'proved')
  function expectInvalidBridge(changed, phase) {
    const proof = checkScriptInvocations({ causes: changed })
    assert.equal(proof.status, 'unknown', phase)
    assert.equal(proof.witness.rule, 'invocation-call-id')
    assert.equal(proof.witness.event.phase, phase)
  }

  // A consistent zero would otherwise pass even if all three receipts agreed.
  const zero = structuredClone(causes)
  for (const event of zero) {
    if (event.bridgeId != null) event.bridgeId = 0
    if (event.callId != null) event.callId = 0
  }
  expectInvalidBridge(zero, 'call-started')

  const childCopy = structuredClone(causes)
  for (const event of childCopy) {
    if (event.callId != null) event.callId = String(event.callId)
  }
  expectInvalidBridge(childCopy, 'run-started')

  const returnCopy = structuredClone(causes)
  const returned = returnCopy.find((event) => event.phase === 'call-ended')
  returned.bridgeId = String(returned.bridgeId)
  expectInvalidBridge(returnCopy, 'call-ended')
})

test('victory scripts run independently on the inherited signal only within startBattle', () => {
  const { host, errors, read } = sceneObserver()
  const root = {},
    owner = {},
    child = {},
    run = { timing: 'interactive', scope: 'script', stage: '__script', self: null }
  const end = { resolved: true, aborted: false }
  host.__openingCauseRun(root, owner, { timing: 'interactive', scope: 'flow', stage: 'initial' })
  host.__openingCauseStep(root, {
    timing: 'interactive',
    scope: 'flow',
    command: { kind: 'startBattle' },
    path: ['initial', 0],
  })
  host.__openingCauseInherit(owner, child)
  for (let i = 0; i < 2; i++) {
    const runner = {}
    host.__openingCauseRun(runner, child, run)
    host.__openingCauseStep(runner, { ...run, command: { kind: 'branch' }, path: ['__script', 0] })
    host.__openingCauseEnded(runner, end)
  }
  host.__openingCauseDetach(child)
  host.__openingCauseEnded(root, end)
  assert.deepEqual(errors, [])
  const causes = structuredClone(read())
  const [parent, first, second] = causes.filter((e) => e.phase === 'run-started')
  assert.notEqual(first.runId, second.runId)
  assert.equal(first.activityId, second.activityId)
  assert.notEqual(first.activityId, parent.activityId)
  for (const e of [first, second])
    assert.deepEqual(e.victoryOrigin, {
      runId: parent.runId,
      occurrenceId: causes[1].occurrence.id,
    })
  assert.equal(checkScriptInvocations({ causes }).status, 'proved')
  const effect = {}
  host.__openingCauseRun(root, owner, { timing: 'interactive', scope: 'flow', stage: 'initial' })
  host.__openingCauseStep(root, {
    command: { kind: 'leaf', command: { kind: 'frameAnimation' } },
    path: ['initial', 0],
  })
  host.__openingCauseInherit(owner, effect)
  host.__openingCauseRun({}, effect, run)
  assert.deepEqual(errors, ['Error: unsupported invocation on an effect-only child signal'])
})

test('item teleport observes its live scene hook and closes it before the independent arrival hook', () => {
  const { host, errors, read } = sceneObserver()
  const signal = new AbortController().signal
  const item = {},
    depart = {},
    arrive = {}
  const hook = { kind: 'scene-hook', scene: 's003', slot: 'onTeleport', hook: 'default' }
  const input = { timing: 'interactive', scope: 'script', stage: '__script', self: null }
  const flow = { ...input, scope: 'flow', stage: 'initial' }
  const end = { aborted: false, resolved: true }
  host.__openingCauseBinding(item, { kind: 'item-private', item: '267', script: 'use' })
  host.__openingCauseRun(item, signal, input)
  host.__openingCauseStep(item, {
    self: null,
    scope: input.scope,
    timing: input.timing,
    path: ['__script', 0],
    command: { kind: 'teleportOut', gatherParty: true, onFail: [] },
  })
  host.__openingCauseBinding(depart, hook)
  host.__openingCauseBinding(arrive, { ...hook, slot: 'onEnter' })
  host.__openingCauseRun(arrive, signal, flow)
  assert.equal(errors.length, 1)
  assert.match(String(errors.pop()), /no matching observed invocation bridge/)
  host.__openingCauseRun(depart, signal, flow)
  host.__openingCauseEnded(depart, end)
  host.__openingCauseEnded(item, end)
  host.__openingCauseRun(arrive, signal, flow)
  host.__openingCauseEnded(arrive, end)
  assert.deepEqual(errors, [])
  const causes = structuredClone(read())
  const [root, child, entry] = causes.filter((q) => q.phase === 'run-started')
  assert.equal(child.parentRunId, root.runId)
  assert.equal(entry.parentRunId, null)
  assert.equal(checkScriptInvocations({ causes }).status, 'proved')
  child.author.scene = 's004'
  assert.equal(checkScriptInvocations({ causes }).witness.rule, 'child-call-lineage')
})
