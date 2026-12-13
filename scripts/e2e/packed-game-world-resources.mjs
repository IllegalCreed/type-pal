import { checkSpriteResources } from './sprite-resource-contract.mjs'
import { requireTrace, TraceObligation } from './trace-refinement.mjs'

/** Project Game's packed paint rows without inventing individual render clocks.
 * The packed recorder extends a row only when the whole observed picture is identical.
 */
export async function checkPackedGameWorldResources(trace, root) {
  const events = []
  const committed = new Map()
  let missingPartyDraws = 0
  try {
    requireTrace(
      Array.isArray(trace?.events),
      'world-draw-stream',
      'native events',
      null,
      'unknown',
    )
    for (const row of trace.events) {
      const visit = `${row.sceneVisit}/${row.scene}`
      if (row.kind === 'actor') {
        committed.set(`${visit}/${row.id}`, row)
        events.push(row)
      }
      if (row.kind !== 'world-draw') continue
      requireTrace(
        row.source === 'render:world' &&
          Number.isSafeInteger(row.sceneVisit) &&
          Object.hasOwn(row.actors ?? {}, 'party'),
        'world-draw-cast',
        'recorded Game world paint and explicit actor slots',
        row.order,
        'unknown',
      )
      for (const [id, pose] of Object.entries(row.actors)) {
        if (pose === null) continue
        const preceding = committed.get(`${visit}/${id}`)
        const sprite = preceding?.state?.sprite
        const witness = { order: row.order, scene: row.scene, id, assetId: pose.assetId }
        if (id === 'party' && sprite === undefined) {
          missingPartyDraws++
          continue
        }
        requireTrace(
          Number.isSafeInteger(sprite) && sprite > 0 && preceding.order < row.order,
          'committed-sprite-resource',
          'preceding native sprite selection',
          witness,
          'unknown',
        )
        requireTrace(pose.assetId === sprite, 'drawn-sprite-selection', sprite, witness)
        events.push({
          kind: 'actor-render',
          id,
          scene: row.scene,
          sceneVisit: row.sceneVisit,
          source: row.source,
          order: row.order,
          atMs: row.atMs,
          tick: row.tick,
          renderId: row.renderId,
          state: { ...pose, drawStatus: 'drawn', visible: true },
        })
      }
    }
    const proof = await checkSpriteResources({ events, resources: trace.resources }, 'game', root)
    return { ...proof, missingPartyDraws }
  } catch (error) {
    if (!(error instanceof TraceObligation)) throw error
    return {
      status: error.status,
      witness: { rule: error.rule, expected: error.expected, actual: error.actual },
      missingPartyDraws,
    }
  }
}
