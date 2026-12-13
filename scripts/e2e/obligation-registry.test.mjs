import assert from 'node:assert/strict'
import test from 'node:test'
import { inspectTraceCapabilities, storyComparisonFindings } from './obligation-registry.mjs'
import { requirePeerStoryInputs, reviewStoryContractSources } from './recording-applicability.mjs'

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

test('only sources outside both producer closures can be reviewed as verifier changes', () => {
  const recorded = { 'oracle.mjs': 'old', 'runtime.ts': 'old', 'scene.json': 'old' }
  const current = { 'oracle.mjs': 'new', 'runtime.ts': 'new', 'scene.json': 'new' }
  const producer = {
    version: 1,
    groups: {
      execution: [],
      recording: [],
      runtime: ['runtime.ts'],
      inputs: ['scene.json'],
      declared: [],
    },
    hashes: { 'runtime.ts': 'old', 'scene.json': 'old' },
  }
  const verifierFiles = ['oracle.mjs', 'runtime.ts']
  assert.deepEqual(
    reviewStoryContractSources(recorded, current, {
      producerManifests: [producer],
      verifierFiles,
    }).map(({ path, impact }) => [path, impact]),
    [
      ['oracle.mjs', 'verifier'],
      ['runtime.ts', 'requires-impact-review'],
      ['scene.json', 'requires-impact-review'],
    ],
  )
  const later = {
    ...producer,
    groups: { ...producer.groups, execution: ['oracle.mjs'] },
    hashes: current,
  }
  assert.equal(
    reviewStoryContractSources(recorded, current, {
      producerManifests: [producer, later],
      verifierFiles,
    })[0].impact,
    'requires-impact-review',
  )
})

test('peer story admission retains only bound recording differences for review', () => {
  const witness = 'recorder.mjs'
  const truth = 'scene.json'
  const source = (hash) => ({
    hashes: { [witness]: hash, [truth]: '1'.repeat(64) },
    dependencies: {
      version: 1,
      hashes: { [witness]: hash, [truth]: '1'.repeat(64) },
      groups: {
        execution: [],
        recording: [witness],
        runtime: [],
        inputs: [truth],
        declared: [witness],
      },
    },
  })
  const game = source('a'.repeat(64))
  const reforge = source('b'.repeat(64))
  assert.deepEqual(requirePeerStoryInputs([game, reforge]), [
    { path: witness, game: game.hashes[witness], reforge: reforge.hashes[witness] },
  ])
  for (const change of [
    (receipt) => {
      receipt.hashes[truth] = receipt.dependencies.hashes[truth] = '2'.repeat(64)
    },
    (receipt) => {
      delete receipt.hashes[witness]
    },
    (receipt) => {
      receipt.dependencies.hashes[witness] = 'c'.repeat(64)
    },
    ...['inputs', 'runtime', 'execution'].map((group) => (receipt) => {
      receipt.dependencies.groups[group].push(witness)
    }),
  ]) {
    const counterexample = structuredClone(reforge)
    change(counterexample)
    assert.throws(() => requirePeerStoryInputs([game, counterexample]), /different story contracts/)
  }
})
