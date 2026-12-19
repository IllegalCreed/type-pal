import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from '../boat-game-save-domain.mjs'
import { SUZHOU_END, SUZHOU_ROUTE, SUZHOU_START } from '../suzhou-arrival-route.mjs'
import { engineScene, sourceLeaf } from './script-source.mjs'
import { assetId, orderedCast, visibleWorld, worldPx } from './world-paint.mjs'

function inspectArrivalGuard(rows, draws, trace, release, engine, capture, issue) {
  const game = engine === 'game'
  const last = rows.at(-1)
  const poses = rows.flatMap((row) => {
    const order = draws.get(row.id)?.order
    const paintedActor = (id) => {
      const actor = row.world?.cast.find((pose) => pose.id === id)
      return actor && [assetId(actor.asset), actor.position, actor.facing, actor.frame]
    }
    return row.world?.scene === SUZHOU_END.scene && order > release?.order
      ? [
          {
            frame: row.id,
            atMs: row.atMs,
            order,
            pose: paintedActor('e406'),
            mooredBoat: paintedActor('e405'),
            party: [paintedActor('party'), paintedActor('party-member-1')],
            camera: row.world.camera,
            cast: row.world.cast.map(({ id }) => id).sort(),
            cleared: visibleWorld(row) && !row.ink.length && !row.slots.length,
          },
        ]
      : []
  })
  const turns = poses.filter((point, i) => !i || !equal(point.pose, poses[i - 1].pose))
  const expected = [
    [40, [1152, 1408], 'left', 1],
    [40, [1152, 1408], 'down', 0],
    [40, [1152, 1408], 'right', 3],
  ]
  const owner =
    !game &&
    trace.causes.find(
      (e) =>
        e.phase === 'run-started' &&
        e.sceneVisit === release?.sceneVisit &&
        e.atMs >= release.atMs - 70 &&
        e.atMs < (turns[1]?.atMs ?? last.atMs + 5) &&
        e.author?.kind === 'entity-behavior' &&
        e.author.entity === 'e406' &&
        e.author.channel === 'auto' &&
        e.author.behavior === 'default' &&
        e.stage === 'routine',
    )
  const commands = ['down', 'right'].map((facing, i) =>
    trace.causes.find(
      (e) =>
        e.phase === 'command' &&
        e.sceneVisit === release?.sceneVisit &&
        e.atMs >= release.atMs - 15 &&
        e.atMs <= (turns[i + 1]?.atMs ?? last.atMs) &&
        (game
          ? e.channel === 'auto' &&
            e.actor === 406 &&
            e.ip === 7335 + i &&
            e.command?.opcode === 15 &&
            e.command.operands[0] === (i === 0 ? 0 : 3)
          : e.runId === owner?.runId &&
            sourceLeaf(e)?.kind === 'setEntityFacing' &&
            sourceLeaf(e)?.target?.entity === 'e406' &&
            sourceLeaf(e).facing === facing),
    ),
  )
  const actualWaits =
    !game &&
    commands.map((command, i) => {
      const waitEnd =
        command &&
        trace.causes.findLast(
          (e) =>
            e.phase === 'wait-end' &&
            e.runId === owner?.runId &&
            e.order > (commands[i - 1]?.order ?? owner?.order) &&
            e.order < command.order &&
            sourceLeaf(e)?.ms === 100,
        )
      const waitStart =
        waitEnd &&
        trace.causes.find(
          (e) =>
            e.phase === 'wait-start' &&
            e.runId === waitEnd.runId &&
            e.occurrence?.id === waitEnd.occurrence?.id &&
            e.order < waitEnd.order,
        )
      return (
        waitStart && {
          start: waitStart.order,
          end: waitEnd.order,
          elapsed: waitEnd.atMs - waitStart.atMs,
        }
      )
    })
  const intervals = turns.slice(1).map(({ atMs }, i) => atMs - turns[i].atMs)
  const complete = turns.length === expected.length
  const elapsed = last.atMs - release?.atMs
  const expectedParty = [
    [2, [1104, 1384], 'right', 9],
    [3, [1120, 1392], game ? 'left' : 'right', 9],
  ]
  const wrongParty = poses.find(
    ({ party, camera, cast }) =>
      !equal(party, expectedParty) ||
      !equal(camera, [944, 1272]) ||
      !equal(cast, ['e405', 'e406', 'party', 'party-member-1']),
  )
  if (wrongParty)
    issue(
      'wrong-suzhou-party-or-camera-at-control-handoff',
      {
        release: release?.order,
        frame: wrongParty.frame,
        actual: wrongParty,
        expectedParty,
      },
      's021/arrival',
    )
  if (
    !release ||
    !turns.length ||
    poses.some(({ cleared }) => !cleared) ||
    turns.some(({ pose }, i) => !equal(pose, expected[i])) ||
    turns[0].atMs - release.atMs > 45 ||
    (capture && !complete) ||
    (elapsed > 155 && turns.length < 2) ||
    intervals.some((time) => time < 70 || time > 142) ||
    (game && complete && commands[0]?.runId !== commands[1]?.runId) ||
    turns.slice(1).some((point, i) => {
      const command = commands[i]
      const wait = !game && actualWaits[i]
      return (
        !(command?.order < point.order) ||
        point.atMs - command?.atMs > 60 ||
        (!game && !(wait?.elapsed >= 70 && wait.elapsed <= 145))
      )
    })
  )
    issue('wrong-suzhou-guard-turns-after-native-control', {
      release: release?.order,
      last: last.id,
      turns,
      commands: commands.map((event) => event?.order),
      intervals,
      waits: actualWaits,
    })
  const startingMooring = [231, [1216, 1472], 'down', 0]
  const nudgedMooring = [231, [1216, 1471], 'down', 0]
  const mooringChanges = poses.filter(
    (point, i) => !i || !equal(point.mooredBoat, poses[i - 1].mooredBoat),
  )
  const nudge =
    mooringChanges[1] &&
    trace.causes.find(
      (event) =>
        event.phase === 'command' &&
        event.sceneVisit === release?.sceneVisit &&
        event.order > release?.order &&
        event.order < mooringChanges[1].order &&
        (game
          ? event.channel === 'auto' &&
            event.actor === 405 &&
            event.ip === 7316 &&
            event.command?.opcode === 125 &&
            equal(event.command.operands, [65535, 0, 65535])
          : sourceLeaf(event)?.kind === 'nudgeEntity' &&
            sourceLeaf(event)?.target?.entity === 'e405' &&
            sourceLeaf(event).dx === 0 &&
            sourceLeaf(event).dy === -1 &&
            trace.causes.some(
              (started) =>
                started.phase === 'run-started' &&
                started.runId === event.runId &&
                started.sceneVisit === event.sceneVisit &&
                started.order < event.order &&
                started.author?.kind === 'entity-behavior' &&
                started.author?.entity === 'e405' &&
                started.author?.channel === 'auto' &&
                started.author?.behavior === 'default',
            )),
    )
  if (
    !equal(mooringChanges[0]?.mooredBoat, startingMooring) ||
    Boolean(mooringChanges[1]) !== Boolean(turns[1]) ||
    (turns[1] &&
      (!nudge ||
        mooringChanges[1].frame !== turns[1].frame ||
        !equal(mooringChanges[1].mooredBoat, nudgedMooring))) ||
    mooringChanges.length > 2
  )
    issue(
      'wrong-suzhou-moored-boat-at-control-handoff',
      {
        release: release?.order,
        mooring: mooringChanges,
        nudge: nudge?.order,
      },
      's021/e405',
    )
  return {
    first: turns[0]?.frame,
    turns,
    commands: commands.map((event) => event?.order),
    intervals,
    waits: actualWaits,
    mooring: mooringChanges,
    party: poses[0]?.party,
  }
}

export function inspectControl(
  report,
  rows,
  freshRows,
  story,
  fresh,
  pages,
  nativeDraws,
  terminal,
  media,
  issue,
) {
  const { engine, markers, storyBounds } = report
  const checkpoints = [
    ['start', rows, SUZHOU_START, 1],
    ['linger', rows, { scene: 's002', position: [91, 0], facing: 'up' }, 2],
    ['end', rows, SUZHOU_END, 2],
  ]
  if (fresh)
    checkpoints.push(
      ['freshStart', freshRows, SUZHOU_END, 2],
      [
        'freshStep',
        freshRows,
        { ...SUZHOU_END, position: SUZHOU_ROUTE.fresh.completion.position },
        2,
      ],
    )
  const allowed = (row, point, size) => {
    const party = row?.world?.cast.filter(
      ({ id }) => id === 'party' || id.startsWith('party-member-'),
    )
    return (
      row &&
      visibleWorld(row) &&
      row.world.scene === point.scene &&
      row.ink.length === 0 &&
      row.slots.length === 0 &&
      party.length === size &&
      equal(party.find(({ id }) => id === 'party')?.position, worldPx(point.position)) &&
      party.find(({ id }) => id === 'party')?.facing === point.facing
    )
  }
  for (const [name, frames, point, size] of checkpoints) {
    const mark = markers[name]
    const row = frames[mark?.frameId]
    if (row?.atMs !== mark?.atMs || !allowed(row, point, size))
      issue(
        'wrong-control-boundary-composite',
        { name, mark, expected: point, actual: row?.world },
        name,
      )
  }
  if (!equal([storyBounds.startAtMs, storyBounds.endAtMs], [markers.start.atMs, markers.end.atMs]))
    issue('recording-bounds-detached-from-story-markers', { storyBounds, markers })
  const finalPage = pages.find(({ id }) => id === 'dlg.2550')
  const release = story.events.find(
    ({ kind, scene, state, atMs }) =>
      kind === 'control' &&
      scene === SUZHOU_END.scene &&
      state === true &&
      atMs >= finalPage?.consumedAtMs &&
      atMs <= markers.end.atMs,
  )
  const endFrame = rows[markers.end.frameId]
  const tailMark = markers.controlTail
  const tailFrame = tailMark && rows[tailMark.frameId]
  const observedThrough = media?.at(-1).native ?? tailMark?.frameId ?? markers.end.frameId
  const tail = rows.filter(({ id }) => id >= markers.end.frameId && id <= observedThrough)
  const heldUntil = media?.at(-1).atMs ?? tail.at(-1)?.atMs
  const submissions = new Set(
    tail.map(({ id }) => nativeDraws.get(id)?.renderId).filter(Number.isInteger),
  )
  const observeFullGuard = report.profile === 'capture' || tailMark !== undefined
  if (
    !release ||
    !tail.length ||
    tail.some((row) => !allowed(row, SUZHOU_END, 2)) ||
    !submissions.size ||
    (tailMark && (tailFrame?.atMs !== tailMark.atMs || !allowed(tailFrame, SUZHOU_END, 2))) ||
    (observeFullGuard && (!(heldUntil - endFrame.atMs >= 380) || submissions.size < 3))
  )
    issue('missing-cleared-suzhou-control-tail', {
      release,
      first: tail[0]?.id,
      last: tail.at(-1)?.id,
      uniqueSubmissions: submissions.size,
      heldUntil,
    })
  const nativeSave = story.saveCompletions.at(-1)
  const nativeCapture = story.saveCaptures.at(-1)
  if (engine === 'game') {
    if (fresh) {
      assert.equal(nativeSave.captureSeq, nativeCapture.seq)
      assert(markers.end.atMs < nativeCapture.atMs && nativeCapture.order < nativeSave.order)
      assertBoatGameSaveCapture(terminal, nativeCapture.payload)
    }
    assert.equal(
      terminal.gs.sceneOnEnterIp['22'],
      7010,
      'Suzhou greeting must finish and advance its cursor',
    )
  }
  const terminalPose =
    engine === 'game'
      ? [terminal.gs.wNumScene, terminal.gs.party.x, terminal.gs.party.y, terminal.gs.party.facing]
      : [
          terminal.position.sceneId,
          (terminal.position.pos ?? terminal.position).col,
          (terminal.position.pos ?? terminal.position).row,
          terminal.position.facing,
        ]
  const expectedPose =
    engine === 'game'
      ? [engineScene(SUZHOU_END.scene, engine), ...worldPx(SUZHOU_END.position), SUZHOU_END.facing]
      : [SUZHOU_END.scene, ...SUZHOU_END.position, SUZHOU_END.facing]
  if (!equal(terminalPose, expectedPose))
    issue('saved-suzhou-position-or-facing-mismatch', { expectedPose, terminalPose })
  const arrivalGuard = inspectArrivalGuard(
    rows.slice(0, observedThrough + 1),
    nativeDraws,
    story,
    release,
    engine,
    observeFullGuard,
    issue,
  )
  return {
    release: release?.order,
    frame: markers.end.frameId,
    holdFrames: tail.length,
    uniqueSubmissions: submissions.size,
    heldUntil,
    pose: terminalPose,
    ...(fresh && {
      restoredFormation: inspectRestoredFormation(
        freshRows,
        fresh,
        markers,
        engine,
        allowed,
        issue,
      ),
    }),
    arrivalGuard,
  }
}

function inspectRestoredFormation(freshRows, fresh, markers, engine, allowed, issue) {
  const actualRestore = [fresh.worldRenders[0]?.scene, fresh.worldRenders.at(-1)?.scene]
  if (actualRestore.some((scene) => scene !== SUZHOU_END.scene))
    issue('fresh-control-opened-an-unrelated-scene', { actualRestore })
  const replayed = fresh.causes.find((event) =>
    engine === 'game'
      ? event.phase === 'command' &&
        event.channel === 'trigger' &&
        event.scene === 's021' &&
        event.ip === 6998
      : event.phase === 'run-started' &&
        event.author?.scene === 's021' &&
        event.author?.kind === 'scene-hook' &&
        event.author.hook === 'from-yuhang-ferry' &&
        event.stage === 'initial',
  )
  const openedAgain = fresh.causes.find(
    (event) =>
      event.scene === 's021' &&
      event.phase === 'dialogue' &&
      event.source === 'open' &&
      sourceLeaf(event)?.cue?.rows?.some(({ text }) => text === 'dlg.2550'),
  )
  if (replayed || openedAgain)
    issue('saved-suzhou-arrival-ran-again-during-restore', {
      order: (replayed ?? openedAgain).order,
      atMs: (replayed ?? openedAgain).atMs,
    })
  const firstRestored = freshRows.find(visibleWorld)
  const restoredFormation = [
    ['first', firstRestored],
    ['start', freshRows[markers.freshStart.frameId]],
    ['step', freshRows[markers.freshStep.frameId]],
  ].map(([stage, row]) => ({
    stage,
    frame: row?.id,
    atMs: row?.atMs,
    scene: row?.world?.scene,
    camera: row?.world?.camera,
    party:
      row &&
      orderedCast(row, engine, issue).filter(({ id }) => id === 'party' || id === 'party-member-1'),
  }))
  if (!allowed(firstRestored, SUZHOU_END, 2))
    issue('wrong-first-suzhou-restore-composite', { first: restoredFormation[0] })
  return restoredFormation
}

export function inspectSavedHarbor(terminal, engine, goal, issue) {
  const expected = { boat: goal, boatAfterSail: true, dealerHidden: true }
  let persisted
  if (engine === 'game') {
    const boat = terminal.gs.allEventObjects.find(({ id }) => id === 126)
    const dealer = terminal.gs.allEventObjects.find(({ id }) => id === 125)
    persisted = {
      boat: [boat?.x, boat?.y],
      boatAfterSail: boat?.triggerMode === 0 && boat?.sState === 1,
      dealerHidden: dealer?.sState === 0,
    }
  } else {
    const script = terminal.world.script
    const boat = script.entityPos?.s005?.e126
    const harbor = script.behaviors?.entities?.s005?.e126
    const activation = harbor?.triggerActivation
    const arrival = script.behaviors?.scenes?.s021?.onEnter
    const arrivalSelection = { kind: 'use', value: 'from-yuhang-ferry' }
    const arrivalCursor = {
      hook: 'from-yuhang-ferry',
      at: { kind: 'stage', stage: 'legacy-002' },
    }
    if (
      !equal(arrival?.selection, arrivalSelection) ||
      !equal(
        [arrival?.cursor?.hook, arrival?.cursor?.at],
        [arrivalCursor.hook, arrivalCursor.at],
      ) ||
      harbor?.trigger?.cursor?.at?.kind !== 'completed'
    )
      issue('suzhou-arrival-or-vessel-cursor-not-persisted', {
        expected: { arrivalSelection, arrivalCursor, vessel: 'completed' },
        actual: { arrival, vessel: harbor?.trigger?.cursor },
      })
    persisted = {
      boat: boat && worldPx([boat.col, boat.row]),
      boatAfterSail: !activation || activation.kind === 'disabled',
      dealerHidden: script.entityState?.s005?.e125 === 0,
    }
  }
  if (!equal(persisted, expected))
    issue('suzhou-ferry-end-state-did-not-persist', { expected, persisted })
  return persisted
}
