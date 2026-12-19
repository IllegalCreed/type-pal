import { createHash } from 'node:crypto'
import { isDeepStrictEqual as equal } from 'node:util'
import { verifyStoryWorkIO } from '../story-presentation-intent.mjs'
import { sourceLeaf } from './script-source.mjs'
import {
  actorPx,
  assetId,
  measureSuzhouFrameDelivery,
  normalizeInk,
  visibleWorld,
} from './world-paint.mjs'

function inspectCoveredSuzhouLoad(trace, load, black, ready) {
  if (!(load?.atMs >= black.atMs && load.order < ready.order)) return null
  const causes = trace.causes.filter(
    (event) =>
      event.order >= load.order &&
      event.order < ready.order &&
      event.runId === load.runId &&
      event.occurrence?.id === load.occurrence.id,
  )
  const { completed, pending } = verifyStoryWorkIO({ causes })
  if (completed.length !== 1 || pending.length) return null
  const [io] = completed
  const start = causes.find(({ order }) => order === io.start)
  const end = causes.find(({ order }) => order === io.end)
  const readyProjection = trace.causes.find(
    (event) =>
      event.phase === 'runtime-projection-start' &&
      event.scene === 's021' &&
      event.sceneVisit === ready.sceneVisit &&
      event.order > end.order &&
      event.order < ready.order,
  )
  const nextClock = trace.causes.find((event) => event.phase === 'clock' && event.order > end.order)
  if (
    !readyProjection ||
    ![end.clock?.frameId, nextClock?.clock.frameId].includes(readyProjection.clock?.frameId) ||
    !(start.atMs >= black.atMs && end.atMs <= ready.atMs && end.atMs >= start.atMs)
  )
    return null
  const duration = end.atMs - start.atMs
  return {
    start: io.start,
    end: io.end,
    projection: readyProjection.order,
    duration,
    remaining: ready.atMs - black.atMs - duration,
  }
}

export function inspectArrivalFade(rows, trace, landing, outgoing, load, vessel, engine, issue) {
  const last = rows.find(({ id }) => id === vessel.points.at(-1)?.frame)
  const black = rows.find(
    (row) => row.atMs >= outgoing?.atMs && row.imageSample.every((value) => value === 0),
  )
  const arrival = rows.find((row) => row.world?.scene === 's021' && visibleWorld(row))
  const ready = trace.events.find(
    ({ kind, phase, scene, atMs }) =>
      kind === 'scene-lifecycle' && phase === 'ready' && scene === 's021' && atMs >= outgoing?.atMs,
  )
  const prepared =
    engine === 'game'
      ? trace.causes.find(
          ({ phase, ip, runId }) => phase === 'command' && ip === 7004 && runId === landing.runId,
        )
      : trace.causes.findLast(
          (event) =>
            event.runId === landing.runId &&
            event.phase === 'leaf-completed' &&
            event.occurrence?.path?.[1] === 'entry' &&
            event.occurrence.path[2] === 'prepare',
        )
  if (!last || !outgoing || !black || !arrival || !ready || !prepared) {
    issue('missing-suzhou-arrival-transition-witness', {
      last: last?.id,
      outgoing: outgoing?.order,
      black: black?.id,
      arrival: arrival?.id,
      ready: ready?.order,
      prepared: prepared?.order,
    })
    return null
  }
  const prepareIO = trace.causes
    .filter(
      (event) =>
        event.runId === landing.runId &&
        event.phase === 'work-io-start' &&
        event.order < prepared.order,
    )
    .flatMap((start) => {
      const end = trace.causes.find(
        (event) =>
          event.runId === landing.runId &&
          event.phase === 'work-io-end' &&
          event.occurrence?.id === start.occurrence?.id &&
          event.order > start.order &&
          event.order < prepared.order,
      )
      return end
        ? [
            {
              start: start.order,
              end: end.order,
              command: sourceLeaf(start)?.kind,
              duration: end.atMs - start.atMs,
            },
          ]
        : []
    })
  const between = (a, b) => rows.filter(({ id }) => id >= a.id && id < b.id)
  const faded = between(last, black).filter(({ atMs }) => atMs >= outgoing.atMs)
  const brightness = (row) => row.imageSample.reduce((total, value) => total + value, 0)
  const sourceBrightness = brightness(last)
  const levels = faded.map((row) => brightness(row) / sourceBrightness)
  const badSourceFrame = faded.find(
    (row) =>
      !row.darkImage &&
      (!equal(row.world?.camera, last.world.camera) ||
        row.world?.scene !== 's005' ||
        !equal(row.world.cast, last.world.cast) ||
        row.ink.length ||
        row.slots.length),
  )
  const full = rows.find(
    ({ id, world, effects }) =>
      id > arrival.id &&
      world?.scene === 's021' &&
      (engine === 'game' ? effects.paletteFade === null : effects.paletteFade === 0),
  )
  const badTarget =
    full &&
    between(arrival, full).find(
      (row) =>
        !row.darkImage &&
        (!equal(row.world?.camera, arrival.world.camera) ||
          row.world?.scene !== 's021' ||
          !equal(row.world.cast, arrival.world.cast) ||
          row.ink.length ||
          row.slots.length),
    )
  const wrongBlack = between(black, arrival).find(({ darkImage }) => !darkImage)
  let coveredLoad
  if (engine === 'reforge') {
    try {
      coveredLoad = inspectCoveredSuzhouLoad(trace, load, black, ready)
    } catch (error) {
      issue('unbound-native-suzhou-load-io', { reason: error.message })
    }
  }
  const arrivalTransition = {
    coveredLoad,
    lastDeck: last.id,
    firstOutgoing: faded[0]?.id,
    black: black.id,
    firstLit: arrival.id,
    fullLight: full?.id,
    outgoingOrder: outgoing.order,
    sceneReady: ready.order,
    prepared: prepared.order,
    moveToFade: outgoing.atMs - last.atMs,
    fadeToBlack: black.atMs - outgoing.atMs,
    blackToSceneReady: ready.atMs - black.atMs,
    sceneReadyToPrepare: prepared.atMs - ready.atMs,
    prepareToLight: arrival.atMs - prepared.atMs,
    prepareToFullLight: full?.atMs - prepared.atMs,
    prepareIO,
  }
  const inWindow = (duration, min, max) => duration >= min && duration <= max
  // Scripted world beats are 100ms. The original 600ms palette operations are sampled
  // on the presentation clock and may complete on the next world beat. Work accepted by
  // the target's actual prepare callback (for example music loading) is timed separately.
  const activePrepareMs =
    arrivalTransition.sceneReadyToPrepare -
    prepareIO.reduce((total, { duration }) => total + duration, 0)
  if (
    !inWindow(arrivalTransition.moveToFade, 45, 145) ||
    !inWindow(arrivalTransition.fadeToBlack, 515, 660) ||
    !inWindow(arrivalTransition.blackToSceneReady, 0, 200) ||
    !inWindow(activePrepareMs, 0, 140) ||
    !inWindow(arrivalTransition.prepareToLight, 0, 100) ||
    !inWindow(arrivalTransition.prepareToFullLight, 540, 735) ||
    !levels.some((amount) => amount > 0.6 && amount < 0.8) ||
    !levels.some((amount) => amount > 0.2 && amount < 0.4) ||
    levels.some((amount, index) => amount > (levels[index - 1] ?? 1) + 0.06) ||
    wrongBlack ||
    badSourceFrame ||
    badTarget
  )
    issue('incorrect-source-darkening-or-suzhou-reveal', {
      ...arrivalTransition,
      activePrepareMs,
      wrongBlack: wrongBlack?.id,
      badSourceFrame: badSourceFrame?.id,
      badTarget: badTarget?.id,
    })
  return arrivalTransition
}

export function inspectBoardingFade(rows, pages, boat, locale, issue) {
  const prior = pages.find(({ id }) => id === 'dlg.1313')
  const before = rows.find(({ id }) => id === prior?.frame)
  const deck = rows.find(({ id }) => id === boat.points[0]?.frame)
  if (!before?.backdropSample || !deck) {
    issue('missing-boarding-fade-anchors', { before: before?.id, deck: deck?.id })
    return null
  }
  const middle = rows.filter(
    ({ id, atMs }) => id > before.id && id < deck.id && atMs >= prior.consumedAtMs,
  )
  const outgoing = middle.filter(({ effects, darkImage }) => effects.held && !darkImage)
  const partialToBlack = rows.find(
    ({ id, darkImage }) => id > (outgoing[0]?.id ?? Infinity) && id < deck.id && darkImage,
  )
  const heldInk = normalizeInk(
    before.ink.filter(([kind]) => kind !== 'cursor'),
    locale,
  )
  const occluded = outgoing.find(
    (row) =>
      !equal(row.world?.camera, before.world.camera) ||
      !equal(
        normalizeInk(
          row.ink.filter(([kind]) => kind !== 'cursor'),
          locale,
        ),
        heldInk,
      ),
  )
  const changedPixels = []
  const unchangedPixels = []
  for (let index = 0; index < before.imageSample.length; index++) {
    if (before.imageSample[index] - before.backdropSample[index] > 18) changedPixels.push(index)
    else if (
      before.imageSample[index] === before.backdropSample[index] &&
      before.imageSample[index] > 18
    )
      unchangedPixels.push(index)
  }
  const brightness = (sample, indices) => indices.reduce((total, index) => total + sample[index], 0)
  const foreground = brightness(before.imageSample, changedPixels)
  const background = brightness(before.imageSample, unchangedPixels)
  const progress = outgoing.map((row) => ({
    frame: row.id,
    ink: brightness(row.imageSample, changedPixels) / foreground,
    world: brightness(row.imageSample, unchangedPixels) / background,
  }))
  const mismatch = progress.find(
    (sample) =>
      !Number.isFinite(sample.ink) ||
      !Number.isFinite(sample.world) ||
      Math.abs(sample.ink - sample.world) > 0.13,
  )
  const duration = (partialToBlack?.atMs ?? 0) - (outgoing[0]?.atMs ?? 0)
  const wrongReveal = middle.find(
    (row) =>
      visibleWorld(row) &&
      (row.ink.length || row.slots.length || !equal(row.world.camera, deck.world.camera)),
  )
  if (
    outgoing.length < 18 ||
    duration < 475 ||
    duration > 650 ||
    !partialToBlack ||
    occluded ||
    mismatch ||
    wrongReveal ||
    !progress.some(({ ink, world }) => ink < 0.6 && ink > 0.3 && world < 0.6 && world > 0.3)
  )
    issue('dialogue-and-pier-did-not-fade-together-before-boarding', {
      first: outgoing[0]?.id,
      black: partialToBlack?.id,
      duration,
      wrongHold: occluded?.id,
      wrongReveal: wrongReveal?.id,
      mismatch,
    })
  return { first: outgoing[0]?.id, black: partialToBlack?.id, deck: deck.id, duration }
}

export function inspectBoardedReveal(rows, native, boat, trace, calls, engine, issue) {
  const firstLit = boat.points[0]
  const firstMove = boat.points[1]
  const berth = rows.filter(
    (row) =>
      row.id < firstMove?.frame &&
      row.world?.scene === 's005' &&
      !row.effects.held &&
      row.world.cast.some(
        ({ id, asset, position }) =>
          id === 'party' && assetId(asset) === 232 && equal(position, boat.berth),
      ),
  )
  const black = berth.find((row) => row.imageSample.every((value) => value === 0))
  if (!black || !firstLit || !firstMove || berth.length < 18) {
    issue('missing-boarding-blackout-reveal-or-first-motion', {
      black: black?.id,
      firstLit: firstLit?.frame,
      firstMove: firstMove?.frame,
      frames: berth.length,
    })
    return null
  }
  const brightness = (row) => row.imageSample.reduce((sum, value) => sum + value, 0)
  const reference = brightness(berth.at(-1))
  const brightEnough = (row) => brightness(row) >= reference * 0.997
  const full = berth.find((row) => row.id > firstLit.frame && brightEnough(row))
  const hold = full && berth.filter(({ id }) => id >= full.id)
  const outgoing = berth.filter(({ id }) => id >= black.id && id < full?.id)
  const levels = outgoing.map((row) => brightness(row) / reference)
  const nativeFade = trace.causes.find(
    (event) =>
      event.phase === 'command' &&
      event.runId === calls.dealer?.runId &&
      (engine === 'game'
        ? event.ip === 3507
        : sourceLeaf(event)?.kind === 'fade' &&
          sourceLeaf(event).dir === 'in' &&
          sourceLeaf(event).ms === 700),
  )
  const fadeEnd =
    nativeFade &&
    trace.causes.find(
      (event) =>
        event.runId === nativeFade?.runId &&
        event.order > nativeFade.order &&
        (engine === 'game'
          ? event.phase === 'command' && event.ip === 3508
          : event.phase === 'leaf-completed' && event.occurrence?.id === nativeFade.occurrence.id),
    )
  const armed = trace.causes.find(
    (event) => event.phase === 'command' && event.order === boat.rideOrder,
  )
  const nativeHold =
    engine === 'reforge' &&
    trace.causes.find(
      (event) =>
        event.phase === 'wait-start' &&
        event.runId === nativeFade?.runId &&
        event.order > fadeEnd?.order &&
        event.order < armed?.order &&
        sourceLeaf(event)?.kind === 'wait',
    )
  const nativeHoldEnd =
    nativeHold &&
    trace.causes.find(
      (event) =>
        event.phase === 'wait-end' &&
        event.runId === nativeHold.runId &&
        event.order < armed?.order &&
        event.occurrence?.id === nativeHold.occurrence.id,
    )
  const firstDraw = native.get(firstMove.frame)
  const registered =
    engine === 'reforge' &&
    trace.causes.find(
      (event) =>
        event.phase === 'motion-slot-registered' &&
        event.runId === armed?.runId &&
        event.occurrence?.id === armed?.occurrence.id &&
        event.order > armed?.order,
    )
  const firstWorldStep =
    registered &&
    trace.causes.find(
      (event) =>
        event.phase === 'cadence' &&
        event.scene === 's005' &&
        event.order > registered.order &&
        event.after.tick === event.before.tick + 1,
    )
  const movement =
    firstWorldStep &&
    trace.events.find(
      (event) =>
        event.kind === 'actor' &&
        event.id === 'e126' &&
        event.scene === 's005' &&
        event.source === 'commit:meta.entity.pos' &&
        event.order > firstWorldStep.order &&
        event.order < firstDraw?.order &&
        event.tick === firstWorldStep.after.tick &&
        equal(actorPx(event.state.position, engine), firstMove.position),
    )
  const result = {
    black: black.id,
    firstLit: firstLit.frame,
    fullLight: full?.id,
    firstMove: firstMove.frame,
    fadeOrder: nativeFade?.order,
    fadeEndOrder: fadeEnd?.order,
    holdStartOrder: nativeHold?.order,
    holdEndOrder: nativeHoldEnd?.order,
    rideOrder: armed?.order,
    holdElapsedMs: nativeHoldEnd?.atMs - nativeHold?.atMs,
    firstWorldStepOrder: firstWorldStep?.order,
    movementOrder: movement?.order,
    composedAfterMoveMs: firstMove.atMs - movement?.atMs,
    blackToFirstLight: firstLit.atMs - black.atMs,
    blackToFullLight: full?.atMs - black.atMs,
    firstToFullLight: full?.atMs - firstLit.atMs,
    fullLightToMove: firstMove.atMs - full?.atMs,
    settledDeckSha256: createHash('sha256').update(berth.at(-1).imageSample).digest('hex'),
  }
  const inWindow = (duration, min, max) => duration >= min && duration <= max
  let firstLight = inWindow(result.blackToFirstLight, 5, 85)
  if (!firstLight && engine === 'reforge') {
    try {
      result.revealDelivery = measureSuzhouFrameDelivery(
        trace,
        native,
        { frame: black.id, atMs: black.atMs },
        firstLit,
      )
      firstLight = inWindow(result.revealDelivery.activeMs, 5, 85)
    } catch (error) {
      result.revealTimingError = error.message
    }
  }
  const holdProved =
    engine === 'game'
      ? inWindow(result.fullLightToMove, 268, 380)
      : nativeHold &&
        nativeHoldEnd &&
        registered &&
        firstWorldStep &&
        movement &&
        sourceLeaf(nativeHold).ms === 300 &&
        inWindow(result.holdElapsedMs, 285, 340) &&
        inWindow(Math.abs(nativeHold.atMs - full?.atMs), 0, 40) &&
        inWindow(registered.atMs - nativeHoldEnd.atMs, 0, 35) &&
        firstWorldStep.before.tick === registered.tick &&
        inWindow(firstWorldStep.atMs - registered.atMs, 0, 135) &&
        inWindow(result.composedAfterMoveMs, 0, 40)
  if (
    !full ||
    !nativeFade ||
    !fadeEnd ||
    !armed ||
    !(nativeFade.order < fadeEnd.order && fadeEnd.order < armed.order) ||
    !(firstDraw?.order > armed.order) ||
    !holdProved ||
    !firstLight ||
    !inWindow(result.blackToFullLight, 640, 760) ||
    !inWindow(result.firstToFullLight, 595, 725) ||
    !levels.some((level) => level > 0.65 && level < 0.82) ||
    !levels.some((level) => level > 0.2 && level < 0.42) ||
    levels.some(
      (level, index) =>
        level > (levels[index - 1] ?? 0) + 0.2 || level < (levels[index - 1] ?? 0) - 0.04,
    ) ||
    hold?.some((row) => !brightEnough(row))
  )
    issue('wrong-boarded-ship-fade-in-or-separate-full-light-hold', result)
  return result
}
