import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyNativeTouchCadence } from './native-touch-cadence.mjs'
import { isSceneDrawBoundary } from './scene-draw-boundary.mjs'
import {
  oneExitReceipt,
  sameExitCommand,
  sourceFrameCadence,
  sourceResourceIO,
} from './source-exit-preparation.mjs'
import { verifyTouchStart } from './touch-trigger.mjs'

// The recorder can compress repeated paints into one render span.
// A span must cover the requested render exactly once in this visit.
function heldPartyPaints(states, sourceDraws, inSource, missing) {
  const painted = states.filter(
    (row) =>
      row.kind === 'actor-render' &&
      row.source === 'render:world' &&
      row.id === 'party' &&
      inSource(row),
  )
  return sourceDraws.map(
    ({ renderId }) =>
      oneExitReceipt(
        painted.filter(
          (row) => row.renderId <= renderId && renderId <= (row.throughRenderId ?? row.renderId),
        ),
        missing(renderId),
      ).state,
  )
}

function verifyLandingReceipts(party, landing, firstPaint, until, receipts) {
  const { stepFrame } = landing.state
  let held = landing
  if (stepFrame !== undefined) {
    // The position tap runs before the field step advances gait. Prove the one
    // expected phase change on this same native beat, before its first paint.
    assert(
      Number.isSafeInteger(stepFrame) && stepFrame >= 0 && stepFrame < 4,
      'settled source exit has an invalid native landing phase',
    )
    held = party.find(({ order, state }) => order > landing.order && !equal(state, landing.state))
    assert(
      held?.tick === landing.tick &&
        held.order < firstPaint?.order &&
        equal(held.state, { ...landing.state, stepFrame: (stepFrame + 1) % 4 }),
      'settled source exit did not paint the expected native landing phase',
    )
  }
  const sameLanding = (row) => {
    const commit = party.findLast(({ order }) => order < row.order)
    return (
      commit?.order >= held.order &&
      row.poses?.party?.commitOrder === commit.order &&
      equal(row.poses.party.state, commit.state) &&
      equal(commit.state, held.state)
    )
  }
  assert(
    party.every(
      ({ order, state }) => order <= held.order || order >= until || equal(state, held.state),
    ) && receipts.every(sameLanding),
    'settled source exit detached from the same landed walking pose',
  )
}

function submittedLanding(events, firstPaint, claim, touchdown, landing, inSource) {
  const presented =
    firstPaint &&
    events.find(
      (row) =>
        row.phase === 'dialogue-presentation' &&
        row.source === 'draw' &&
        row.renderId === firstPaint.renderId &&
        row.order > firstPaint.order &&
        row.order < claim.order,
    )
  assert(
    presented &&
      inSource(presented) &&
      equal(firstPaint.causalFrame, touchdown.clock) &&
      firstPaint.tick === landing.tick,
    'settled source exit lacks its actual landed source paint',
  )
  return presented
}

function verifyReservedPaints(landing, sourceDraws, heldPaints) {
  const paintedParty = heldPaints[0]
  assert(
    paintedParty?.drawStatus === 'drawn' &&
      paintedParty.frameSource === 'drawn' &&
      paintedParty.visible &&
      equal(paintedParty.position, landing.state.position) &&
      paintedParty.facing === landing.state.facing &&
      paintedParty.assetId === landing.state.sprite &&
      Number.isSafeInteger(paintedParty.frame) &&
      Number.isSafeInteger(paintedParty.frameResourceId),
    'settled source exit lacks its actual landed source paint',
  )
  const heldPixels = (pose) => [
    pose.position,
    pose.facing,
    pose.visible,
    pose.drawStatus,
    pose.frameSource,
    pose.assetId,
    pose.resourceAssetId,
    pose.frame,
    pose.frameResourceId,
  ]
  const firstPixels = heldPixels(paintedParty)
  for (const [i, pose] of heldPaints.entries())
    assert.deepEqual(
      heldPixels(pose),
      firstPixels,
      `settled source exit changed its landed actor paint at render ${sourceDraws[i].renderId}`,
    )
}

function verifyClaimBeat(gate, claim, beats) {
  const last = beats.length - 1
  const expectedTick = claim.tick
  const gateBeat = beats.find((beat) => beat.clock.frameId === gate.clock.frameId)
  assert(
    gateBeat &&
      equal(gateBeat.clock, gate.clock) &&
      gateBeat.after?.tick === gate.tick &&
      [expectedTick - 2, expectedTick - 1].includes(gate.tick) &&
      beats.every(
        (beat, index) =>
          beat.frozen === false &&
          [0, 1].includes(beat.after?.tick - beat.before?.tick) &&
          (index === 0
            ? beat.after.tick === beat.before.tick + 1
            : beat.before.tick === beats[index - 1].after.tick) &&
          (index < last ? beat.after.tick < expectedTick : beat.after.tick === expectedTick),
      ) &&
      beats[last].order < claim.order,
    'settled source exit did not claim its exact second world beat',
  )
}

// The automatic wait either pauses during resource preparation or expires
// and reaches the wake gate while the party is still standing on the door.
export function verifyExitPreparation(
  { boundary, gate, command, begin },
  { events, draws, actorEvents },
  inSource,
) {
  const { io, loaded } = sourceResourceIO(command, begin, events, inSource)
  let touch
  const lateGate = gate && gate.clock.frameId < io.clock.frameId
  const party = lateGate
    ? actorEvents?.filter((row) => row.kind === 'actor' && row.id === 'party' && inSource(row))
    : undefined
  // Projection refreshes republish the current pose. Only the position commit owns the touchdown.
  const landing = party?.findLast(
    (row) =>
      row.order < gate.order &&
      row.before?.position &&
      !equal(row.before.position, row.state.position),
  )
  if (lateGate)
    assert(
      landing?.source === 'commit:player.input' && landing.state.walking && landing.state.visible,
      'settled source exit lacks a native walked touchdown',
    )
  const touchdown =
    landing &&
    events.findLast((row) => row.phase === 'cadence' && row.order < landing.order && inSource(row))
  const start = touchdown || gate || boundary
  const beats = sourceFrameCadence(start, begin, events, draws, inSource)
  const ioIndex = beats.findIndex(({ clock }) => clock.frameId === io.clock.frameId)
  assert(
    ioIndex >= 0 &&
      beats[ioIndex].after?.tick === io.tick &&
      [loaded, begin].every((row) => row.tick === io.tick),
    'source exit freeze lacks its actual world beat',
  )
  for (const beat of beats.slice(ioIndex + 1)) {
    assert(
      beat.frozen === true && beat.before?.tick === io.tick && equal(beat.before, beat.after),
      'old world advanced while awaiting destination resources',
    )
  }
  if (!lateGate) {
    assert.equal(ioIndex, 0, 'automatic exit delay has no live wake gate')
    assert.deepEqual(start.clock, io.clock, 'automatic exit freeze missed the boundary clock')
    assert(
      gate || (command.order < boundary.order && boundary.order < io.order),
      'outgoing wait did not pause for its actual resource preparation',
    )
  } else {
    // Bind the reservation to the actual landed pose. A timer can settle on either
    // of the two source world beats before the stationary touch runs.
    assert(gate.order < command.order, 'automatic exit delay has no live wake gate')
    const claim = oneExitReceipt(
      events.filter((event) => event.phase === 'run-started' && event.runId === command.runId),
      'source exit lost the actual touch claim',
    )
    assert(
      claim.author?.kind === 'entity-behavior' &&
        claim.author.channel === 'trigger' &&
        equal(claim.self, command.occurrence.self) &&
        claim.author.scene === gate.scene &&
        claim.author.entity === command.occurrence.self.entity &&
        claim.activityId === command.activityId &&
        claim.runnerId === command.runnerId &&
        claim.parentRunId === null &&
        inSource(claim) &&
        gate.order < claim.order &&
        claim.order < command.order,
      'settled source exit lost its actual trigger owner',
    )
    assert.deepEqual(
      claim.clock,
      io.clock,
      'settled source exit trigger missed its own resource frame',
    )
    const door = canonicalScenes[claim.scene]?.entities.find(({ id }) => id === claim.author.entity)
    assert(
      door?.zone &&
        door.pages?.some(
          ({ trigger, triggerActivation }) =>
            trigger === claim.author.behavior && triggerActivation?.on === 'touch',
        ),
      'settled source exit is not an authored field touch',
    )
    const sourceDraws = draws.filter((row) => landing.order < row.order && row.order < claim.order)
    assert(
      touchdown?.after?.tick === landing.tick,
      'settled source exit detached from the same landed walking pose',
    )
    const presented = submittedLanding(events, sourceDraws[0], claim, touchdown, landing, inSource)
    verifyLandingReceipts(party, landing, sourceDraws[0], io.order, [
      gate,
      claim,
      command,
      ...beats.slice(1, ioIndex + 1),
      presented,
    ])
    const heldPaints = heldPartyPaints(
      actorEvents,
      sourceDraws,
      inSource,
      (renderId) => `settled source exit lacks one actor paint at render ${renderId}`,
    )
    verifyReservedPaints(landing, sourceDraws, heldPaints)
    verifyNativeTouchCadence({
      landing,
      delay: 2,
      dispatch: claim,
      effects: [command, io],
      sourceDraws,
      label: 'settled source exit',
    })
    const reserved = beats.slice(0, ioIndex + 1)
    verifyClaimBeat(gate, claim, reserved)
    touch = {
      landing,
      claim,
      worldBeats: reserved
        .slice(1)
        .filter(({ before, after }) => before.tick < after.tick)
        .map(({ order }) => order),
    }
  }
  return { io, loaded, frames: beats.map(({ order }) => order), ...(touch ? { touch } : {}) }
}

/** Prove a direct, walked source exit without inventing an authored wait. */
export function verifyStaticSourceExitTouch(
  trace,
  {
    scene,
    entity,
    destination,
    landing,
    sceneSession,
    sourceScene = canonicalScenes[scene],
    label,
  },
) {
  const { causes, worldRenders, events: states } = trace
  const claim = oneExitReceipt(
    causes.filter(
      ({ phase, author }) =>
        phase === 'run-started' &&
        author?.kind === 'entity-behavior' &&
        author.scene === scene &&
        author.entity === entity &&
        author.channel === 'trigger' &&
        (sceneSession === undefined || author.sceneSession === sceneSession),
    ),
    `${label}: expected one native touch claim`,
  )
  const inSource = (row) => row.scene === scene && row.sceneVisit === claim.sceneVisit
  const party = states.filter((row) => row.kind === 'actor' && row.id === 'party' && inSource(row))
  landing ??= party.findLast(
    ({ order, state, before }) =>
      order < claim.order && before?.position && !equal(before.position, state.position),
  )
  const door = sourceScene?.entities.find(({ id }) => id === entity)
  const { behavior } = claim.author
  const activation = door?.pages.find(
    ({ trigger, triggerActivation }) => trigger === behavior && triggerActivation?.on === 'touch',
  )?.triggerActivation
  const flow = door?.behaviors.trigger[behavior]?.flow
  const stage = flow?.stages.find(({ id }) => id === flow.initial)
  const [authored] = stage?.body ?? []
  assert(
    door?.zone &&
      activation &&
      stage?.body.length === 1 &&
      claim.stage === stage.id &&
      authored?.kind === 'loadScene' &&
      authored.scene === destination &&
      authored.transition?.kind === 'source' &&
      authored.transition.outMs > 0 &&
      claim.parentRunId === null &&
      Number.isSafeInteger(claim.runId) &&
      equal(claim.self, { scene, entity }),
    `${label}: source claim is not this authored field transition`,
  )
  const distance = ([col, row]) =>
    Math.max(Math.abs(col - door.pos.col), Math.abs(row - door.pos.row))
  assert(
    landing &&
      inSource(landing) &&
      landing.order < claim.order &&
      landing.source === 'commit:player.input' &&
      landing.before?.position &&
      landing.state.walking &&
      landing.state.visible &&
      distance(landing.before.position) > activation.range &&
      distance(landing.state.position) <= activation.range,
    `${label}: missing a walked touchdown into the authored range`,
  )
  const sameRun = (row) =>
    row.runId === claim.runId &&
    row.runnerId === claim.runnerId &&
    row.activityId === claim.activityId
  const command = oneExitReceipt(
    causes.filter((row) => row.phase === 'command' && sameRun(row)),
    `${label}: expected one actual direct load`,
  )
  const begin = oneExitReceipt(
    causes.filter(
      (row) =>
        row.phase === 'presentation-start' &&
        sameExitCommand(row, command) &&
        inSource(row) &&
        row.order > command.order,
    ),
    `${label}: missing actual source fade`,
  )
  assert(
    inSource(command) &&
      equal(command.occurrence.command, { kind: 'leaf', command: authored }) &&
      equal(command.occurrence.path, [stage.id, 0]) &&
      equal(command.clock, claim.clock),
    `${label}: source touch load changed`,
  )
  verifyTouchStart(claim, command)
  assert(
    begin.presentation?.kind === 'fade' &&
      begin.presentation.to === 1 &&
      begin.presentation.ms === authored.transition.outMs &&
      begin.presentation.start === begin.clock.now,
    `${label}: missing authored source fade`,
  )
  const { io, loaded } = sourceResourceIO(command, begin, causes, inSource)
  const touchdown = causes.findLast(
    (row) => row.phase === 'cadence' && row.order < landing.order && inSource(row),
  )
  assert(touchdown?.after?.tick === landing.tick, `${label}: missing actual landing cadence`)
  const beats = sourceFrameCadence(touchdown, begin, causes, worldRenders, inSource)
  const hold = beats.filter(
    (row) =>
      row.order > landing.order && row.order < claim.order && row.before.tick < row.after.tick,
  )
  assert.deepEqual(
    hold.map(({ before, after }) => [before.tick, after.tick]),
    [
      [landing.tick, landing.tick + 1],
      [landing.tick + 1, claim.tick],
    ],
    `${label}: missing a reserved world beat`,
  )
  assert(
    equal(hold.at(-1).clock, claim.clock) && hold.every(({ frozen }) => frozen === false),
    `${label}: touch missed its own cadence`,
  )
  const sourceDraws = worldRenders.filter(
    (row) => inSource(row) && landing.order < row.order && row.order < claim.order,
  )
  verifyNativeTouchCadence({
    landing,
    delay: 2,
    dispatch: claim,
    effects: [command, io],
    sourceDraws,
    label,
  })
  const samples = heldPartyPaints(
    states,
    sourceDraws,
    inSource,
    () => `${label}: missing the held player paint`,
  )
  assert(
    Number.isSafeInteger(samples[0]?.frame) &&
      Number.isSafeInteger(samples[0].frameResourceId) &&
      samples.every(
        (pose) =>
          pose.drawStatus === 'drawn' &&
          pose.frameSource === 'drawn' &&
          pose.visible &&
          pose.assetId === landing.state.sprite &&
          equal(
            [pose.position, pose.facing, pose.frame, pose.frameResourceId],
            [
              landing.state.position,
              landing.state.facing,
              samples[0].frame,
              samples[0].frameResourceId,
            ],
          ),
      ) &&
      party.every(
        ({ order, state }) =>
          order < landing.order ||
          order >= io.order ||
          equal(state.position, landing.state.position),
      ),
    `${label}: reserved paint detached from the actual landed player pose`,
  )
  const arrivalIndex = worldRenders.findIndex(
    (row) => row.order > begin.order && row.scene !== scene,
  )
  const exit = worldRenders[arrivalIndex - 1],
    arrival = worldRenders[arrivalIndex]
  assert(
    isSceneDrawBoundary(exit, arrival) && inSource(exit) && arrival.scene === destination,
    `${label}: missing its actual destination scene draw`,
  )
  assert(
    loaded.tick === claim.tick &&
      begin.tick === claim.tick &&
      beats
        .filter((row) => row.order > io.order)
        .every(
          (row) =>
            row.frozen === true && row.before.tick === claim.tick && equal(row.before, row.after),
        ),
    `${label}: old world advanced during source preparation`,
  )
  return { landing, claim, command, io, exit, arrival, hold }
}
