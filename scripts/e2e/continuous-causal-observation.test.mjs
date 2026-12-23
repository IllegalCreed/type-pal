import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chapterCausePages } from './continuous-causal-observation.mjs'
import { createEvidenceRecorder } from './evidence-recorder.mjs'

test('a paged live cause archive preserves the wire data, the first cut and the original count limit', () => {
  const rows = chapterCausePages()
  const plain = []
  const errors = []
  let overflows = 0
  const observer = () =>
    createEvidenceRecorder({
      context: () => ({ scene: 's039', sceneVisit: 1 }),
      errors,
      onOverflow: () => {
        overflows++
      },
    })
  const compact = observer()
  const normal = observer()
  const event = {
    kind: 'cause',
    engine: 'reforge',
    phase: 'command',
    atMs: 0,
    occurrence: {
      id: 0,
      self: { scene: 's039', entity: 'e634' },
      command: { kind: 'leaf', command: { kind: 'wait', ms: 300 } },
    },
  }
  const add = (i) => {
    event.atMs = i * 100.125
    event.occurrence.id = i
    for (const [recorder, list] of [
      [compact, rows],
      [normal, plain],
    ])
      recorder.append(list, event, 137)
  }
  for (let i = 0; i < 75; i++) add(i)
  const cut = rows.read()
  const first = JSON.stringify(plain)
  for (let i = 75; i < 138; i++) add(i)
  assert.equal(rows.length, 137)
  assert.equal(overflows, 2)
  assert.deepEqual(compact.byteSizes(), normal.byteSizes())
  assert.equal(JSON.stringify(cut), first)
  assert.equal(JSON.stringify(rows.read()), JSON.stringify(plain))
  assert.deepEqual(errors, [])
})
