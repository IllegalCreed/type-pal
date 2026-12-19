import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { continuousGrid } from '../continuous-route.mjs'
import { verifyMotionSlotLifetimes } from '../motion-slot-contract.mjs'
import { inspectArrivalFade } from './boarding-fades.mjs'
import { sourceLeaf } from './script-source.mjs'
import {
  actorPx,
  assetId,
  difference,
  measureSuzhouFrameDelivery,
  visibleWorld,
} from './world-paint.mjs'

function boatPixels([col, row, half]) {
  return [col * 32 + half * 16, row * 16 + half * 8]
}

export function inspectPaintedSuzhouRide(rows, draws, source, issue, reforgeTrace) {
  const berth = boatPixels(source[3501].operands)
  const goal = boatPixels(source[3510].operands)
  assert.equal(source[3510].opcode, 0x3f)
  const sourceSteps = (berth[0] - goal[0]) / 4
  const expected = Array.from({ length: sourceSteps }, (_, index) => [
    berth[0] - index * 4,
    berth[1] - index * 2,
  ])
  assert.deepEqual(
    expected.at(-1).map((value, index) => value - [4, 2][index]),
    goal,
  )
  const deck = rows.filter(
    (row) =>
      visibleWorld(row) &&
      row.world.scene === 's005' &&
      row.world.cast.some(({ id, asset }) => id === 'party' && assetId(asset) === 232),
  )
  const poseFor = (row, id) => row.world.cast.find((actor) => actor.id === id)
  const beats = deck.filter(
    (row, index) =>
      !index ||
      !equal(poseFor(row, 'party')?.position, poseFor(deck[index - 1], 'party')?.position),
  )
  const points = beats.map((row) => ({
    frame: row.id,
    atMs: row.atMs,
    position: poseFor(row, 'party')?.position,
    renderId: draws.get(row.id)?.renderId,
    order: draws.get(row.id)?.order,
  }))
  if (
    !equal(
      points.map(({ position }) => position),
      expected,
    ) ||
    points.some(({ renderId }) => !Number.isInteger(renderId))
  )
    issue('missing-or-wrong-painted-suzhou-boat-steps', { expected, actual: points })
  const wrongPose = deck.find((row) => {
    const party = poseFor(row, 'party')
    const boat = poseFor(row, 'e126')
    return (
      !boat ||
      assetId(boat.asset) !== 231 ||
      boat.facing !== 'down' ||
      boat.frame !== 0 ||
      !equal(difference(party.position, boat.position), [0, 0]) ||
      party.frame !== 0 ||
      party.facing !== (equal(party.position, berth) ? 'down' : 'left') ||
      !equal(difference(party.position, row.world.camera), [160, 112]) ||
      row.world.cast.some(({ id }) => id === 'party-member-1' || id === 'e125') ||
      row.ink.length ||
      row.slots.length
    )
  })
  if (wrongPose)
    issue('wrong-painted-suzhou-boat-seat-or-world', {
      frame: wrongPose.id,
      cast: wrongPose.world.cast,
      camera: wrongPose.world.camera,
      ink: wrongPose.ink,
    })
  const cadence = points.slice(2).map((point, index) => {
    const previous = points[index + 1]
    const wallMs = point.atMs - previous.atMs
    if (!reforgeTrace || (wallMs >= 65 && wallMs <= 135)) return { elapsed: wallMs, wallMs }
    try {
      const first = draws.get(previous.frame)
      const last = draws.get(point.frame)
      assert.equal(
        last?.tick,
        first?.tick + 1,
        'ship movement did not occur on consecutive world beats',
      )
      const move = reforgeTrace.events.find(
        (event) =>
          event.kind === 'actor' &&
          event.id === 'e126' &&
          event.source === 'commit:meta.entity.pos' &&
          event.scene === last?.scene &&
          event.sceneVisit === last.sceneVisit &&
          event.tick === last.tick &&
          event.order > first.order &&
          event.order < last.order &&
          equal(actorPx(event.before.position, 'reforge'), previous.position) &&
          equal(actorPx(event.state.position, 'reforge'), point.position),
      )
      assert(
        move && reforgeTrace.worldRenders.find(({ order }) => order > move.order) === last,
        'native ship motion missed its first available paint',
      )
      const delivery = measureSuzhouFrameDelivery(reforgeTrace, draws, previous, point)
      return { elapsed: delivery.activeMs, wallMs, move: move.order, delivery }
    } catch (error) {
      return { elapsed: wallMs, wallMs, timingError: error.message }
    }
  })
  const worst = cadence.findIndex(({ elapsed }) => elapsed < 65 || elapsed > 135)
  if (
    cadence.length !== sourceSteps - 2 ||
    worst >= 0 ||
    Math.abs((points.at(-1)?.atMs ?? 0) - (points[1]?.atMs ?? 0) - 100 * (sourceSteps - 2)) > 150
  )
    issue('wrong-painted-suzhou-boat-cadence', {
      frame: points[worst + 2]?.frame,
      elapsed: cadence[worst]?.elapsed,
      timing: cadence[worst],
      clocks: points.map(({ atMs }) => atMs),
    })
  const adjustedPaints = cadence.flatMap((beat, index) =>
    beat.delivery ? [{ frame: points[index + 2].frame, ...beat }] : [],
  )
  return { berth, goal, points, adjustedPaints }
}

// The ride is a scripted move. Unlike an automatic one-step attempt it
// has no outcome flag. Its position must commit before the caller resumes.
function settledRide(causes, ride, board, depart) {
  if (!board || !ride || !depart) return false
  const events = causes.filter(
    (e) => e.phase.startsWith('motion-slot-') && e.slotId === board.slotId,
  )
  const receipt = verifyMotionSlotLifetimes(events).slots.get(board.slotId)
  if (receipt?.registration !== board || receipt.phase !== 'settled') return false
  const [, commit, end] = receipt.events
  return (
    board.slot.kind === 'move' &&
    board.runnerId === ride.runnerId &&
    board.activityId === ride.activityId &&
    board.sceneVisit === ride.sceneVisit &&
    equal(board.occurrence, ride.occurrence) &&
    commit?.phase === 'motion-slot-committed' &&
    board.order < commit.order &&
    end?.phase === 'motion-slot-settled' &&
    commit.order < end.order &&
    end.order < depart.order &&
    end.outcome === undefined
  )
}

export function inspectBoatNative(rows, draws, trace, calls, keys, engine, source, issue) {
  const vessel = inspectPaintedSuzhouRide(
    rows,
    draws,
    source,
    issue,
    engine === 'reforge' ? trace : undefined,
  )
  if (!calls.dealer || !calls.landing) return vessel
  const { dealer, landing } = calls
  const native = trace.causes.filter(({ order }) => order > dealer.order && order < landing.order)
  const game = engine === 'game'
  const rideOwner = native.find(
    (event) =>
      event.phase === 'run-started' &&
      event.parentRunId === dealer.runId &&
      event.author?.kind === 'entity-behavior' &&
      event.author.entity === 'e126' &&
      event.author.channel === 'trigger' &&
      event.self?.entity === 'e126',
  )
  const ride = native.find(
    (event) =>
      event.phase === 'command' &&
      (game
        ? event.ip === 3510 && event.actor === 126 && equal(event.command, source[3510])
        : event.runId === rideOwner?.runId &&
          sourceLeaf(event)?.kind === 'ride' &&
          equal(sourceLeaf(event).target, { scene: 's005', entity: 'e126' }) &&
          equal(
            [sourceLeaf(event).to.col, sourceLeaf(event).to.row, sourceLeaf(event).to.height],
            [...continuousGrid(vessel.points.at(-1)?.position ?? vessel.goal, 'game'), 0],
          )),
  )
  const depart = native.find(
    (event) =>
      event.phase === 'command' &&
      (game
        ? event.ip === 3514 && event.actor === 126 && equal(event.command, source[3514])
        : event.runId === dealer.runId &&
          sourceLeaf(event)?.kind === 'loadScene' &&
          sourceLeaf(event).scene === 's021'),
  )
  const out = game
    ? depart
    : native.find(
        (event) =>
          event.phase === 'command' &&
          event.runId === rideOwner?.runId &&
          sourceLeaf(event)?.kind === 'fade' &&
          sourceLeaf(event).dir === 'out' &&
          sourceLeaf(event).ms === 600,
      )
  const board = native.find((event) =>
    game
      ? event.phase === 'command' && event.ip === 3509 && event.actor === 126
      : event.phase === 'motion-slot-registered' &&
        event.occurrence?.id === ride?.occurrence.id &&
        event.runId === ride?.runId,
  )
  const lastKey = keys.findLast(
    ({ key, type, phase, order }) =>
      key === 'Enter' &&
      type === 'keydown' &&
      phase === 'sail-to-suzhou' &&
      order < (ride?.order ?? Infinity),
  )
  const terminal = ['party', 'e126'].map((id) =>
    trace.events.find(
      (event) =>
        event.kind === 'actor' &&
        event.id === id &&
        event.scene === 's005' &&
        event.order > ride?.order &&
        event.order < depart?.order &&
        equal(actorPx(event.state.position, engine), vessel.goal),
    ),
  )
  const closeOut = rows.findLast((row) => row.atMs <= terminal[0]?.atMs)
  const nativeWindow = game
    ? [
        native.filter(({ phase, ip, actor }) => phase === 'command' && ip === 3510 && actor === 126)
          .length === 72,
        board?.order < ride?.order,
        native.some(
          ({ phase, ip, order }) => phase === 'command' && ip === 3508 && order < board?.order,
        ),
      ]
    : [
        board?.order > ride?.order,
        settledRide(trace.causes, ride, board, depart),
        !!closeOut?.darkImage &&
          terminal[0]?.source === 'commit:nudgeParty' &&
          terminal[1]?.source === 'commit:e.pos',
      ]
  if (
    !(lastKey?.order < ride?.order && ride.order < depart?.order && depart.order < landing.order) ||
    !nativeWindow.every(Boolean) ||
    terminal.some((event) => !event) ||
    keys.some(
      ({ type, order }) => type === 'keydown' && order > lastKey?.order && order < landing.order,
    )
  )
    issue('boat-not-bound-to-native-mount-settlement-and-arrival', {
      ride: ride?.order,
      board: board?.order,
      depart: depart?.order,
      landing: landing.order,
      lastKey: lastKey?.order,
      terminal: terminal.map((item) => item?.order),
      nativeWindow,
    })
  return {
    ...vessel,
    rideOrder: ride?.order,
    arrivalOrder: landing.order,
    terminalOrders: terminal.map((item) => item?.order),
    boardingHoldMs: vessel.points[1]?.atMs - vessel.points[0]?.atMs,
    arrivalTransition: inspectArrivalFade(rows, trace, landing, out, depart, vessel, engine, issue),
  }
}
