import assert from 'node:assert/strict'
import test from 'node:test'
import { assertDiagnosticPair, continuousRouteReached } from './continuous-route.mjs'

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

test('a route cannot finish one cell early or confuse first-stage height with tile coordinates', () => {
  const target = { scene: 's003', position: [1200, 1336, 0] }
  assert.equal(continuousRouteReached({ scene: 4, position: [1200, 1336] }, target, 'game'), true)
  assert.equal(continuousRouteReached({ scene: 4, position: [1216, 1344] }, target, 'game'), false)
  assert.equal(continuousRouteReached({ scene: 2, position: [1200, 1336] }, target, 'game'), false)
  const tile = { scene: 's003', position: [121, 46, 0] }
  assert.equal(
    continuousRouteReached({ scene: 's003', position: [121, 46, 0] }, tile, 'reforge'),
    true,
  )
  assert.equal(
    continuousRouteReached({ scene: 's003', position: [122, 46, 0] }, tile, 'reforge'),
    false,
  )
})
