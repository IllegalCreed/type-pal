import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { sourceLeaf } from './script-source.mjs'
import { actorPx, orderedCast, visibleWorld, worldPx } from './world-paint.mjs'

// Once Game finishes the fade it stops repainting between ticks. The last
// frozen inn and the first village draw can be the only two black frames.
function villagePreparationDraw(curtain, draws, end) {
  const entering = curtain.findIndex((row) => row.world?.scene === 's004')
  if (entering < 1) return null
  const inn = curtain.slice(0, entering)
  const frozen = inn.at(-1)
  if (
    inn.some((row) => row.world?.scene !== 's003' || !row.effects.held || row.painted) ||
    frozen.effects.paletteFade !== null ||
    frozen.atMs < end.atMs
  )
    return null
  const village = curtain.slice(entering)
  if (village.some((row) => row.world?.scene !== 's004' || !draws.has(row.id))) return null
  return draws.get(village[0].id)
}

// Game evaluates the 600 ms wall-clock fade before presenting a 100 ms world
// tick. The cursor can end on the first black paint or one tick later. In
// both cases the entrance runs on the next tick and lights on the tick after.
function villageGameHandoff(causes, draws, command, call, prep, curtain, firstLight) {
  const black = curtain[0]
  if (!command || !call || !prep || !black || !firstLight) return null
  const route = causes.filter(
    (event) =>
      event.phase === 'command' &&
      event.channel === 'trigger' &&
      event.runId === command.runId &&
      event.order > command.order &&
      event.order < call.order,
  )
  if (route.length !== 2) return null
  const [fade, end] = route
  if (
    fade.ip !== 1651 ||
    !equal(fade.command, { op: 'raw', opcode: 0x50, operands: [0, 0, 0] }) ||
    end.ip !== 1652 ||
    end.command?.op !== 'end' ||
    fade.actor !== command.actor ||
    end.actor !== command.actor ||
    fade.tick !== command.tick ||
    call.tick !== end.tick + 1 ||
    prep.tick !== call.tick ||
    prep.sceneVisit !== call.sceneVisit ||
    !equal(prep.occurrence?.command, { op: 'raw', opcode: 9, operands: [0, 0, 0] })
  )
    return null
  const fadeTicks = end.tick - fade.tick
  const fadeMs = end.atMs - fade.atMs
  const blackLag = black.atMs - end.atMs
  const holdMs = firstLight.atMs - black.atMs
  const handoffMs = firstLight.atMs - end.atMs
  const light = draws.get(firstLight.id)
  const dark = villagePreparationDraw(curtain, draws, end)
  if (
    !dark ||
    !light ||
    dark !== [...draws.values()].find((draw) => draw.order > prep.order) ||
    dark.sceneVisit !== call.sceneVisit ||
    light.sceneVisit !== call.sceneVisit ||
    dark.tick !== call.tick ||
    light.tick !== call.tick + 1 ||
    dark.order >= light.order ||
    !(fadeMs >= 600 && fadeMs <= 735) ||
    !(black.atMs - fade.atMs >= 580 && black.atMs - fade.atMs <= 635) ||
    !(handoffMs >= 185 && handoffMs <= 236) ||
    !(fadeTicks === 6
      ? blackLag >= 0 && blackLag <= 36
      : fadeTicks === 7 && blackLag < 0 && holdMs >= 255 && holdMs <= 370)
  )
    return null
  const ticks = causes.filter(
    (event) => event.phase === 'clock' && event.order > fade.order && event.order < light.order,
  )
  if (
    ticks.length !== fadeTicks + 3 ||
    ticks.some(
      (event, i) =>
        event.tick !== fade.tick + i ||
        event.clock?.frameId !== event.tick ||
        !Number.isFinite(event.clock.now) ||
        (i && Math.abs(event.clock.now - ticks[i - 1].clock.now - 100) > 36),
    ) ||
    !equal(ticks.at(-3).clock, end.clock) ||
    !equal(ticks.at(-2).clock, prep.clock) ||
    !equal(prep.clock, dark.causalFrame) ||
    !equal(ticks.at(-1).clock, light.causalFrame)
  )
    return null
  return {
    fade: fade.order,
    end: end.order,
    fadeTicks,
    fadeMs,
    blackLag,
    handoffMs,
    lightTick: light.tick,
  }
}

export function inspectVillageTransfer(
  rows,
  first,
  black,
  draws,
  command,
  call,
  trace,
  engine,
  issue,
) {
  const game = engine === 'game'
  const target = rows.filter((row) => row.world?.scene === 's004' && row.id >= black?.id)
  const darkFrame = (row) => row.imageSample.every((value) => value === 0)
  const firstLight = target.find((row) => !darkFrame(row))
  const fullyLit = target.find(
    (row) =>
      row.id > firstLight?.id && visibleWorld(row) && row.effects.paletteFade === (game ? null : 0),
  )
  const curtain = rows.filter((row) => row.id >= black?.id && row.id < firstLight?.id)
  const reveal = target.filter((row) => row.id >= firstLight?.id && row.id <= fullyLit?.id)
  const referenceCast = first && orderedCast(first, engine, issue)
  const firstLitCast = firstLight && orderedCast(firstLight, engine, issue)
  const max = (row) => row && Math.max(...row.imageSample)
  const levels = reveal.map(max)
  const holdMs = firstLight?.atMs - black?.atMs
  const revealMs = fullyLit?.atMs - firstLight?.atMs
  const firstLevel = max(firstLight) / max(fullyLit)
  const completedRamp =
    !game &&
    trace.causes.find(
      (e) =>
        e.phase === 'presentation-end' &&
        e.runId === command?.runId &&
        e.occurrence?.id === command?.occurrence?.id &&
        e.presentation?.value === 1 &&
        e.presentation.error === null,
    )
  const startRamp =
    completedRamp &&
    trace.causes.find(
      (e) =>
        e.phase === 'presentation-start' &&
        e.effectId === completedRamp.effectId &&
        e.runId === command?.runId &&
        e.occurrence?.id === command?.occurrence?.id,
    )
  const prep = trace.causes.find(
    (e) =>
      e.runId === call?.runId &&
      e.order > call?.order &&
      e.phase === 'wait-start' &&
      (game
        ? e.ip === 3532 && e.type === 'frames' && e.frames === 1
        : sourceLeaf(e)?.kind === 'wait' &&
          sourceLeaf(e).ms === 200 &&
          equal(e.occurrence?.path?.slice(0, 3), ['initial', 'entry', 'prepare'])),
  )
  const prepared =
    !game &&
    prep &&
    trace.causes.find(
      (e) =>
        e.phase === 'wait-end' &&
        e.runId === prep.runId &&
        e.occurrence?.id === prep.occurrence?.id &&
        e.order > prep.order,
    )
  const previousBlack = curtain.at(-1)
  const frameClock = (row) => {
    const draw = draws.get(row?.id)
    const clock = trace.causes.findLast(
      (e) => e.phase === 'clock' && e.sceneVisit === draw?.sceneVisit && e.order < draw?.order,
    )?.clock
    return clock && equal(draw.causalFrame, clock) ? clock : null
  }
  const blackClock = !game && frameClock(previousBlack)
  const lightClock = !game && frameClock(firstLight)
  const firstClockStep = lightClock?.now - blackClock?.now
  const firstOpacity = firstLight?.effects.paletteFade
  const outClockMs = startRamp && completedRamp.clock?.now - startRamp.presentation?.start
  // Browser samples can straddle the black boundary. Use the completed native fade
  // and the draw that actually produced the first nonzero target pixels.
  const holdClockMs = game ? null : lightClock?.now - completedRamp?.clock?.now
  const handoff =
    game && villageGameHandoff(trace.causes, draws, command, call, prep, curtain, firstLight)
  const clocks = game
    ? prep?.order < draws.get(firstLight?.id)?.order && revealMs >= 550 && revealMs <= 635
    : startRamp?.presentation?.ms === 600 &&
      startRamp.presentation.from === 0 &&
      startRamp.presentation.to === 1 &&
      outClockMs >= 600 &&
      outClockMs <= 635 &&
      startRamp.order > command?.order &&
      completedRamp.order < prep?.order &&
      prepared?.order < draws.get(previousBlack?.id)?.order &&
      prepared?.order < draws.get(firstLight?.id)?.order &&
      prepared.clock?.now >= prep.clock?.now + 200 &&
      prepared.clock?.now <= prep.clock?.now + 235 &&
      lightClock?.frameId === blackClock?.frameId + 1 &&
      firstClockStep > 0 &&
      firstClockStep <= 36 &&
      blackClock.now - prepared.clock.now >= 0 &&
      blackClock.now - prepared.clock.now <= 90 &&
      previousBlack.effects.paletteFade === 1 &&
      Math.abs((1 - firstOpacity) * 600 - firstClockStep) < 1 &&
      Math.abs(firstLevel - (1 - firstOpacity)) < 0.012 &&
      revealMs >= 545 &&
      revealMs <= 635 &&
      reveal.every(
        (row) =>
          typeof row.effects.paletteFade === 'number' &&
          Math.abs(
            row.atMs -
              firstLight.atMs -
              (firstLight.effects.paletteFade - row.effects.paletteFade) * 600,
          ) <= 45,
      )
  const proof = {
    ...(game && { handoff }),
    out: startRamp?.order,
    outCompleted: completedRamp?.order,
    outClockMs,
    prep: prep?.order,
    prepared: prepared?.order,
    black: black?.id,
    firstLight: firstLight?.id,
    firstLightLuma: max(firstLight),
    firstClockStep,
    firstVisible: first?.id,
    full: fullyLit?.id,
    holdMs,
    holdClockMs,
    revealMs,
  }
  if (
    !clocks ||
    !black ||
    !firstLight ||
    !fullyLit ||
    (game ? !handoff : !(holdClockMs >= 255 && holdClockMs <= 370)) ||
    !(firstLevel > 0) ||
    (game && firstLevel > 0.05) ||
    (!game && curtain.length < 3) ||
    curtain.some((row) => !darkFrame(row) || row.ink.length || row.slots.length) ||
    reveal.length < 18 ||
    !equal(referenceCast, firstLitCast) ||
    reveal.some(
      (row, i) =>
        !draws.has(row.id) ||
        !equal(row.world.camera, first?.world.camera) ||
        (row.id < first?.id && !equal(orderedCast(row, engine, issue), referenceCast)) ||
        row.ink.length ||
        row.slots.length ||
        (i > 0 && levels[i] + 2 < levels[i - 1]),
    )
  )
    issue('wrong-village-reveal-pixels-or-native-clocks', proof, 'village')
  return proof
}

export function inspectFieldTransfers(rows, visits, calls, trace, draws, engine, issue) {
  return [
    ['hall', 's002', 's003'],
    ['village', 's003', 's004'],
    ['market', 's004', 's005'],
  ].flatMap(([id, from, to]) => {
    const owner = calls[id]
    const command =
      engine === 'game'
        ? owner
        : trace.causes.find(
            (event) =>
              event.phase === 'command' &&
              event.runId === owner?.runId &&
              sourceLeaf(event)?.kind === 'loadScene' &&
              sourceLeaf(event).scene === to,
          )
    const entering = visits.find((visit) => visit.scene === to)?.first
    const transition = rows.filter(
      ({ id: frame, atMs }) => atMs >= command?.atMs && frame < entering?.frame,
    )
    const fading = transition.find(
      ({ world, effects }) =>
        world?.scene === from &&
        (engine === 'game' ? effects.paletteFade === 'out' : effects.paletteFade > 0),
    )
    const black = transition.find((row) => row.imageSample.every((value) => value === 0))
    const wrongWorld = transition.find(
      (row) =>
        !row.darkImage &&
        (row.world?.scene !== from ||
          row.ink.length ||
          row.slots.length ||
          (row.id >= fading?.id && !equal(row.world.camera, fading.world.camera)) ||
          row.id > black?.id),
    )
    const first = rows.find(({ id: frame }) => frame === entering?.frame)
    const fadeOutMs = black?.atMs - fading?.atMs
    const fadeInterval = transition.filter(
      ({ id: frame }) => frame >= fading?.id && frame < black?.id,
    )
    const firstLightAfterBlack = first?.atMs - black?.atMs
    const village =
      id === 'village' &&
      inspectVillageTransfer(
        rows,
        first,
        black,
        draws,
        command,
        calls.farewell,
        trace,
        engine,
        issue,
      )
    if (
      !command ||
      !first ||
      !black ||
      !fading ||
      wrongWorld ||
      (!village && !(fadeOutMs >= 510 && fadeOutMs <= 660)) ||
      !(firstLightAfterBlack >= 0 && firstLightAfterBlack <= 440) ||
      fadeInterval.length < 18
    )
      issue(
        'wrong-place-or-cadence-in-field-transition',
        {
          id,
          from,
          to,
          start: fading?.id,
          black: black?.id,
          first: first?.id,
          fadeOutMs,
          firstLightAfterBlack,
          wrongWorld: wrongWorld?.id,
        },
        id,
      )
    if (!command || !first) return []
    return [
      {
        id,
        from,
        to,
        nativeOrder: command.order,
        first: first.id,
        black: black?.id,
        fadeOutMs,
        firstLightAfterBlack,
        ...(village ? { clocks: village } : {}),
      },
    ]
  })
}

export function inspectFarewell(rows, pages, calls, trace, engine, source, firstLight, issue) {
  const page = pages.find(({ id }) => id === 'dlg.1316')
  if (!calls.farewell || !page) {
    issue('missing-village-farewell-presentation', {})
    return []
  }
  const call = calls.farewell
  const route = source.slice(3531, 3539).filter(({ opcode }) => opcode === 0x6e)
  assert.equal(route.length, 4)
  const signed = (value) => (value > 32767 ? value - 65536 : value)
  let position = worldPx([95, 17])
  const expected = route.map(({ operands }) => {
    position = position.map((value, axis) => value + signed(operands[axis]))
    return position
  })
  const native = trace.events.filter(
    (event) =>
      event.kind === 'actor' &&
      event.scene === 's004' &&
      event.id === 'party' &&
      event.order > call.order &&
      event.atMs < page.atMs &&
      event.source === (engine === 'game' ? 'commit:applyRawOpcode' : 'commit:nudgeParty'),
  )
  const draws = rows.filter(
    (row) => row.world?.scene === 's004' && visibleWorld(row) && row.id <= page.frame,
  )
  const seen = draws.flatMap((row, index) => {
    const pose = (frame) => frame?.world.cast.find(({ id }) => id === 'party')
    const leader = pose(row)
    const follower = row.world.cast.find(({ id }) => id === 'party-member-1')
    return leader && !equal(leader.position, pose(draws[index - 1])?.position)
      ? [
          {
            frame: row.id,
            atMs: row.atMs,
            position: leader.position,
            poses: [leader, follower].map(
              (actor) => actor && [actor.position, actor.facing, actor.frame],
            ),
            ink: row.ink.length,
          },
        ]
      : []
  })
  const elapsed = native.slice(1).map(({ atMs }, index) => atMs - native[index].atMs)
  const visiblePause = seen[1]?.atMs - rows.find(({ id }) => id === firstLight)?.atMs
  const waitEnd = trace.causes.findLast(
    (event) =>
      event.phase === 'wait-end' &&
      event.runId === call.runId &&
      event.order > native[0]?.order &&
      event.order < native[1]?.order &&
      (engine === 'game' ? event.ip === 3532 : sourceLeaf(event)?.ms === 100),
  )
  const waitStart = trace.causes.find(
    (event) =>
      event.phase === 'wait-start' &&
      event.runId === call.runId &&
      event.waitId === waitEnd?.waitId &&
      event.order < waitEnd?.order,
  )
  const waitMs = waitEnd?.clock?.now - waitStart?.clock?.now
  if (
    !equal(
      seen.map(({ position }) => position),
      expected,
    ) ||
    !equal(
      native.map(({ state }) => actorPx(state.position, engine)),
      expected,
    ) ||
    seen.some(({ ink, poses }) => ink || poses.some((pose) => pose?.[1] !== 'down')) ||
    !(visiblePause >= 650 && visiblePause <= 750) ||
    !(engine === 'game' ? waitMs >= 730 && waitMs <= 900 : waitMs >= 95 && waitMs <= 140) ||
    elapsed.slice(1).some((beat) => beat < 70 || beat > 135)
  )
    issue('wrong-visible-village-farewell-entry-and-steps', {
      expected,
      seen,
      native: native.map(({ order }) => order),
      elapsed,
      visiblePause,
      waitMs,
    })
  return seen
}
