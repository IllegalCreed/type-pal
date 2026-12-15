import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
import { createEvidenceRecorder } from './evidence-recorder.mjs'
import { createScriptCausalObserver } from './script-causal-observer.mjs'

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
