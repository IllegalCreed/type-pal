import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectTraceCapabilities, storyComparisonFindings } from './obligation-registry.mjs'

test('capability admission does not mistake absent actors/pages/actions for complete evidence', () => {
  for (const fragment of ['001', '002', '003', '004', '005', '006']) {
    const result = inspectTraceCapabilities(fragment, {
      events: [],
      worldRenders: [],
      pages: [],
      actions: [],
      causes: [],
    })
    assert(result.every((entry) => entry.status === 'unknown'))
    assert(result.find((entry) => entry.domain === 'motion').missing.includes('assetIdentity'))
    assert(result.find((entry) => entry.domain === 'dialogue').missing.includes('pageInstances'))
  }
})

test('capability presence is not proof; missing page identity or asset selection blocks its domain', () => {
  // IO boundary fixture tests availability only, not gameplay conformance.
  const trace = {
    events: [
      { kind: 'actor-render', state: { drawStatus: 'drawn', assetId: 21, frameResourceId: 0 } },
    ],
    resources: [{ order: 0 }],
    worldRenders: [{ renderId: 1 }],
    causes: [
      {
        phase: 'run-started',
        author: { kind: 'entity-behavior' },
        lifecycle: { authority: {}, activations: [] },
      },
    ],
    pages: [{ sceneVisit: 1, page: { instance: 1 } }],
    actions: [{ key: 'Enter' }],
  }
  assert(inspectTraceCapabilities('001', trace).every((entry) => entry.status === 'available'))
  const wrongPage = structuredClone(trace)
  delete wrongPage.pages[0].page.instance
  assert.equal(
    inspectTraceCapabilities('001', wrongPage).find((e) => e.domain === 'dialogue').status,
    'unknown',
  )
  const wrongAsset = structuredClone(trace)
  delete wrongAsset.events[0].state.assetId
  assert.equal(
    inspectTraceCapabilities('001', wrongAsset).find((e) => e.domain === 'motion').status,
    'unknown',
  )
})

test('an unresolved comparison reports its source gap even when it has no scene findings', () => {
  assert.deepEqual(storyComparisonFindings({ findings: [] }), [])
  assert.deepEqual(storyComparisonFindings({ status: 'passed' }), [
    { type: 'evidence-gap', field: 'comparison-findings' },
  ])
  const sourceChanges = [{ path: 'producer.mjs', impact: 'producer' }]
  assert.deepEqual(
    storyComparisonFindings({ status: 'needs-review', findings: [], sourceChanges }),
    [
      {
        type: 'comparison-unresolved',
        field: 'comparison-outcome',
        status: 'needs-review',
        sourceChanges,
      },
    ],
  )
})

test('a comparison cannot omit a registered camera or resource verdict', () => {
  const proved = { status: 'proved' }
  const result = {
    findings: [],
    route: proved,
    camera: proved,
    dialogue: proved,
    foregroundPaint: proved,
    worldResources: ['game', 'reforge'].map((engine) => ({ engine, status: 'proved', draws: 1 })),
  }
  assert.deepEqual(storyComparisonFindings(result, '009'), [])
  assert.deepEqual(storyComparisonFindings({ ...result, camera: undefined }, '009'), [
    { type: 'evidence-gap', field: 'camera' },
  ])
  assert.deepEqual(
    storyComparisonFindings(
      { ...result, worldResources: result.worldResources.slice(0, 1) },
      '009',
    ),
    [{ type: 'evidence-gap', field: 'worldResources' }],
  )
})

test('a resource receipt needs an actual draw count for each engine', () => {
  const game = { engine: 'game', status: 'proved', draws: 1 }
  const reforge = { engine: 'reforge', status: 'proved', draws: 2 }
  const proved = { status: 'proved' }
  const proof = { findings: [], route: proved, encounters: proved, chase: proved }
  const compare = (peer) =>
    storyComparisonFindings({ ...proof, worldResources: [game, peer] }, '007')
  assert.deepEqual(compare(reforge), [])
  for (const draws of [0, 0.5, '1', true]) {
    assert.deepEqual(compare({ ...reforge, draws }), [
      { type: 'evidence-gap', field: 'worldResources' },
    ])
  }
})

test('island entrance requires all three verdicts even if the findings list is empty', () => {
  const proved = { status: 'proved' }
  const result = {
    findings: [],
    route: proved,
    encounters: proved,
    chase: proved,
    worldResources: ['game', 'reforge'].map((engine) => ({ engine, status: 'proved', draws: 1 })),
  }
  for (const field of ['route', 'encounters', 'chase']) {
    assert.deepEqual(storyComparisonFindings({ ...result, [field]: undefined }, '007'), [
      { type: 'evidence-gap', field },
    ])
  }
})
