import assert from 'node:assert/strict'
import { assertDependencyClosure, dependencyImpact } from './evidence-dependencies.mjs'

/** Determine current applicability after checking that the recording's producer graph is complete. */
export function assessRecordingApplicability({ recorded, current }) {
  assertDependencyClosure(recorded, current)
  const paths = [
    ...new Set([...Object.keys(recorded.hashes), ...Object.keys(current.hashes)]),
  ].sort()
  const sourceChanges = []
  for (const path of paths) {
    const oldHash = recorded.hashes[path] ?? null
    const newHash = current.hashes[path] ?? null
    if (oldHash === newHash) continue
    const oldRole = oldHash === null ? null : dependencyImpact(recorded, path)
    const newRole = newHash === null ? null : dependencyImpact(current, path)
    sourceChanges.push({
      path,
      recorded: oldHash,
      current: newHash,
      impact: oldRole === 'producer' || newRole === 'producer' ? 'producer' : 'declared-oracle',
    })
  }

  const reviewRequired = sourceChanges.some(({ impact }) => impact === 'producer')
  return {
    status: reviewRequired ? 'requires-impact-review' : 'producer-unchanged',
    sourceChanges,
  }
}

/** Legacy contracts included both producer facts and verifier source bytes in one hash table. */
export function reviewStoryContractSources(
  recorded,
  current,
  { producerManifests, verifierFiles },
) {
  const verifier = new Set(verifierFiles)
  const paths = [...new Set([...Object.keys(recorded), ...Object.keys(current)])].sort()
  return paths.flatMap((path) => {
    if (recorded[path] === current[path]) return []
    const verifierOnly =
      verifier.has(path) &&
      producerManifests.every(
        (manifest) =>
          !Object.hasOwn(manifest.hashes, path) ||
          dependencyImpact(manifest, path) === 'declared-oracle',
      )
    return [
      {
        path,
        recorded: recorded[path] ?? null,
        current: current[path] ?? null,
        impact: verifierOnly ? 'verifier' : 'requires-impact-review',
      },
    ]
  })
}

/** Separate a peer recording source discrepancy from a change of story inputs.
 * A recording-scoped discrepancy still needs an independently bound impact review.
 */
export function requirePeerStoryInputs(receipts) {
  const [game, reforge] = receipts
  const hashes = [game.hashes, reforge.hashes]
  assert(
    hashes.every((value) => value && Object.keys(value).length),
    'missing story source hashes',
  )
  const recordingOnly = (receipt, path) =>
    receipt.dependencies?.version === 1 &&
    /^[a-f0-9]{64}$/u.test(receipt.hashes[path] ?? '') &&
    receipt.dependencies.hashes[path] === receipt.hashes[path] &&
    receipt.dependencies.groups.recording.includes(path) &&
    ['execution', 'runtime', 'inputs'].every(
      (group) => !receipt.dependencies.groups[group].includes(path),
    )
  const changes = [...new Set(hashes.flatMap(Object.keys))].sort().flatMap((path) => {
    if (game.hashes[path] === reforge.hashes[path]) return []
    assert(
      receipts.every((receipt) => recordingOnly(receipt, path)),
      `the two recordings used different story contracts: ${path}`,
    )
    return [{ path, game: game.hashes[path], reforge: reforge.hashes[path] }]
  })
  return changes
}
