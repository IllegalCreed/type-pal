import assert from 'node:assert/strict'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyLandingNudgePaints } from './landing-nudge-paint.mjs'
import { verifyNativeTouchCadence, verifyTouchStride } from './native-touch-cadence.mjs'
import { verifyStairEntry } from './touch-trigger.mjs'

/** Attribute an elapsed automatic wait to a foreground staircase contact on its native beat. */
export function verifySettledTouchNudge({ gate, ready, events, worldRenders, actorEvents }) {
  const sameVisit = (row) => row.scene === gate.scene && row.sceneVisit === gate.sceneVisit
  const inHold = (row) => row.order >= gate.order && row.order <= ready.order
  const owner = gate.occurrence.self.entity
  // A foreground trigger can hold several different automatic runners at once.
  // Their activation epochs are independent of the optional authority epochs.
  const ownerActivation = (row) =>
    row.lifecycle?.activations.find((entry) => entry.activityId === gate.activityId)
  const active = ownerActivation(gate)
  assert(active?.entity === owner && !active.aborted, 'touch wake lacks its live automatic owner')
  const authorityEpoch = ({ epochs }) => (Object.hasOwn(epochs, owner) ? epochs[owner] : undefined)
  const window = events.filter(inHold)
  for (const row of window) {
    const activation = ownerActivation(row)
    assert(
      sameVisit(row) &&
        row.lifecycle?.sceneSession === active.sceneSession &&
        !Object.hasOwn(row.lifecycle.authority, owner) &&
        authorityEpoch(row.lifecycle) === authorityEpoch(gate.lifecycle) &&
        activation?.entity === owner &&
        activation.sceneSession === active.sceneSession &&
        activation.epoch === active.epoch &&
        activation.aborted === false,
      'touch wake changed automatic owner, authority or scene visit',
    )
  }
  const claims = window.filter(
    (row) =>
      row.phase === 'run-started' &&
      row.author?.kind === 'entity-behavior' &&
      row.author.channel === 'trigger' &&
      row.parentRunId === null,
  )
  assert.equal(claims.length, 1, 'touch wake lacks a unique foreground claim')
  const [claim] = claims
  const { entity, behavior, scene } = claim.author
  const zone = canonicalScenes[scene]?.entities.find((row) => row.id === entity)
  const activation = zone?.pages.find(
    (page) => page.trigger === behavior && page.triggerActivation?.on === 'touch',
  )?.triggerActivation
  assert(
    zone?.zone &&
      activation &&
      scene === gate.scene &&
      entity !== owner &&
      claim.author.sceneSession === active.sceneSession,
    'touch wake was not reserved by a static scene trigger',
  )
  const nudge = verifyStairEntry(claim, window, actorEvents)
  assert(
    claim.order > gate.order &&
      nudge.order < ready.order &&
      claim.clock?.frameId === ready.clock.frameId &&
      nudge.tick === claim.tick,
    'touch wake did not follow its first actual staircase effect',
  )
  const party = actorEvents.filter((row) => row.kind === 'actor' && row.id === 'party')
  const landing = party.findLast(
    (row) =>
      row.source === 'commit:player.input' &&
      sameVisit(row) &&
      row.order < gate.order &&
      row.before?.position,
  )
  const distance = ([col, row]) =>
    Math.max(Math.abs(col - zone.pos.col), Math.abs(row - zone.pos.row))
  assert(
    landing?.state.visible &&
      distance(landing.before.position) > activation.range &&
      distance(landing.state.position) <= activation.range &&
      landing.tick <= gate.tick &&
      gate.tick < claim.tick,
    'touch wake lacks the walked entry into its actual zone',
  )
  const sourceDraws = worldRenders.filter(
    (row) => row.order > landing.order && row.order < claim.order,
  )
  verifyNativeTouchCadence({
    landing,
    delay: 2,
    dispatch: claim,
    effects: [nudge],
    sourceDraws,
    label: 'staircase wake',
  })
  verifyTouchStride(landing, 'staircase wake', party, sourceDraws[0])
  const firstFrame = gate.clock.frameId
  const lastFrame = ready.clock.frameId
  const held = sourceDraws.filter((row) => row.order > gate.order)
  const cadence = window.filter((row) => row.phase === 'cadence')
  assert.equal(held.length, lastFrame - firstFrame, 'touch wake lost a held world paint')
  assert.equal(cadence.length, held.length, 'touch wake lost its actual world cadence')
  const partyPaints = actorEvents.filter(
    (row) => row.kind === 'actor-render' && row.id === 'party' && sameVisit(row),
  )
  const contact = (draw) => {
    const rows = partyPaints.filter(
      (row) => row.renderId <= draw.renderId && draw.renderId <= row.throughRenderId,
    )
    assert.equal(rows.length, 1, 'touch wake is missing its actual party paint')
    const pose = rows[0].state
    assert(
      pose.drawStatus === 'drawn' &&
        pose.frameSource === 'drawn' &&
        pose.visible &&
        Number.isSafeInteger(pose.frameResourceId),
      'touch wake did not draw the landed party',
    )
    assert.deepEqual([pose.position, pose.facing], [landing.state.position, landing.state.facing])
    return [pose.assetId, pose.frame, pose.frameResourceId]
  }
  const firstPaint = contact(sourceDraws[0])
  let tick = gate.tick
  for (const [index, draw] of held.entries()) {
    assert.equal(draw.causalFrame?.frameId, firstFrame + index, 'touch wake skipped a paint frame')
    assert.equal(draw.tick, tick, 'touch wake paint missed its native world beat')
    assert.deepEqual(contact(draw), firstPaint, 'touch wake changed the reserved party pose')
    const next = cadence[index]
    assert.equal(next.clock?.frameId, draw.causalFrame.frameId + 1)
    assert.equal(next.frozen, false, 'touch wake waited through a frozen frame')
    assert.equal(next.before?.tick, tick, 'touch wake lost native cadence continuity')
    assert([tick, tick + 1].includes(next.after?.tick), 'touch wake skipped a native world beat')
    tick = next.after.tick
    if (index < held.length - 1) assert(tick < claim.tick, 'touch wake missed its reserved beat')
  }
  assert.equal(tick, claim.tick, 'touch wake did not resume on the reserved beat')
  const paints = verifyLandingNudgePaints({ events: actorEvents, worldRenders }, events, nudge)
  return { landing, claim, nudge, held: held.map(({ order }) => order), paints }
}
