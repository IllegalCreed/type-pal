import assert from 'node:assert/strict'
import { assertDependencyClosure, dependencyImpact } from './evidence-dependencies.mjs'

/** Determine current applicability after checking that the recording's producer graph is complete. */
export function assessRecordingApplicability({ recorded, current }) {
  assertDependencyClosure(recorded, current)
  // Closure equality fixes the path set and all roles, even for a declared runtime input.
  const sourceChanges = []
  for (const path of Object.keys(current.hashes).sort()) {
    if (recorded.hashes[path] === current.hashes[path]) continue
    sourceChanges.push({
      path,
      recorded: recorded.hashes[path],
      current: current.hashes[path],
      impact: dependencyImpact(current, path),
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
    const oldHash = Object.hasOwn(recorded, path) ? recorded[path] : null
    const newHash = Object.hasOwn(current, path) ? current[path] : null
    if (oldHash === newHash) return []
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
        recorded: oldHash,
        current: newHash,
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
