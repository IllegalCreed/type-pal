import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { canonicalScenes } from './entity-action-contract.mjs'
import { verifyNativeTouchCadence } from './native-touch-cadence.mjs'
import { isSceneDrawBoundary } from './scene-draw-boundary.mjs'
import { verifyCommandOrigin } from './script-command-origin.mjs'
import { verifyTouchStart } from './touch-trigger.mjs'

const leaf = (event) => event.occurrence?.command?.command

function one(rows, message) {
  assert.equal(rows.length, 1, message)
  return rows[0]
}

function sameOwner(row, command) {
  return (
    row.runId === command.runId &&
    row.activityId === command.activityId &&
    row.runnerId === command.runnerId &&
    equal(row.occurrence, command.occurrence)
  )
}

function sourceFrames(from, through, events, draws, inSource) {
  const first = from.clock.frameId
  const last = through.clock.frameId
  assert(Number.isSafeInteger(first) && Number.isSafeInteger(last) && last >= first)
  const inWindow = (row) => row.clock?.frameId >= first && row.clock?.frameId <= last
  const clocks = events.filter((row) => row.phase === 'clock' && inWindow(row))
  const beats = events.filter((row) => row.phase === 'cadence' && inWindow(row))
  assert.equal(clocks.length, last - first + 1, 'source preparation lacks native frame clocks')
  assert.equal(beats.length, clocks.length, 'source preparation lacks native world cadence')
  const paints = draws.filter(
    (draw) =>
      draw.causalFrame?.frameId >= first &&
      draw.causalFrame?.frameId <= last &&
      draw.order < through.order,
  )
  const expected = paints.at(-1)?.causalFrame.frameId === last ? beats.length : beats.length - 1
  assert.equal(paints.length, expected, 'source preparation is missing an old-world paint')
  for (const [i, beat] of beats.entries()) {
    const clock = clocks[i]
    const paint = paints[i]
    assert(
      inSource(clock) &&
        inSource(beat) &&
        clock.order < beat.order &&
        beat.clock.frameId === first + i &&
        equal(clock.clock, beat.clock) &&
        beat.clock.engine === 'reforge' &&
        !beat.clock.frozen &&
        !beat.clock.stepping,
      'source preparation cadence was detached from its native clock or visit',
    )
    if (paint) {
      assert(
        inSource(paint) && beat.order < paint.order && equal(paint.causalFrame, beat.clock),
        'source preparation borrowed a different source paint',
      )
      assert.equal(
        paint.tick,
        beat.after?.tick,
        'source preparation draw used a different world beat',
      )
      if (i)
        assert.equal(
          paint.previousRenderId,
          paints[i - 1].renderId,
          'source preparation lost an intervening paint',
        )
    }
  }
  assert.deepEqual(
    beats[0].clock,
    from.clock,
    'source preparation start is detached from the clock',
  )
  assert.deepEqual(
    beats.at(-1).clock,
    through.clock,
    'source preparation end is detached from the clock',
  )
  return beats
}

function sourceIO(command, begin, events, inSource) {
  assert(sameOwner(command, begin), 'source fade changed its actual command owner')
  const related = events.filter(
    (event) =>
      event.runId === command.runId &&
      event.occurrence?.id === command.occurrence.id &&
      event.phase.startsWith('work-io-'),
  )
  const io = one(
    related.filter((event) => event.phase === 'work-io-start'),
    'source exit lacks actual resource preparation',
  )
  const loaded = one(
    events.filter((event) => event.phase === 'work-io-end' && event.workId === io.workId),
    'source exit resource preparation lacks one matched settlement',
  )
  assert(
    Number.isSafeInteger(io.workId) &&
      related.length === 2 &&
      [io, loaded].every(
        (row) => sameOwner(row, command) && inSource(row) && row.aborted === false,
      ) &&
      command.order < io.order &&
      io.order < loaded.order &&
      loaded.order < begin.order,
    'source exit resource preparation changed its native command, visit or lifetime',
  )
  assert.deepEqual(
    command.clock,
    io.clock,
    'source exit resource preparation missed its command frame',
  )
  assert.deepEqual(
    loaded.clock,
    begin.clock,
    'source fade missed the actual resource settlement frame',
  )
  return { io, loaded }
}

function sourcePreparation(boundary, gate, command, begin, events, draws, inSource, actorEvents) {
  const { io, loaded } = sourceIO(command, begin, events, inSource)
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
  const beats = sourceFrames(start, begin, events, draws, inSource)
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
    const claim = one(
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
    const sourceDraws = draws.filter(
      (draw) => landing.order < draw.order && draw.order < claim.order,
    )
    const firstPaint = sourceDraws[0]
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
      touchdown?.after?.tick === landing.tick &&
        party.every(
          ({ order, state }) =>
            order <= held.order || order >= io.order || equal(state, held.state),
        ) &&
        [gate, claim, command, ...beats.slice(1, ioIndex + 1)].every(sameLanding),
      'settled source exit detached from the same landed walking pose',
    )
    const partyPaints = actorEvents.filter(
      (row) =>
        row.kind === 'actor-render' &&
        row.source === 'render:world' &&
        row.id === 'party' &&
        inSource(row),
    )
    const heldPaints = sourceDraws.map(
      (draw) =>
        one(
          partyPaints.filter(
            (row) =>
              row.renderId <= draw.renderId &&
              draw.renderId <= (row.throughRenderId ?? row.renderId),
          ),
          `settled source exit lacks one actor paint at render ${draw.renderId}`,
        ).state,
    )
    const paintedParty = heldPaints[0]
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
        sameLanding(presented) &&
        equal(firstPaint.causalFrame, touchdown.clock) &&
        firstPaint.tick === landing.tick &&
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
    verifyNativeTouchCadence({
      landing,
      delay: 2,
      dispatch: claim,
      effects: [command, io],
      sourceDraws,
      label: 'settled source exit',
    })
    const expectedTick = claim.tick
    const gateBeat = beats.find((beat) => beat.clock.frameId === gate.clock.frameId)
    assert(
      gateBeat &&
        equal(gateBeat.clock, gate.clock) &&
        gateBeat.after?.tick === gate.tick &&
        [expectedTick - 2, expectedTick - 1].includes(gate.tick) &&
        beats
          .slice(0, ioIndex + 1)
          .every(
            (beat, index) =>
              beat.frozen === false &&
              [0, 1].includes(beat.after?.tick - beat.before?.tick) &&
              (index === 0
                ? beat.after.tick === beat.before.tick + 1
                : beat.before.tick === beats[index - 1].after.tick) &&
              (index < ioIndex ? beat.after.tick < expectedTick : beat.after.tick === expectedTick),
          ) &&
        beats[ioIndex].order < claim.order,
      'settled source exit did not claim its exact second world beat',
    )
    touch = {
      landing,
      claim,
      worldBeats: beats
        .slice(1, ioIndex + 1)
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
  const claim = one(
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
  const command = one(
    causes.filter((row) => row.phase === 'command' && sameRun(row)),
    `${label}: expected one actual direct load`,
  )
  const begin = one(
    causes.filter(
      (row) =>
        row.phase === 'presentation-start' &&
        sameOwner(row, command) &&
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
  const { io, loaded } = sourceIO(command, begin, causes, inSource)
  const touchdown = causes.findLast(
    (row) => row.phase === 'cadence' && row.order < landing.order && inSource(row),
  )
  assert(touchdown?.after?.tick === landing.tick, `${label}: missing actual landing cadence`)
  const beats = sourceFrames(touchdown, begin, causes, worldRenders, inSource)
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
  const painted = states.filter(
    (row) =>
      row.kind === 'actor-render' &&
      row.source === 'render:world' &&
      row.id === 'party' &&
      inSource(row),
  )
  const samples = sourceDraws.map(
    ({ renderId }) =>
      one(
        painted.filter(
          (row) => row.renderId <= renderId && renderId <= (row.throughRenderId ?? row.renderId),
        ),
        `${label}: missing the held player paint`,
      ).state,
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

/** Prove the old world was held by the same actual source fade until it was replaced. */
export function verifySourceExitAutoWait(start, boundary, exit, events, draws, actorEvents) {
  const owner = start.occurrence.self
  const inSource = (event) => event.scene === start.scene && event.sceneVisit === start.sceneVisit
  const begins = events.filter((event) => {
    const command = leaf(event)
    return (
      event.phase === 'presentation-start' &&
      event.order > boundary.order &&
      event.order < exit.order &&
      inSource(event) &&
      command?.kind === 'loadScene' &&
      command.scene !== start.scene &&
      command.transition?.kind === 'source' &&
      command.transition.outMs > 0 &&
      event.presentation?.kind === 'fade' &&
      event.presentation.to === 1
    )
  })
  const begin = one(
    begins,
    'automatic exit wait lacks its same-frame source fade or prepared source fade',
  )
  const paused = boundary.phase === 'wait-pause'
  assert(
    inSource(boundary) &&
      sameOwner(boundary, start) &&
      boundary.waitId === start.waitId &&
      sameOwner(exit, start) &&
      (paused
        ? inSource(exit) &&
          exit.phase === 'wait-end' &&
          exit.reason === 'abort' &&
          exit.waitId === start.waitId
        : boundary.phase === 'wait-end' &&
          boundary.reason === 'deadline' &&
          exit.phase === 'run-ended' &&
          exit.aborted === true),
    'source exit changed its automatic wait or terminal owner',
  )
  const gate =
    boundary.phase === 'wait-end'
      ? one(
          events.filter(
            (event) =>
              event.phase === 'gate-wait' &&
              event.runId === start.runId &&
              event.occurrence?.id === start.occurrence.id &&
              event.order > boundary.order &&
              event.order < exit.order,
          ),
          'settled source exit wait lacks its wake gate',
        )
      : undefined
  const transition = leaf(begin)
  const sameCommand = (event) =>
    event.runId === begin.runId && event.occurrence?.id === begin.occurrence.id
  const sameEffect = (event) => sameOwner(event, begin) && event.effectId === begin.effectId
  const command = one(
    events.filter(
      (event) => event.phase === 'command' && sameCommand(event) && event.order < begin.order,
    ),
    'automatic exit fade lacks a unique native scene-load command',
  )
  assert(
    Number.isSafeInteger(begin.effectId) && command && inSource(command),
    'automatic exit fade lacks an actual scene-load command',
  )
  assert.deepEqual(leaf(command), transition, 'automatic exit fade changed its source load')
  assert.notEqual(begin.runId, start.runId, 'automatic wait borrowed its own run as a fade')
  const { from, ms, start: at } = begin.presentation
  assert(Number.isFinite(from) && from >= 0 && from < 1, 'automatic exit fade starts fully hidden')
  assert.equal(ms, transition.transition.outMs, 'automatic exit fade duration changed')
  assert.equal(at, begin.clock.now, 'automatic exit fade detached from its clock')
  const preparation = sourcePreparation(
    boundary,
    gate,
    command,
    begin,
    events,
    draws,
    inSource,
    actorEvents,
  )
  const finishes = events.filter(
    (event) =>
      event.phase === 'presentation-end' &&
      sameEffect(event) &&
      inSource(event) &&
      event.order > begin.order &&
      event.order < exit.order,
  )
  assert.equal(finishes.length, 1, 'automatic exit fade did not finish before cancellation')
  const [finish] = finishes
  assert.deepEqual(finish.presentation, { error: null, value: 1 }, 'automatic exit fade failed')
  assert(finish.clock.now >= at + ms, 'automatic exit fade finished prematurely')
  const aborts = events.filter(
    (event) =>
      event.phase === 'auto-aborted' &&
      inSource(event) &&
      event.activationId === start.activityId &&
      event.entity === owner.entity &&
      event.aborted === true &&
      event.order > finish.order &&
      event.order < exit.order,
  )
  assert(
    Number.isSafeInteger(start.activityId) && aborts.length === 1,
    'automatic exit wait lacks cancellation of its source activation',
  )
  const [abort] = aborts
  assert.deepEqual(finish.clock, abort.clock, 'old activation outlived the source fade frame')
  assert.deepEqual(finish.clock, exit.clock, 'automatic exit wait settled on another frame')
  const outgoing = draws.filter((draw) => draw.order > begin.order && draw.order < finish.order)
  const overlays = events.filter(
    (event) =>
      event.phase === 'presentation-draw' &&
      sameEffect(event) &&
      event.order > begin.order &&
      event.order < finish.order,
  )
  assert(
    outgoing.length && outgoing.length === overlays.length,
    'automatic exit wait lacks the complete outgoing world paints',
  )
  const preceding = draws.findLast((draw) => draw.order < begin.order)
  assert(
    preceding && outgoing[0].previousRenderId === preceding.renderId,
    'source preparation detached from the first outgoing fade paint',
  )
  const firstFrame = outgoing[0].causalFrame.frameId
  assert(
    [begin.clock.frameId, begin.clock.frameId + 1].includes(firstFrame),
    'automatic exit fade missed its first world paint',
  )
  for (const [index, draw] of outgoing.entries()) {
    const overlay = overlays[index]
    assert(inSource(draw) && inSource(overlay), 'automatic exit fade borrowed another visit')
    // Reforge paints the world, then the curtain, before the next frame.
    assert(
      draw.order < overlay.order && overlay.order < (outgoing[index + 1] ?? finish).order,
      'source fade overlay is outside its world draw',
    )
    assert.equal(draw.tick, begin.tick, 'old world moved during the automatic exit freeze')
    assert.equal(
      draw.causalFrame.frameId,
      firstFrame + index,
      'automatic exit draw sequence has a gap',
    )
    assert.deepEqual(
      draw.causalFrame,
      overlay.clock,
      'automatic exit fade detached from world draw',
    )
    assert.equal(overlay.presentation.color, transition.transition.color)
    const fraction = Math.min(1, (overlay.clock.now - at) / ms)
    assert.equal(
      overlay.presentation.value,
      from + (1 - from) * fraction,
      'automatic exit fade drew the wrong alpha',
    )
  }
  assert.equal(
    firstFrame + outgoing.length,
    finish.clock.frameId,
    'automatic exit fade lost its final outgoing paint',
  )
  const after = draws.find((draw) => draw.order > finish.order)
  assert(
    isSceneDrawBoundary(outgoing.at(-1), after) &&
      after.order > exit.order &&
      after.scene === transition.scene,
    'automatic exit wait lacked committed destination draw',
  )
  return { begin, finish, abort, after, frames: outgoing.length, preparation, gate }
}

/** A settled timer remains blocked by an owned gate until the source activation ends. */
export function verifySourceExitGateCancellation(start, end, exit, events, proof) {
  const sameWait = (event) =>
    event.runId === start.runId && event.occurrence?.id === start.occurrence.id
  const { gate } = proof
  assert(gate.order < proof.finish.order, 'settled source exit wake gate started after the fade')
  assert(Number.isSafeInteger(gate.gateId), 'settled source exit wake gate lacks identity')
  const settled = events.filter(
    (event) =>
      ['gate-ready', 'gate-rejected'].includes(event.phase) && event.gateId === gate.gateId,
  )
  assert.equal(settled.length, 1, 'settled source exit wake gate lacks unique settlement')
  const [rejected] = settled
  assert(
    rejected.phase === 'gate-rejected' &&
      rejected.aborted === true &&
      rejected.order > proof.abort.order &&
      rejected.order < exit.order,
    'settled source exit wake gate did not cancel with the outgoing activation',
  )
  for (const event of [gate, rejected]) {
    assert(
      sameWait(event) &&
        equal(event.occurrence, start.occurrence) &&
        event.runnerId === start.runnerId &&
        event.activityId === start.activityId &&
        event.signalActivityId === start.activityId &&
        event.scene === start.scene &&
        event.sceneVisit === start.sceneVisit,
      'settled source exit wake gate changed owner',
    )
  }
  assert.deepEqual(gate.clock, end.clock, 'settled source exit wake gate missed due frame')
  assert.deepEqual(
    rejected.clock,
    proof.abort.clock,
    'settled source exit wake gate missed abort frame',
  )
  const completions = events.filter((event) => event.phase === 'leaf-completed' && sameWait(event))
  assert.equal(completions.length, 1, 'settled source exit wait lacks unique leaf completion')
  const [completed] = completions
  verifyCommandOrigin(start, completed)
  assert.equal(completed.source, 'script-runner-core', 'source exit wait completion source')
  assert.deepEqual(completed.clock, end.clock, 'source exit wait completion clock')
  assert(
    completed.order > end.order &&
      completed.order < gate.order &&
      events.every(
        (event) =>
          event.runId !== start.runId ||
          event.order <= end.order ||
          event.order >= exit.order ||
          event.phase !== 'command',
      ),
    'settled source exit wait continued without owning the world',
  )
  assert(
    exit.scene === proof.after.scene && exit.sceneVisit === proof.after.sceneVisit,
    'settled source exit wait cancelled in a different destination',
  )
  return { rejected, completed }
}

export function verifySourceExitWakeGate(start, end, exit, events, draws, actorEvents) {
  const proof = verifySourceExitAutoWait(start, end, exit, events, draws, actorEvents)
  const { rejected } = verifySourceExitGateCancellation(start, end, exit, events, proof)
  return { ...proof, rejected }
}
