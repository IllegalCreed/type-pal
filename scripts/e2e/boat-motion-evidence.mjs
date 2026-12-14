import assert from 'node:assert/strict'
import { writeEvidenceArtifact } from './evidence-artifact.mjs'

export async function recordBoatPresentation(page, out) {
  const frames = await page.evaluate(() => {
    window.__palacePresentation.seal()
    return JSON.stringify(window.__palacePresentation.read())
  })
  const recording = JSON.parse(frames)
  const artifact = await writeEvidenceArtifact(out, '006-presentation.json', recording)
  assert.equal(recording.overflow, false, 'boat presentation overflow')
  assert.deepEqual(recording.errors, [], 'boat presentation errors')
  for (const scene of ['s005', 's014'])
    assert(
      recording.frames.some(
        (frame) => frame.painted && recording.worlds[frame.world]?.scene === scene,
      ),
      `missing submitted boat presentation in ${scene}`,
    )
  return artifact
}

/** Joint poses at actual completed world draws, derived only from committed actor records.
 * Intermediate nested setters are not simultaneous boat/party poses. The general NPC
 * contract still checks those commits; this projection proves the visible mounted relation.
 */
export function boatMotionEvidence(trace, startOrder, endOrder) {
  assert.equal(trace.overflow, false, 'boat source overflow')
  assert.deepEqual(trace.errors, [], 'boat source errors')
  const events = trace.events
    .filter((event) => event.kind === 'actor')
    .sort((a, b) => a.order - b.order)
  const current = new Map(),
    samples = []
  let cursor = 0
  for (const draw of trace.worldRenders) {
    while (cursor < events.length && events[cursor].order < draw.order) {
      const event = events[cursor++]
      current.set(`${event.sceneVisit}/${event.scene}/${event.id}`, event.state)
    }
    if (draw.scene !== 's005' || draw.order <= startOrder || draw.order > endOrder) continue
    const actor = (id) => current.get(`${draw.sceneVisit}/s005/${id}`)
    // Reject incomplete coordinates before conversion can turn a null axis into zero.
    const dimensions = actor('party')?.position?.length
    assert(
      (dimensions === 2 || dimensions === 3) &&
        ['party', 'e116', 'e117'].every((id) => {
          const position = actor(id)?.position
          return (
            Array.isArray(position) &&
            position.length === dimensions &&
            position.every(Number.isFinite)
          )
        }),
      `boat draw ${draw.order} has no complete committed pose`,
    )
    const sample = {
      position: actor('party').position,
      facing: actor('party').facing,
      e116: actor('e116').position,
      e117: actor('e117').position,
      e123: actor('e123')?.position ?? null,
      e123Visible: actor('e123')?.visible ?? null,
    }
    const previous = samples.at(-1)
    if (!previous || JSON.stringify(previous.pose) !== JSON.stringify(sample))
      samples.push({ pose: structuredClone(sample), order: draw.order, renderId: draw.renderId })
  }
  assert(samples.length >= 3, 'missing committed/rendered boat motion')
  return samples.map(({ pose, ...identity }) => ({ ...pose, ...identity }))
}
