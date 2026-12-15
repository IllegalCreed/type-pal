import assert from 'node:assert/strict'

const sessionFields = {
  game: ['trigger', 'resume', 'auto', 'autoIp', 'triggerMode'],
  reforge: ['behavior'],
}
const named = (value) => typeof value === 'string' && value.length > 0

/** Both new captures and offline replays consume these raw NPC observations.
 * Resource, party and script events share the order counter, so gaps are valid.
 */
export function assertActorRecording(trace, engine) {
  assert(Object.hasOwn(sessionFields, engine), 'unrecognized actor recording engine')
  assert.equal(trace.overflow, false, 'actor recording overflow')
  assert.deepEqual(trace.errors, [], 'actor recording errors')
  let previous = -1
  let actors = 0
  for (const event of trace.actors ?? trace.events) {
    if (event.kind !== 'actor' || event.id === 'party') continue
    assert(
      named(event.scene) &&
        named(event.id) &&
        named(event.source) &&
        Number.isSafeInteger(event.order) &&
        event.order > previous &&
        Number.isSafeInteger(event.sceneVisit) &&
        event.sceneVisit > 0,
      `invalid actor recording identity at order ${event.order}`,
    )
    previous = event.order
    actors++
    assert(Number.isInteger(event.state?.state), `missing numeric state: ${event.id}`)
    for (const field of sessionFields[engine])
      assert(
        Object.hasOwn(event.state, field) && event.state[field] !== undefined,
        `missing actor ${field}: ${event.id}`,
      )
  }
  assert(actors, 'actor recording empty')
  return {
    status: 'passed',
    actors,
    fields: engine === 'game' ? 'native-state-and-script' : 'state-and-behavior-overrides',
  }
}
