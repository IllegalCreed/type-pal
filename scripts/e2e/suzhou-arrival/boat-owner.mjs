import { isDeepStrictEqual as equal } from 'node:util'
import { SUZHOU_ROUTE } from '../suzhou-arrival-route.mjs'
import { sourceLeaf } from './script-source.mjs'
import { assetId, bindNativeDraws, compositeRows, visibleWorld } from './world-paint.mjs'

function dealerLandingEvents(trace, report) {
  const approach = report.route.legs.find(({ phase }) => phase === SUZHOU_ROUTE.dealer.id)
  const lastStep = approach?.replay.steps.at(-1)
  const commit = trace.events.find(
    (event) =>
      event.order === lastStep?.order &&
      event.kind === 'actor' &&
      event.id === 'party' &&
      event.scene === 's005' &&
      event.source === lastStep.source &&
      equal(event.before?.position, lastStep.from) &&
      equal(event.state.position, lastStep.to),
  )
  const turn = trace.events.find(
    (event) =>
      event.kind === 'actor' &&
      event.id === 'e125' &&
      event.scene === 's005' &&
      event.sceneVisit === commit?.sceneVisit &&
      event.order > commit?.order &&
      event.before?.facing === 'right' &&
      event.state.facing === 'down',
  )
  const held = trace.inputs.findLast(({ order, key }) => order < commit?.order && key === 'ArrowUp')
  const keydown = held?.type === 'keydown' && !held.repeat ? held : null
  return { commit, turn, keydown }
}

export function inspectDealerLanding(rows, draws, { commit, turn, keydown }, issue) {
  const landed = rows.filter(({ atMs }) => atMs >= commit?.atMs && atMs < turn?.atMs)
  const bad = landed.find((row) => {
    const draw = draws.get(row.id)
    const pose = (id) => {
      const actor = row.world?.cast.find((item) => item.id === id)
      return [actor?.position, actor?.facing, actor?.frame, assetId(actor?.asset)]
    }
    return (
      !visibleWorld(row) ||
      draw?.sceneVisit !== commit.sceneVisit ||
      !(draw?.order > commit.order && draw.order < turn.order) ||
      draw?.tick !== commit.tick ||
      row.world.scene !== 's005' ||
      !equal(row.world.camera, [960, 1120]) ||
      !equal(pose('party'), [[1120, 1232], 'up', 6, 2]) ||
      !equal(pose('party-member-1'), [[1072, 1256], 'up', 6, 3]) ||
      !equal(pose('e125'), [[1168, 1208], 'right', 3, 40]) ||
      row.slots.length !== 0 ||
      row.ink.length !== 0
    )
  })
  const receipt = {
    inputOrder: keydown?.order,
    stepOrder: commit?.order,
    sceneVisit: commit?.sceneVisit,
    stepTick: commit?.tick,
    turnTick: turn?.tick,
    turnOrder: turn?.order,
    frames: landed.map(({ id, atMs }) => ({ frame: id, atMs, drawOrder: draws.get(id)?.order })),
  }
  if (
    !keydown ||
    !landed.length ||
    bad ||
    !Number.isSafeInteger(commit?.tick) ||
    turn?.tick !== commit.tick + 1
  )
    issue('missing-or-wrong-dealer-landing-before-turn', { ...receipt, wrongFrame: bad?.id })
  return receipt
}

// Continuous stories own their page and do not re-open a formal predecessor between fragments.
export function inspectSuzhouLiveDealerLanding(report, presentation, trace) {
  const events = dealerLandingEvents(trace, report)
  const rows = compositeRows(presentation, report.engine).filter(
    ({ atMs }) => atMs >= events.commit?.atMs && atMs < events.turn?.atMs,
  )
  const findings = []
  const issue = (code, details) => findings.push({ issue: code, ...details })
  const draws = rows.length ? bindNativeDraws(rows, trace, report.engine, {}, issue) : new Map()
  const landing = inspectDealerLanding(rows, draws, events, issue)
  return { landing, findings }
}

export function inspectDealerGreeting(rows, draws, trace, report, calls, issue) {
  const dealer = calls.dealer
  const events = dealerLandingEvents(trace, report)
  const landing = inspectDealerLanding(rows, draws, events, issue)
  const { commit, turn } = events
  const game = report.engine === 'game'
  if (!dealer || !commit) {
    issue('missing-native-dealer-turn-or-arrival-caller', {})
    return null
  }
  const wanted = ['dlg.1304', 'dlg.1305']
  const opening = game
    ? dealer
    : trace.causes.find(
        (event) =>
          event.runId === dealer.runId &&
          event.phase === 'command' &&
          sourceLeaf(event)?.kind === 'dialog' &&
          equal(
            sourceLeaf(event).cue.rows.map(({ text }) => text),
            wanted,
          ),
      )
  const beforeBody = rows.filter(
    (row) =>
      row.world?.scene === 's005' &&
      visibleWorld(row) &&
      row.atMs >= turn?.atMs &&
      row.atMs <= (opening?.atMs ?? -Infinity) + 270,
  )
  const hasGreetingSlot = ({ slot, ids }) => slot === 'top' && (game || equal(ids, wanted))
  const firstSlot = beforeBody.find(({ slots }) => slots.some(hasGreetingSlot))
  const firstWord = beforeBody.find(({ slots }) =>
    slots.some((slot) => hasGreetingSlot(slot) && slot.lines.some(Boolean)),
  )
  const pose = (row, id) => row.world.cast.find((actor) => actor.id === id)
  const standing = (row) => {
    const npc = pose(row, 'e125')
    const party = pose(row, 'party')
    return (
      equal(
        [npc?.position, npc?.facing, npc?.frame, assetId(npc?.asset)],
        [[1168, 1208], 'down', 0, 40],
      ) &&
      equal([party?.position, party?.facing, party?.frame], [[1120, 1232], 'up', 6]) &&
      equal(row.world.camera, [960, 1120])
    )
  }
  const clearedFrames = beforeBody.filter(({ id }) => id < (firstSlot?.id ?? Infinity))
  const firstTurn = clearedFrames[0]
  const wrongFrame = clearedFrames.find(
    (row) => !standing(row) || row.ink.length || row.slots.length,
  )
  const waitStart =
    !game &&
    trace.causes.find(
      (event) =>
        event.runId === dealer.runId &&
        event.phase === 'wait-start' &&
        event.order > turn?.order &&
        event.order < opening?.order &&
        sourceLeaf(event)?.kind === 'wait' &&
        sourceLeaf(event).ms === 100,
    )
  const waitEnd =
    waitStart &&
    trace.causes.find(
      (event) =>
        event.runId === dealer.runId &&
        event.phase === 'wait-end' &&
        event.occurrence?.id === waitStart.occurrence.id &&
        event.order < opening?.order,
    )
  const frameDelay = firstSlot?.atMs - firstTurn?.atMs
  const cueDelay = opening?.atMs - turn?.atMs
  const firstGlyphDelay = firstWord?.atMs - firstSlot?.atMs
  const transition = {
    landing,
    turnedAtOrder: turn?.order,
    blankFrame: firstTurn?.id,
    blankDrawOrder: draws.get(firstTurn?.id)?.order,
    firstSlot: firstSlot?.id,
    firstWord: firstWord?.id,
    opener: opening?.order,
    wait: waitStart
      ? { start: waitStart.order, end: waitEnd?.order, duration: waitEnd?.atMs - waitStart.atMs }
      : null,
    frameDelay,
    cueDelay,
    firstGlyphDelay,
  }
  if (
    !firstTurn ||
    !firstSlot ||
    !firstWord ||
    wrongFrame ||
    !standing(firstSlot) ||
    !standing(firstWord) ||
    !(draws.get(firstTurn.id)?.order > turn?.order) ||
    !(cueDelay >= 72 && cueDelay <= 145 && frameDelay >= 65 && frameDelay <= 150) ||
    (game
      ? !(firstGlyphDelay >= 65 && firstGlyphDelay <= 145)
      : !waitEnd ||
        !(transition.wait.duration >= 70 && transition.wait.duration <= 145) ||
        !(firstGlyphDelay >= 0 && firstGlyphDelay <= 75))
  )
    issue('dealer-did-not-turn-on-a-clean-frame-before-his-first-line', {
      ...transition,
      wrongFrame: wrongFrame?.id,
    })
  return transition
}

export function inspectDealerClears(rows, trace, pages, calls, engine, issue) {
  return [
    ['dlg.1304', 'dlg.1307', 3487],
    ['dlg.1307', 'dlg.1310', 3492],
  ].map(([before, after, ip]) => {
    const previous = pages.find(({ id }) => id === before)
    const next = pages.find(({ id }) => id === after)
    const native = trace.causes.filter(
      (event) =>
        event.runId === calls.dealer?.runId &&
        event.atMs >= previous?.consumedAtMs &&
        event.atMs < next?.atMs,
    )
    const game = engine === 'game'
    const clear = native.find(
      (event) =>
        event.phase === 'command' &&
        (game ? event.ip === ip : sourceLeaf(event)?.kind === 'clearDialog'),
    )
    const opening = native.find(
      (event) =>
        event.phase === 'command' &&
        event.order > clear?.order &&
        (game
          ? event.ip === ip + 1
          : sourceLeaf(event)?.kind === 'dialog' &&
            equal(
              sourceLeaf(event).cue.rows.map(({ text }) => text),
              next?.ids,
            )),
    )
    const afterClear = rows.filter(
      (row) =>
        row.atMs >= clear?.atMs &&
        row.atMs < next?.atMs &&
        row.world?.scene === 's005' &&
        visibleWorld(row),
    )
    const firstNew = afterClear.find(({ slots }) =>
      slots.some((slot) => slot.slot === next?.slot && (game || equal(slot.ids, next.ids))),
    )
    const cleared = afterClear.filter(({ id }) => id < firstNew?.id)
    const badFrame = cleared.find(
      (row) => row.ink.length || row.slots.length || !equal(row.world.camera, [960, 1120]),
    )
    const wait =
      !game &&
      native.find(
        (event) =>
          event.phase === 'wait-start' &&
          event.order > clear?.order &&
          event.order < opening?.order &&
          sourceLeaf(event)?.kind === 'wait' &&
          sourceLeaf(event).ms === 100,
      )
    const completed =
      wait &&
      native.find(
        (event) =>
          event.phase === 'wait-end' &&
          event.order < opening?.order &&
          event.occurrence?.id === wait.occurrence.id,
      )
    const receipt = {
      before,
      after,
      clearOrder: clear?.order,
      firstBlank: cleared[0]?.id,
      firstNew: firstNew?.id,
      cueOrder: opening?.order,
      waitOrder: wait?.order,
      completionOrder: completed?.order,
      blankMs: firstNew?.atMs - cleared[0]?.atMs,
      commandMs: opening?.atMs - clear?.atMs,
    }
    if (
      !cleared.length ||
      badFrame ||
      !clear ||
      !opening ||
      !(receipt.blankMs >= 65 && receipt.blankMs <= 145) ||
      !(receipt.commandMs >= 70 && receipt.commandMs <= 145) ||
      (!game && !completed)
    )
      issue(
        'dealer-dialogue-groups-lost-the-native-clear-beat',
        { ...receipt, badFrame: badFrame?.id },
        before,
      )
    return receipt
  })
}
