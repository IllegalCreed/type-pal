import assert from 'node:assert/strict'
import { hashRepositoryFiles } from './evidence-dependencies.mjs'
import { checkPackedGameWorldResources } from './packed-game-world-resources.mjs'
import { checkSpriteResources } from './sprite-resource-contract.mjs'

async function verifyWorldResources(root, { engine, trace, packedGame, coveredDrawOrders }) {
  if (packedGame) {
    assert.equal(engine, 'game', 'the packed world dialect comes from the Game recorder')
    return { engine, stream: 'world-draw', ...(await checkPackedGameWorldResources(trace, root)) }
  }
  const covered = new Set(coveredDrawOrders)
  const remaining = covered.size
    ? {
        ...trace,
        events: trace.events.filter(
          ({ kind, order }) => kind !== 'actor-render' || !covered.has(order),
        ),
      }
    : trace
  return {
    engine,
    stream: 'actor-render',
    previouslyCheckedDraws: covered.size,
    ...(await checkSpriteResources(remaining, engine, root)),
  }
}

export async function compareStoryWorldResources(root, sides) {
  const proofs = await Promise.all(sides.map((side) => verifyWorldResources(root, side)))
  const paths = proofs.flatMap(({ sources }) => Object.keys(sources ?? {}))
  const current = await hashRepositoryFiles(root, paths)
  const findings = []
  for (const { engine, status, sources, witness, missingPartyDraws } of proofs) {
    for (const [path, hash] of Object.entries(sources ?? {}))
      assert.equal(current[path], hash, `sprite proof source changed during comparison: ${path}`)
    if (status !== 'proved')
      findings.push({
        type: status === 'unknown' ? 'evidence-gap' : 'draw-resource-mismatch',
        field: 'draw-resources',
        engine,
        status,
        witness,
      })
    if (missingPartyDraws)
      findings.push({
        type: 'evidence-gap',
        field: 'party-draw-resource-selection',
        engine,
        status: 'unknown',
        witness: {
          rule: 'committed-party-sprite-resource',
          expected: 'effective party sprite committed before the draws',
          actual: { missingPartyDraws },
        },
      })
  }
  return { proofs, findings }
}
