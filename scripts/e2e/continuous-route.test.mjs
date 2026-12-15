import assert from 'node:assert/strict'
import test from 'node:test'
import { assertDiagnosticPair, continuousGrid, continuousScene } from './continuous-route.mjs'

test('local room handoff requires the actual previous document and no restore in either engine', () => {
  const sides = ['game', 'reforge'].map((engine, i) => {
    const mode = 'continuous-diagnostic'
    const identity = { engine, status: 'passed', profile: mode }
    const page = { document: 1200 + i }
    const predecessor = { scene: 's002' }
    return {
      mode,
      predecessor,
      previousReport: {
        ...identity,
        fragment: '023',
        world: structuredClone(predecessor),
        first: page,
        last: page,
      },
      report: { ...identity, fragment: '024', first: { ...page }, last: { ...page } },
      trace: { gameRestores: [], restoreCommits: [], saveCaptures: [], saveCompletions: [] },
    }
  })
  assertDiagnosticPair(sides, '023', '024')
  const replacement = structuredClone(sides)
  replacement[1].report.first.document++
  replacement[1].report.last.document++
  assert.throws(() => assertDiagnosticPair(replacement, '023', '024'), {
    actual: 1201,
    expected: 1202,
  })
  const stale = structuredClone(sides)
  stale[0].predecessor.scene = 's001'
  assert.throws(() => assertDiagnosticPair(stale, '023', '024'), {
    actual: { scene: 's001' },
    expected: { scene: 's002' },
  })
  sides[0].trace.gameRestores.push({ order: 1 })
  assert.throws(() => assertDiagnosticPair(sides, '023', '024'), /gameRestores/)
  sides[0].trace.gameRestores = []
  delete sides[1].previousReport.world
  delete sides[1].predecessor
  assert.throws(() => assertDiagnosticPair(sides, '023', '024'), /missing predecessor world/)
})

test('native scene and tile projections keep the engine units independent of height', () => {
  assert.equal(continuousScene({ scene: 4 }, 'game'), 's003')
  assert.equal(continuousScene({ scene: 's003' }, 'reforge'), 's003')
  assert.deepEqual(continuousGrid([1200, 1336], 'game'), [121, 46])
  assert.deepEqual(continuousGrid([1200, 1336, 0], 'game'), [121, 46])
  assert.deepEqual(continuousGrid([1216, 1344], 'game'), [122, 46])
  assert.deepEqual(continuousGrid([121, 46, 3], 'reforge'), [121, 46])
  assert.deepEqual(continuousGrid([122, 46], 'reforge'), [122, 46])
  assert.equal(continuousGrid([0], 'game'), null)
})
