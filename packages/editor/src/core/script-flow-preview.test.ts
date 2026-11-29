import type { AuthorScriptFlow } from '@type-pal/content'
import { expect, test } from 'vitest'
import { previewCursorKey, previewFlowCursor, previewStepLabel } from './script-flow-preview.js'

const flow: AuthorScriptFlow = {
  kind: 'stages',
  initial: 'first',
  stages: [
    { id: 'first', body: [] },
    { id: 'second', body: [] },
  ],
}

test('selection validates without changing the authored initial step', () => {
  const selected = previewFlowCursor(flow, { kind: 'stage', stage: 'second' })
  expect(selected).toEqual({ kind: 'stage', stage: 'second' })
  expect(previewStepLabel(flow, selected)).toBe('步骤 2')
  expect(flow.initial).toBe('first')
  expect(previewFlowCursor(flow, { kind: 'stage', stage: 'deleted' })).toEqual({
    kind: 'stage',
    stage: 'first',
  })
})

test('completed or absent selection uses the configured initial step', () => {
  expect(previewFlowCursor(flow, { kind: 'completed' })).toEqual({ kind: 'stage', stage: 'first' })
  expect(previewFlowCursor(flow)).toEqual({ kind: 'stage', stage: 'first' })
  expect(previewStepLabel(flow, { kind: 'completed' })).toBe('已完成')
})

test('step titles include purpose while equal names still select different stable IDs', () => {
  const named: AuthorScriptFlow = {
    ...flow,
    stages: flow.stages.map((stage) => ({ ...stage, label: '进房' })),
  }
  const second = previewFlowCursor(named, { kind: 'stage', stage: 'second' })
  expect(second).toEqual({ kind: 'stage', stage: 'second' })
  expect(previewStepLabel(named, second)).toBe('步骤 2 · 进房')
  expect(previewStepLabel(named, { kind: 'stage', stage: 'first' })).toBe('步骤 1 · 进房')
  expect(previewStepLabel(named, { kind: 'stage', stage: 'deleted' })).toBe('步骤 deleted')
})

test('preview remount keys preserve the selected stage and distinguish absent selection', () => {
  const keys = [
    previewCursorKey(undefined),
    previewCursorKey({ kind: 'stage', stage: 'first' }),
    previewCursorKey({ kind: 'stage', stage: 'second' }),
  ]
  expect(keys).toEqual([
    'null',
    '{"kind":"stage","stage":"first"}',
    '{"kind":"stage","stage":"second"}',
  ])
})

test('pickup recipes expose their single configured step even after a stale selection', () => {
  const pickup: AuthorScriptFlow = {
    kind: 'acquisition',
    recipe: 'builtin/item/pickup',
    rewards: [{ kind: 'money', amount: 3 }],
    notice: { kind: 'silent' },
    stages: { available: { id: 'unclaimed', label: '拾取' } },
  }
  const selected = previewFlowCursor(pickup, { kind: 'stage', stage: 'collected' })
  expect(selected).toEqual({ kind: 'stage', stage: 'unclaimed' })
  expect(previewStepLabel(pickup, selected)).toBe('步骤 1 · 拾取')
})
