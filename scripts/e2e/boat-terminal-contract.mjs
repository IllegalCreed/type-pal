import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import source from '../../data/extracted/events/all.json' with { type: 'json' }
import { canonicalPosition } from './coordinate-evidence.mjs'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyMotionSlotLifetimes } from './motion-slot-contract.mjs'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { commandCompletion, verifyRunOrigin } from './script-command-origin.mjs'

const leaf = (event) => event.occurrence?.command?.command
const primary = source.segments[0].commands
const carrier = { scene: 's005', entity: 'e116' }
const rower = { scene: 's005', entity: 'e117' }
const pixel = ([col, row]) => [16 * (col - row), 8 * (col + row)]
const stride = (from, to) =>
  from.map(
    (axis, i) => axis + Math.sign(to[i] - axis) * Math.min([4, 2][i], Math.abs(to[i] - axis)),
  )

export function sourceRowerWord() {
  assert.deepEqual(primary[1515], { op: 'raw', opcode: 0x24, operands: [118, 36147, 0] })
  const word = primary.slice(36147, 36163)
  assert.deepEqual(primary[36163], { op: 'goto', to: 'L_36147', frameDelay: 0 })
  for (const command of word) {
    assert(
      command.op === 'raw' && [0x6c, 0x7d].includes(command.opcode),
      'unsupported primary rower instruction',
    )
    assert.deepEqual(command.operands, [65535, 4, 65534], 'primary rower stride changed')
  }
  return word
}

export function sourceBoatFrames() {
  const word = sourceRowerWord()
  let frame = 0
  // The first carrier step occurs before the rower's first independent update.
  return Array.from({ length: 72 }, (_, index) => {
    if (index && word[(index - 1) % word.length].opcode === 0x6c) frame = 1 - frame
    return frame
  })
}

function sourceBoatPositions(boat, party) {
  assert.deepEqual(primary[1516].operands, [47, 77, 0], 'unclassified primary boat ride')
  const goal = [47 * 32, 77 * 16]
  const points = []
  let next = party
  while (!same(next, goal)) {
    assert(points.length < 72, 'boat start detached from the primary route')
    next = stride(next, goal)
    points.push(canonicalPosition(next.map((axis, i) => axis + boat[i] - party[i])))
  }
  assert.equal(points.length, 72, 'boat start detached from the primary route')
  return points
}

function ownedBoatBody() {
  const flow = canonicalScenes.s005.entities.find((entity) => entity.id === carrier.entity)
    .behaviors.trigger['legacy-001'].flow
  return flow.stages.find((stage) => stage.id === 'initial').body
}

function proveBoatFade(causes, command, finalRide) {
  const owned = causes.filter(
    (event) => event.runId === command.runId && event.occurrence?.id === command.occurrence.id,
  )
  const begins = owned.filter((event) => event.phase === 'presentation-start')
  const ends = owned.filter((event) => event.phase === 'presentation-end')
  assert.equal(begins.length, 1, 'boat fade lacks its actual start')
  assert.equal(ends.length, 1, 'boat fade lacks its actual settlement')
  const [start] = begins,
    [end] = ends
  assert(end.order < finalRide.order, 'boat committed the final step before the actual blackout')
  const proof = checkPresentationEffects({ causes: [...owned, finalRide] })
  assert.equal(proof.status, 'proved', `boat fade actual output: ${proof.witness?.rule}`)
  assert.equal(end.presentation.value, 1, 'boat fade did not reach full black')
  return {
    fadeStart: { order: start.order, atMs: start.atMs },
    fadeEnd: { order: end.order, atMs: end.atMs },
  }
}

function boatPosition(raw, readPose, event, id) {
  const pose = event.poses?.[id]
  const latest = raw.events.findLast(
    (actor) =>
      actor.kind === 'actor' &&
      actor.id === id &&
      actor.scene === event.scene &&
      actor.sceneVisit === event.sceneVisit &&
      actor.order < event.order,
  )
  assert(
    latest?.state?.position?.every(Number.isFinite),
    `boat ${id} has no actual same-visit actor observation`,
  )
  if (pose || readPose === 'causal-snapshot')
    assert(
      pose?.commitOrder === latest.order && same(pose.state, latest.state),
      `boat ${id} terminal pose lacks its latest same-visit actor observation`,
    )
  return latest.state.position
}

function gameVoyage({ raw, rides, commands, ownPose, fromActor }) {
  const first = rides[0]
  const ride = primary[1516]
  assert(
    rides.every((event) => event.occurrence.ip === 1516 && same(event.occurrence.command, ride)),
    'boat ride differs from its actual primary instruction',
  )
  const continuation = commands.find(
    (event) => event.order > rides.at(-1).order && event.runId === first.runId,
  )
  assert(
    continuation?.sceneVisit === first.sceneVisit &&
      continuation.occurrence.ip === 1517 &&
      same(continuation.occurrence.command, primary[1517]),
    'boat route lacks its actual primary continuation',
  )
  const [x, y, height] = ride.operands
  const partyTarget = [x * 32 + height * 16, y * 16 + height * 8]
  const originBoat = ownPose(first, 'e116'),
    originParty = ownPose(first, 'party')
  const target = canonicalPosition(
    partyTarget.map((value, axis) => value + originBoat[axis] - originParty[axis]),
  )
  assert.deepEqual(
    ownPose(continuation, 'party'),
    partyTarget,
    'boat party missed primary terminal',
  )
  const commit = raw.events.findLast(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'e116' &&
      event.sceneVisit === first.sceneVisit &&
      event.order < continuation.order &&
      event.source === 'commit:partyRideEventObject',
  )
  assert(commit && commit.order > rides.at(-1).order, 'boat final source retry did not commit')
  const terminal = canonicalPosition(ownPose(continuation, 'e116'))
  assert.deepEqual(
    canonicalPosition(commit.state.position),
    terminal,
    'boat terminal differs from source commit',
  )
  const settlement = commit.order
  const settlementAtMs = commit.atMs
  const commitRows = raw.events.filter(
    (event) =>
      fromActor(event, 'commit:partyRideEventObject') &&
      event.order > first.order &&
      event.order < continuation.order,
  )

  return { continuation, terminal, target, settlement, settlementAtMs, commitRows, legs: [] }
}

// An authored leg is followed by boarding, a stroke change, or the final visible hold.
function verifyStrokeBoundary({ causes, commands, rides, ownPose }, leg, next, edge, last, frame) {
  if (leg === 0) {
    assert.equal(leaf(next).kind, 'mountParty', 'boat first step lacks rower mounting')
    const mounted = commandCompletion(causes, next, 'boarding completion')
    assert(
      next.order < mounted.order && mounted.order < rides[1].order,
      'boat rower mounting did not complete before departure',
    )
    assert.deepEqual(leaf(next).riders, [{ target: rower, dx: -2, dy: 2.25 }])
    assert.deepEqual(
      ownPose(mounted, 'e117'),
      ownPose(next, 'e117'),
      'boat mounting teleported the rower',
    )
  } else if (edge === last - 1) {
    const fade = commands.find(
      (event) => event.runId === rides[leg].runId && event.order > next.order,
    )
    assert.deepEqual(
      leaf(next),
      { kind: 'wait', ms: 80 },
      'boat penultimate step lost its last visible hold',
    )
    assert.deepEqual(
      leaf(fade),
      { kind: 'fade', dir: 'out', ms: 600 },
      'boat ride lacks its actual fade continuation',
    )
    return proveBoatFade(causes, fade, rides.at(-1))
  } else if (edge < last) {
    assert.deepEqual(
      leaf(next),
      { kind: 'setEntityFrame', target: rower, frame },
      'boat rower strike differs from the primary word',
    )
  }

  return null
}

function rideSlot(slotProof, ride) {
  const slots = [...slotProof.slots.values()].filter(
    (receipt) =>
      receipt.registration.runId === ride.runId &&
      receipt.registration.occurrence.id === ride.occurrence.id,
  )
  assert.equal(slots.length, 1, 'boat ride lacks a unique actual motion slot')
  const [{ registration, events }] = slots
  assert.equal(registration.slot.preserveFacing, true, 'boat ride changed carrier facing')
  assert.equal(registration.slot.slowCadence, false, 'boat introduced slow movement rest ticks')
  const end = events.find((event) => event.phase === 'motion-slot-settled')
  assert(end && end.outcome !== 'droppedByAuthority', 'boat ride did not settle')
  return { registration, end }
}

function reforgeVoyage(route, footprints) {
  const { raw, commands, causes, rides, ownPose, fromActor } = route
  const first = rides[0]
  const last = footprints.length - 1
  const legs = [],
    commitRows = []
  let curtain, arrival
  const body = ownedBoatBody()
  const phases = sourceBoatFrames()
  const boundaries = footprints
    .slice(0, -1)
    .map((_, index) => index)
    .filter((index) => index === 0 || index === last - 1 || phases[index] !== phases[index - 1])
    .concat(last)
  assert.equal(
    rides.length,
    boundaries.length,
    'boat authored ride lacks its exact source stroke legs',
  )
  const firstLeg = boundaries[0]
  assert.deepEqual(
    [leaf(first).to.col, leaf(first).to.row],
    footprints[firstLeg],
    'boat first leg differs from the actual primary first stride',
  )
  const authoredRides = body.flatMap((command, index) => (command.kind === 'ride' ? [index] : []))
  assert.equal(authoredRides.length, boundaries.length, 'boat canonical ride legs changed')
  // Boarding may cancel an ambient slot registered before this interval.
  // Keep its real origin, then select only the actual ride occurrences.
  const slotProof = verifyMotionSlotLifetimes(raw.causes, raw.precedingRuntime?.causes)
  for (const [leg, ride] of rides.entries()) {
    verifyRunOrigin(first, ride)
    const index = authoredRides[leg]
    const edge = boundaries[leg]
    const goal = footprints[edge]
    const command = leaf(ride)
    assert.deepEqual(ride.occurrence.path, ['initial', index], 'boat ride uses another occurrence')
    assert.deepEqual(command, body[index], 'boat ride differs from canonical author')
    assert.deepEqual(command.target, carrier)
    assert.equal(command.speed, 'slow')
    assert.deepEqual(
      command.to,
      { col: goal[0], row: goal[1], height: 0 },
      'boat leg omitted or changed an exact source stroke',
    )
    const { registration, end } = rideSlot(slotProof, ride)
    const continuation = commandCompletion(causes, ride, 'completed leaf for boat ride')
    assert(continuation.order > end.order, 'boat ride completed before its slot settled')
    const next = commands.find(
      (event) => event.runId === ride.runId && event.order > continuation.order,
    )
    assert(next, 'boat ride lacks its actual continuation')
    verifyRunOrigin(ride, next)
    assert.deepEqual(next.occurrence.path, ['initial', index + 1])
    assert.deepEqual(leaf(next), body[index + 1])
    assert.equal(end.sceneVisit, first.sceneVisit, 'boat settlement borrowed another visit')
    const terminal = canonicalPosition(ownPose(end, 'e116'))
    assert.deepEqual(
      terminal,
      goal,
      leg
        ? 'boat actual terminal differs from its source/authored target'
        : 'boat first leg missed its exact source target',
    )
    assert.deepEqual(
      canonicalPosition(ownPose(continuation, 'e116')),
      terminal,
      'boat completion changed terminal',
    )
    assert.deepEqual(
      canonicalPosition(ownPose(next, 'e116')),
      terminal,
      'boat next leaf changed terminal',
    )
    const actual = raw.events.filter(
      (event) =>
        fromActor(event, 'commit:meta.entity.pos') &&
        event.order > registration.order &&
        event.order < end.order,
    )
    const previous = (boundaries[leg - 1] ?? -1) + 1
    assert.deepEqual(
      actual.map((commit) => canonicalPosition(commit.state.position)),
      footprints.slice(previous, edge + 1),
      'boat leg lost an actual source position or added a stride',
    )
    commitRows.push(...actual)

    const fade = verifyStrokeBoundary(route, leg, next, edge, last, phases[edge])
    if (fade) curtain = fade
    legs.push({
      command: ride.order,
      settlement: end.order,
      completion: continuation.order,
      position: terminal,
    })
    if (edge === last)
      arrival = { continuation, terminal, settlement: end.order, settlementAtMs: end.atMs }
  }
  assert(curtain, 'boat final step lacks its actual black curtain')
  return { ...arrival, target: footprints[last], commitRows, legs, curtain }
}

function boatStepDraws(raw, engine, sameRide, footprints, commitRows, continuation) {
  const last = footprints.length - 1
  const worldDraws = raw.worldRenders.filter(sameRide)
  const actorDraws = raw.events.filter(
    (event) => event.kind === 'actor-render' && event.id === 'e116' && sameRide(event),
  )
  return commitRows.map((commit, index) => {
    const through = commitRows[index + 1]?.order ?? continuation.order
    const draw = worldDraws.find((event) => event.order > commit.order && event.order < through)
    if (index !== last) {
      assert(draw, 'boat actual movement missed a world draw')
      const actor = actorDraws.find(
        (event) =>
          event.renderId <= draw.renderId &&
          (event.throughRenderId ?? event.renderId) >= draw.renderId,
      )
      assert(actor?.state.drawStatus === 'drawn', 'boat movement lacks an actual carrier sprite')
      assert.deepEqual(
        canonicalPosition(actor.state.position),
        footprints[index],
        'boat drawn position detached from the actual move',
      )
    } else if (engine === 'game') assert(!draw, 'boat exposed the primary final step before fade')
    return {
      order: commit.order,
      atMs: commit.atMs,
      position: footprints[index],
      draw: draw && { order: draw.order, renderId: draw.renderId, atMs: draw.atMs },
    }
  })
}

/** A fade may begin in the same Game tick as the final ride commit, before another
 * world draw. Prove completion from the actual source continuation/slot settlement;
 * the last sampled draw remains a separate observation, never an endpoint oracle.
 */
export function assertBoatRouteTerminal(
  raw,
  engine,
  { startOrder, endOrder, readPose = 'causal-snapshot' },
) {
  assert(['game', 'reforge'].includes(engine), 'unknown boat engine')
  assert(['causal-snapshot', 'actor-observation'].includes(readPose), 'unknown boat pose recording')
  const causes = raw.causes.filter(
    (event) => event.order > startOrder && event.order <= endOrder && event.scene === 's005',
  )
  const commands = causes.filter((event) => event.phase === 'command')
  const rides = commands.filter((event) =>
    engine === 'game'
      ? event.actor === 116 && event.channel === 'trigger' && event.command?.opcode === 0x3f
      : leaf(event)?.kind === 'ride' && leaf(event).target.entity === 'e116',
  )
  assert(rides.length, 'boat route has no actual ride command')
  const first = rides[0]
  assert(
    rides.every((event) => event.runId === first.runId && event.sceneVisit === first.sceneVisit),
    'boat route mixes ride invocations',
  )
  const ownPose = (event, id) => boatPosition(raw, readPose, event, id)
  const footprints = sourceBoatPositions(
    engine === 'game' ? ownPose(first, 'e116') : pixel(ownPose(first, 'e116')),
    engine === 'game' ? ownPose(first, 'party') : pixel(ownPose(first, 'party')),
  )
  const sameRide = (event) => event.scene === 's005' && event.sceneVisit === first.sceneVisit
  const fromActor = (event, source) =>
    event.kind === 'actor' &&
    event.id === 'e116' &&
    sameRide(event) &&
    event.source === source &&
    !same(event.before?.position, event.state.position)

  const route = { raw, commands, causes, rides, ownPose, fromActor }
  const { continuation, terminal, target, settlement, settlementAtMs, commitRows, legs, curtain } =
    engine === 'game' ? gameVoyage(route) : reforgeVoyage(route, footprints)
  assert.deepEqual(terminal, target, 'boat actual terminal differs from its source/authored target')
  assert.deepEqual(
    commitRows.map((event) => canonicalPosition(event.state.position)),
    footprints,
    'boat actual trace lost primary carrier steps',
  )
  const steps = boatStepDraws(raw, engine, sameRide, footprints, commitRows, continuation)
  return {
    status: 'proved',
    runId: first.runId,
    sceneVisit: first.sceneVisit,
    command: first.order,
    settlement,
    continuation: continuation.order,
    position: terminal,
    legs,
    steps,
    settlementAtMs,
    ...curtain,
  }
}
