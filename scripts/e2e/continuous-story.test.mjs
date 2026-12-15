import assert from 'node:assert/strict'
import test from 'node:test'
import {
  CONTINUOUS_STORY_FRAGMENTS,
  continuousStoryActions,
  continuousStoryPlan,
} from './continuous-story.mjs'

const report = (fragment) => ({ fragment, status: 'passed', case: 'story' })

test('the offline action tape binds six ordered story fragments with named checkpoints', () => {
  assert.deepEqual(
    CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => id),
    ['001', '002', '003', '004', '005', '006'],
  )
  assert(CONTINUOUS_STORY_FRAGMENTS.every((fragment) => fragment.checkpoints.length > 0))
})

test('plan rejects missing, reordered, failed and specialist reports', () => {
  const game = CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => report(id)),
    reforge = CONTINUOUS_STORY_FRAGMENTS.map(({ id }) => report(id))
  assert.equal(
    continuousStoryPlan({ gameReports: game, reforgeReports: reforge }).order.at(-1),
    '006',
  )
  assert.throws(
    () => continuousStoryPlan({ gameReports: game.slice(1), reforgeReports: reforge }),
    /chain is incomplete/,
  )
  const reordered = [...game]
  ;[reordered[1], reordered[2]] = [reordered[2], reordered[1]]
  assert.throws(
    () => continuousStoryPlan({ gameReports: reordered, reforgeReports: reforge }),
    /out of order/,
  )
  const failed = structuredClone(reforge)
  failed[3].status = 'failed'
  assert.throws(
    () => continuousStoryPlan({ gameReports: game, reforgeReports: failed }),
    /reforge 004 is not passed/,
  )
  const specialist = game.map((entry, index) => (index === 3 ? { ...entry, case: 'items' } : entry))
  assert.throws(
    () => continuousStoryPlan({ gameReports: specialist, reforgeReports: reforge }),
    /specialist/,
  )
})

test('continuous action extraction removes boundary I/O and audit wall time while preserving inputs', () => {
  const actions = continuousStoryActions({
    fragment: '002',
    case: 'story',
    actions: [
      { key: 'Enter', reason: 'load actual slot1', scope: 'boundary' },
      { key: 'ArrowLeft', kind: 'down', reason: 'normal held route', atMs: 10, scope: 'story' },
      { key: 'ArrowLeft', kind: 'up', reason: 'touch/scene boundary', scope: 'story' },
      { key: 'F5', reason: 'formal quick-save', scope: 'boundary' },
      { key: 'Enter', reason: 'normal full-dialogue confirmation', atMs: 10000, scope: 'story' },
    ],
  })
  assert.deepEqual(actions, [
    { key: 'ArrowLeft', kind: 'down', reason: 'normal held route' },
    { key: 'ArrowLeft', kind: 'up', reason: 'touch/scene boundary' },
    { key: 'Enter', kind: 'press', reason: 'normal full-dialogue confirmation' },
  ])
  const storyMenu = continuousStoryActions({
    fragment: '004',
    case: 'story',
    actions: [
      { key: 'Escape', reason: 'normal menu navigation toward scene wine' },
      { key: 'ArrowDown', reason: 'normal menu navigation toward scene wine' },
      { key: 'Enter', reason: 'normal menu navigation toward scene wine' },
      { key: 'Escape', reason: 'close actual menu', scope: 'boundary' },
    ],
  })
  assert.deepEqual(
    storyMenu.map(({ key, reason }) => ({ key, reason })),
    [
      { key: 'Escape', reason: 'normal menu navigation toward scene wine' },
      { key: 'ArrowDown', reason: 'normal menu navigation toward scene wine' },
      { key: 'Enter', reason: 'normal menu navigation toward scene wine' },
    ],
  )
  assert.throws(
    () => continuousStoryActions({ fragment: '002', case: 'items', actions: [] }),
    /story only/,
  )
})
