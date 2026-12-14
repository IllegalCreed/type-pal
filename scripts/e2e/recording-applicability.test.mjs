import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assessRecordingApplicability,
  requirePeerStoryInputs,
  reviewStoryContractSources,
} from './recording-applicability.mjs'

test('only sources outside both producer closures can be reviewed as verifier changes', () => {
  const before = 'a'.repeat(64)
  const after = 'b'.repeat(64)
  const recorded = { 'oracle.mjs': before, 'runtime.ts': before, 'scene.json': before }
  const current = { 'oracle.mjs': after, 'runtime.ts': after, 'scene.json': after }
  const producer = {
    version: 1,
    groups: {
      execution: [],
      recording: [],
      runtime: ['runtime.ts'],
      inputs: ['scene.json'],
      declared: [],
    },
    hashes: { 'runtime.ts': before, 'scene.json': before },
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

test('a verifier hash change alone does not invalidate the producer, but a shared input does', () => {
  const prior = '1'.repeat(64)
  const next = '2'.repeat(64)
  const recorded = {
    version: 1,
    definition: { entry: 'run.mjs', declared: ['compare.mjs', 'scene.json'] },
    external: [],
    groups: {
      execution: ['run.mjs'],
      recording: [],
      runtime: [],
      inputs: ['scene.json'],
      declared: ['compare.mjs', 'scene.json'],
    },
    hashes: { 'compare.mjs': prior, 'run.mjs': prior, 'scene.json': prior },
  }
  const current = structuredClone(recorded)
  current.hashes['compare.mjs'] = next
  const oracle = { path: 'compare.mjs', recorded: prior, current: next, impact: 'declared-oracle' }
  assert.deepEqual(assessRecordingApplicability({ recorded, current }), {
    status: 'producer-unchanged',
    sourceChanges: [oracle],
  })
  current.hashes['scene.json'] = next
  assert.deepEqual(assessRecordingApplicability({ recorded, current }), {
    status: 'requires-impact-review',
    sourceChanges: [
      oracle,
      { path: 'scene.json', recorded: prior, current: next, impact: 'producer' },
    ],
  })
  current.groups.inputs = []
  assert.throws(
    () => assessRecordingApplicability({ recorded, current }),
    /dependency graph changed/,
  )
})

test('added and removed source names survive JSON publication even for prototype keys', () => {
  const oldHash = 'a'.repeat(64)
  const newHash = 'b'.repeat(64)
  const changes = reviewStoryContractSources(
    { constructor: oldHash },
    { ['__proto__']: newHash },
    { producerManifests: [], verifierFiles: [] },
  )
  assert.deepEqual(JSON.parse(JSON.stringify(changes)), [
    { path: '__proto__', recorded: null, current: newHash, impact: 'requires-impact-review' },
    { path: 'constructor', recorded: oldHash, current: null, impact: 'requires-impact-review' },
  ])
})
