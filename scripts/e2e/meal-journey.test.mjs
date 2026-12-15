import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'
import { repoRoot } from './browser-journey.mjs'
import { createLocalCapture } from './capture-local.mjs'
import { assertMealDialogue } from './meal-contract.mjs'
import { mealRenderedConfirmation } from './meal-journey.mjs'
import { appendBounded } from './opening-policy.mjs'

const journeyArrow = (name) => {
  const source = readFileSync(new URL('./meal-journey.mjs', import.meta.url), 'utf8')
  const ast = ts.createSourceFile('meal-journey.mjs', source, ts.ScriptTarget.Latest, true)
  let arrow
  const walk = (node) => {
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === name) {
      assert.equal(arrow, undefined, `duplicate ${name}`)
      assert(ts.isArrowFunction(node.initializer))
      arrow = node.initializer
    }
    ts.forEachChild(node, walk)
  }
  walk(ast)
  assert(arrow, `missing ${name}`)
  return arrow.getText(ast)
}
test('004 keeps the core pending when the required story archive fails', async () => {
  const primary = new Error('final archive failed')
  const unfinished = { core: { status: 'running' }, contextTraces: [] }
  const finish = new Function('saveTrace', 'report', `return ${journeyArrow('finishCase')}`)(
    async () => {
      throw primary
    },
    unfinished,
  )
  await assert.rejects(finish('004-items'), (error) => error === primary)
  assert.equal(unfinished.core.status, 'running')
  assert.deepEqual(unfinished.contextTraces, [])
})

test('004 confirmation rejects unrendered/stale/typing pages rather than speeding through text', () => {
  const dialog = {
    dialogueId: '__script',
    cueIndex: 0,
    pageIndex: 0,
    pageStartedAtMs: 123,
    phase: 'waiting-input',
  }
  const trace = { pages: [{ page: dialog }] }
  assert.equal(mealRenderedConfirmation(dialog, trace, 'reforge'), true)
  assert.equal(mealRenderedConfirmation(dialog, { pages: [] }, 'reforge'), false)
  assert.equal(
    mealRenderedConfirmation(
      dialog,
      { pages: [{ page: { ...dialog, pageStartedAtMs: 122 } }] },
      'reforge',
    ),
    false,
  )
  assert.equal(
    mealRenderedConfirmation(
      dialog,
      { pages: [{ page: { ...dialog, phase: 'typing' } }] },
      'reforge',
    ),
    false,
  )
  assert.equal(
    mealRenderedConfirmation(
      { text: 'new', title: 'aunt' },
      { pages: [{ page: { lines: ['old'], title: 'aunt' } }] },
      'game',
    ),
    false,
  )
  // Production game narration has optional titleText, while its actual rendered DTO uses null.
  assert.equal(
    mealRenderedConfirmation(
      { text: 'actual narration', title: undefined },
      { pages: [{ page: { lines: ['actual narration'], title: null } }] },
      'game',
    ),
    true,
  )
})
test('004 actual dialogue controller proves completion from bounded pages without exporting the archive', async () => {
  const page = {
    seq: 0,
    order: 0,
    atMs: 1,
    engine: 'game',
    page: { instance: 1, lines: ['unavailable'], title: null },
  }
  let completed = false,
    keys = 0
  const fn = new Function(
    'assert',
    'contract',
    'health',
    'snapshot',
    'inScene',
    'drive',
    'assertMealDialogue',
    'engine',
    'ready',
    'evidence',
    'report',
    'mealRenderedConfirmation',
    'phase',
    'press',
    'until',
    'page',
    'out',
    'resolve',
    'contextLabel',
    'mediaCapture',
    `return ${journeyArrow('finishDialogue')}`,
  )(
    assert,
    { locale: { 'dlg.12538': 'unavailable' }, rows: [] },
    () => {},
    async () => ({
      cash: 500,
      dialog: completed
        ? null
        : { phase: 'waiting-end-key', text: 'unavailable', title: undefined },
    }),
    () => true,
    async () => ({ pages: [page] }),
    assertMealDialogue,
    'game',
    () => completed,
    () => assert.fail('full trace in confirmation hot path'),
    { core: { rows: [] }, milestones: { phase: {} } },
    mealRenderedConfirmation,
    'phase',
    async (key) => {
      assert.equal(key, 'Enter')
      completed = true
      keys++
    },
    async (read, accept) => {
      const value = await read()
      assert(accept(value))
      return value
    },
    {},
    repoRoot,
    () => '',
    'test-controller',
    createLocalCapture({ enabled: false }),
  )
  await fn('s003', [], { failure: true })
  assert.equal(keys, 1)
})

test('004 RPC timing records both successful and throwing reads without hiding the error', async () => {
  const report = { rpc: [] },
    ticks = [5, 11, 20, 29]
  const fn = new Function(
    'performance',
    'Date',
    'appendBounded',
    'report',
    'phase',
    'contextLabel',
    `return ${journeyArrow('rpc')}`,
  )({ now: () => ticks.shift() }, { now: () => 123 }, appendBounded, report, 'wine-gift', 'story')
  assert.equal(await fn('drive', async () => 'actual DTO'), 'actual DTO')
  await assert.rejects(
    () =>
      fn('drive', async () => {
        throw new Error('actual read failed')
      }),
    /actual read failed/,
  )
  assert.deepEqual(
    report.rpc.map((r) => [r.status, r.durationMs, r.clock, r.wallAtMs]),
    [
      ['completed', 6, 'node-monotonic', 123],
      ['failed', 9, 'node-monotonic', 123],
    ],
  )
})
