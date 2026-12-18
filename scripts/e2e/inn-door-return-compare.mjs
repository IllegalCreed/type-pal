import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { verifyDialoguePresentation } from './dialogue-presentation-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import {
  dialogues,
  inspectInnDoorReturnClearance,
  inspectInnDoorReturnVillage,
  inspectNativeCalls,
  inspectPages,
  inspectWangProgression,
} from './inn-door-return-dialogue.mjs'
import {
  dockedBoat,
  dockedBoatSource,
  inspectDockedBoat,
  inspectFerryHandoff,
  inspectReturnBoatReveal,
  returnBoat,
} from './inn-door-return-ferry.mjs'
import { grass, inspectEncounters, worldDialogueCauses } from './inn-door-return-flight.mjs'
import {
  actor,
  arrivalPoints,
  asset,
  compact,
  crew,
  drawingRows,
  inspectDepartureFormation,
  inspectInnDoorReturnHandoffs,
  pose,
  verifyDraws,
  verifyStanding,
  witness,
} from './inn-door-return-frames.mjs'
import {
  INN_DOOR_RETURN_END,
  INN_DOOR_RETURN_FRESH,
  INN_DOOR_RETURN_LEGS,
  INN_DOOR_RETURN_START,
} from './inn-door-return-route.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { inspectOrdinaryPlayerStride, inspectStoryWalkCycle } from './ordinary-player-stride.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { verifyLakeMotion } from './return-to-inn-lake.mjs'
import { readWorldSpritePose } from './world-dialogue-review.mjs'

const fragment = '021'

const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name), 'utf8'))

const fields = ({ path, sha256, byteLength }) => ({ path, sha256, byteLength })

function findingsFor(engine) {
  const findings = new Map()
  return {
    findings,
    issue(issue, row, detail = {}) {
      const key = JSON.stringify([issue, row?.world?.scene, detail.id])
      if (!findings.has(key))
        findings.set(key, { engine, issue, frame: row?.id, atMs: row?.atMs, ...detail })
    },
  }
}

async function bound(reader, directory, reference) {
  const result = await reader(directory, reference)
  assert.equal(result.binding.status, 'verified')
  return result
}

function verifyRoute(report, story, fresh) {
  const { route, engine } = report
  assert.equal(route.status, 'passed')
  assertInputLedger(report.actions, { requireReceipts: true })
  const legs = fresh ? [...INN_DOOR_RETURN_LEGS, INN_DOOR_RETURN_FRESH] : INN_DOOR_RETURN_LEGS
  assert.deepEqual(
    route.legs.map(({ inputPlan }) => inputPlan.id),
    legs.map(({ id }) => id),
  )
  return route.legs.map(({ inputPlan, startOrder, endOrder, replay, scene }, index) => {
    const leg = legs[index],
      plan = fixedRoutePlan(engine, leg)
    const { scene: target, position, mode } = plan.completion
    assert.deepEqual(inputPlan, plan)
    assert.equal(scene, leg.scene)
    const committed = committedRouteReceipt({
      id: leg.id,
      engine,
      trace: leg === INN_DOOR_RETURN_FRESH ? fresh : story,
      scene,
      startOrder,
      endOrder,
      ready: mode === 'ready',
      end: {
        scene: engine === 'game' ? Number(target.slice(1)) + 1 : target,
        position,
        dialog: mode === 'dialogue',
        runtime: { dialogue: mode === 'dialogue' },
      },
      inputCount: replay.steps.length,
    })
    assert.deepEqual(committed, replay)
    assert.deepEqual(
      committed.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    assert.deepEqual(committed.completion, plan.completion)
    return committed
  })
}

function verifyOpeningLake(rows, trace, source, engine, issue) {
  const start = rows.find((row) => row.lit && row.world.scene === 's019')
  const end = rows.find((row) => row.lit && row.world.scene !== 's019')
  const early = (row) => row.atMs < end?.atMs
  const observed = {
    ...trace,
    causes: trace.causes.filter(early),
    events: trace.events.filter(early),
  }
  const motion = verifyLakeMotion({
    trace: observed,
    engine,
    commands: source.commands,
    ...source.lake,
  })
  for (const finding of motion.findings)
    issue(finding.issue, start, { ...finding, id: finding.id ?? finding.entry })
  return motion.proof
}

async function inspectRecording(reportPath, engine, source) {
  const directory = dirname(reportPath)
  const file = await readEvidenceArtifact(directory, { path: basename(reportPath) })
  const report = file.value
  const { checks, contextTraces, storyBounds, markers } = report
  assert.deepEqual(
    [report.fragment, report.engine, report.case, report.status, report.errors],
    [fragment, engine, 'story', 'passed', []],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.kind, report.profile)
  assert.deepEqual(
    [checks.terminalSave, checks.terminalRestore, report.persistence.freshContext],
    ['passed', 'passed', true],
  )
  assert.equal(contextTraces.length, 2)
  assert.deepEqual(report.checkpointWorld, { ...INN_DOOR_RETURN_END, controlReturned: true })
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  assert.deepEqual(
    [report.dependencies.definition.entry, report.dependencies.definition.packageName],
    ['scripts/e2e/inn-door-return.mjs', engine],
  )
  const { findings, issue } = findingsFor(engine)
  const current = await recordingDependencies(repoRoot, report.dependencies.definition)
  try {
    assertDependencyClosure(report.dependencies, current)
  } catch (error) {
    if (!error.actual || !error.expected) throw error
    const changes = Object.entries(error.expected).flatMap(([role, expected]) => {
      if (!Array.isArray(expected)) return []
      const actual = error.actual[role] ?? []
      const missing = expected.filter((entry) => !actual.includes(entry)),
        extra = actual.filter((entry) => !expected.includes(entry))
      return missing.length || extra.length ? [{ role, missing, extra }] : []
    })
    issue('return-dependency-graph-differs', null, { changes })
  }
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, hash]) => current.hashes[file] !== hash)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  const [predecessor, presentation, story, save, fresh, freshPresentation, escapeTrace] =
    await Promise.all([
      readCheckpointInput(report.predecessor, engine, '020'),
      bound(readEvidenceArtifact, directory, report.presentation),
      bound(readLongEvidenceArtifact, directory, contextTraces[0]),
      bound(readEvidenceArtifact, directory, report.checkpoint),
      bound(readLongEvidenceArtifact, directory, contextTraces[1]),
      bound(readEvidenceArtifact, directory, report.freshPresentation),
      bound(readEvidenceArtifact, directory, report.escapeTrace),
    ])
  const [prior, priorSave] = predecessor.artifacts
  assert.equal(prior.sha256, report.predecessor.reportSha256)
  assert.equal(prior.value.profile, 'verify')
  assert.equal(prior.value.checks.terminalRestore, 'passed')
  assert.deepEqual(prior.value.checkpointWorld, { ...INN_DOOR_RETURN_START, controlReturned: true })
  assert.deepEqual([presentation.value.engine, freshPresentation.value.engine], [engine, engine])
  assertActorRecording(story.value, engine)
  assertActorRecording(fresh.value, engine)
  assert.deepEqual(
    verifyTempleRestore(engine, story.value, predecessor.payload),
    checks.predecessorRestore,
  )
  verifyTempleRestore(engine, fresh.value, save.value)
  if (engine === 'game') {
    const capture = story.value.saveCaptures.at(-1),
      completed = story.value.saveCompletions.at(-1)
    assert(capture && completed && capture.order < completed.order)
    assert.equal(completed.captureSeq, capture.seq)
    assertBoatGameSaveCapture(save.value, capture.payload)
  }

  const priorPresentation = await bound(
    readEvidenceArtifact,
    dirname(prior.path),
    prior.value.freshPresentation,
  )
  return inspectDoorReturnJourney({
    reportPath,
    report,
    engine,
    source,
    presentation: presentation.value,
    predecessor: predecessor.payload,
    terminal: save.value,
    story: story.value,
    priorPresentation: priorPresentation.value,
    escape: escapeTrace.value,
    fresh: { trace: fresh.value, presentation: freshPresentation.value },
    findings,
    issue,
    sourceChanges,
    originals: [
      file,
      prior,
      priorSave,
      priorPresentation,
      presentation,
      story,
      save,
      fresh,
      freshPresentation,
      escapeTrace,
    ],
  })
}

async function inspectDoorReturnJourney({
  reportPath,
  report,
  engine,
  source,
  presentation,
  predecessor,
  terminal,
  story,
  priorPresentation,
  previousBounds,
  escape: escapeEvidence,
  fresh,
  findings,
  issue,
  sourceChanges,
  originals,
  precedingTraces,
}) {
  const { storyBounds, markers } = report
  assert.deepEqual(storyBounds, { startAtMs: markers.start.atMs, endAtMs: markers.end.atMs })
  const route = verifyRoute(report, story, fresh?.trace)
  const previous = drawingRows(priorPresentation, previousBounds ?? null, issue)
  const origin = previousBounds
    ? previous.findLast((row) => row.lit)
    : previous.find((row) => row.lit)
  const rows = drawingRows(presentation, storyBounds, issue)
  const first = rows.find((row) => row.lit)
  if (
    !origin ||
    !first ||
    !equal(first.world.camera, origin.world.camera) ||
    asset(first.effects.music) !== asset(origin.effects.music) ||
    !equal(crew(first).map(pose), crew(origin).map(pose))
  )
    issue('starting-formation-differs-from-native-020-readback', first, {
      expected: witness(origin),
      actual: witness(first),
    })
  const initial = verifyStanding(rows, markers.start, INN_DOOR_RETURN_START, 'start', issue)
  const departure = inspectDepartureFormation(rows, engine, issue, report.profile === 'continuous')
  await verifyDraws(rows, story, source.atlas, issue)
  const stride = inspectOrdinaryPlayerStride(report, story, presentation)
  for (const { issue: kind, ...detail } of inspectStoryWalkCycle(report, story, presentation)
    .findings)
    issue(
      kind,
      rows.find(({ id }) => id === detail.paint),
      { id: detail.phase, ...detail },
    )
  for (const { issue: kind, ...detail } of stride.findings) {
    const row = rows.find(({ id }) => id === detail.paints?.[0]?.frame)
    issue(kind, row, detail)
  }
  let restoredEvidence
  if (fresh) {
    const restored = drawingRows(fresh.presentation, null, issue)
    const readback = verifyStanding(
      restored,
      markers.freshStart,
      INN_DOOR_RETURN_END,
      'fresh-start',
      issue,
    )
    const travel = verifyStanding(
      restored,
      markers.freshStep,
      { ...INN_DOOR_RETURN_FRESH.completion, facing: 'down' },
      'fresh-step',
      issue,
    )
    await verifyDraws(restored, fresh.trace, source.atlas, issue)
    restoredEvidence = { readback, travel }
  }
  const handoffs = inspectInnDoorReturnHandoffs(rows, arrivalPoints(), issue)
  const calls = inspectNativeCalls(story, rows, report, source.commands, issue)
  const pages = inspectPages(rows, report, story, source, calls, issue)
  const wangProgression = inspectWangProgression(
    engine,
    predecessor,
    terminal,
    story,
    pages,
    calls.find(({ id }) => id === 'wang-warning'),
    issue,
  )
  const ferry = inspectFerryHandoff(
    rows,
    pages,
    handoffs,
    story,
    engine,
    source.commands,
    calls[0],
    issue,
  )
  const ambientBoat = await inspectDockedBoat(
    rows,
    story,
    ferry,
    pages.find(({ ids }) => ids[0] === dockedBoat.page),
    engine,
    source.commands,
    source.dockedBoat,
    source.atlas,
    issue,
  )
  const arrivalBoat = inspectReturnBoatReveal(
    rows,
    story,
    predecessor,
    handoffs.find(({ id }) => id === returnBoat.scene),
    source.returnBoat,
    engine,
    issue,
    precedingTraces,
  )
  const encounters = inspectEncounters(rows, report, escapeEvidence, story, source, issue)
  try {
    verifyDialoguePresentation(
      worldDialogueCauses(story.causes, rows, ferry, encounters),
      story.worldRenders,
      engine,
    )
  } catch (error) {
    issue('wrong-native-return-dialogue-slot-lifecycle', null, { detail: error.message })
  }
  const xiulan = inspectInnDoorReturnVillage(rows, pages, source, issue)
  const finalPage = pages.findLast(({ id }) => id === 'wang-warning')
  const warningRun = calls.find(({ id }) => id === 'wang-warning')?.runId
  const exit = story.causes.find(
    (event) =>
      event.runId === warningRun &&
      event.atMs >= finalPage?.confirmedAtMs &&
      (engine === 'game'
        ? event.phase === 'command' &&
          event.ip === 3423 &&
          equal(event.command, source.commands[3423]) &&
          !event.dialogue
        : event.phase === 'run-ended'),
  )
  const clearance = inspectInnDoorReturnClearance(
    rows,
    finalPage,
    markers.end,
    INN_DOOR_RETURN_END,
    exit?.atMs,
    issue,
  )
  if (!exit || exit.atMs > clearance?.terminal.atMs)
    issue(
      'warning-did-not-end-before-world-control',
      rows.find(({ id }) => id === markers.end.frameId),
      { id: 'wang-warning', runId: warningRun, exitOrder: exit?.order },
    )
  const firstClean = clearance?.firstClear
  const wangOnRelease = firstClean?.cast.find(({ id }) => id === 'e76')
  if (
    !equal(wangOnRelease && [wangOnRelease.position, wangOnRelease.facing, wangOnRelease.frame], [
      [1360, 952],
      'down',
      0,
    ])
  )
    issue(
      'wrong-wang-pose-at-first-clean-release',
      rows.find(({ id }) => id === firstClean?.frame),
      {
        id: 'e76',
        actual: wangOnRelease,
      },
    )
  const lake = verifyOpeningLake(rows, story, source, engine, issue)
  const music = compact(rows.filter((row) => row.lit).map((row) => asset(row.effects.music)))
  const witnesses = [
    ...handoffs.flatMap(({ id, firstVisible, black }) => [
      { id, frame: firstVisible.frame },
      ...(black ? [{ id: `${id}-black`, frame: black.frame }] : []),
    ]),
    ...pages.map(({ ids, frame }) => ({ id: ids[0], frame })),
    ...encounters
      .flatMap((battle) => [
        { id: 'grass-battle', frame: battle.firstBattleFrame },
        ...battle.pages.map(({ ids, frame }) => ({ id: ids[0], frame })),
        { id: 'grass-flight', frame: battle.firstFlightFrame },
        { id: 'grass-first-world', frame: battle.firstReturn?.frame },
      ])
      .filter(({ frame }) => Number.isInteger(frame)),
    ...(xiulan ? [{ id: 'xiulan-first-visible', frame: xiulan.frame }] : []),
    ...(clearance?.firstClear
      ? [{ id: 'wang-warning-first-clear', frame: clearance.firstClear.frame }]
      : []),
    { id: 'inn-door-control', frame: markers.end.frameId },
  ]
  return {
    engine,
    profile: report.profile,
    revision: report.revision,
    report: reportPath,
    predecessor: report.predecessor,
    rows,
    route,
    pages,
    handoffs,
    calls,
    wangProgression,
    ferry,
    ambientBoat,
    arrivalBoat,
    witnesses,
    initial,
    departure,
    terminal: clearance?.terminal,
    clearance,
    warningExit: exit && { runId: exit.runId, order: exit.order, atMs: exit.atMs },
    xiulan,
    lake,
    music,
    encounters,
    ...restoredEvidence,
    originals: originals.map(fields),
    sourceChanges,
    findings: [...findings.values()],
  }
}

function comparePresentations(game, reforge, issue) {
  const verifiedAmbientBoat = game.ambientBoat && reforge.ambientBoat
  const boatGeometry = (body) => (body?.id === dockedBoat.id ? { ...body, frame: null } : body)
  const milestone = (side) => [
    ...side.handoffs.map(({ id, firstVisible }) => ({ id, view: firstVisible })),
    ...side.pages.map(({ ids, view }) => ({ id: ids[0], view })),
    { id: 'inn-door-control', view: side.clearance?.firstClear },
  ]
  const right = new Map(milestone(reforge).map(({ id, view }) => [id, view]))
  const observedLake = (side, id) =>
    side.lake.some((fish) => fish.id === id && fish.pairs && fish.draws && fish.moves)
  const bodyTrack = (view, other, anchor) => {
    if (anchor === dockedBoat.page && verifiedAmbientBoat)
      return [view.cast.map(boatGeometry), other.cast.map(boatGeometry)]
    if (anchor === returnBoat.scene && game.arrivalBoat && reforge.arrivalBoat) {
      const geometry = ({ cast }) =>
        cast.map((body) => (body.id === returnBoat.id ? { ...body, frame: null } : body))
      return [geometry(view), geometry(other)]
    }
    const omitted = new Set()
    if (anchor === INN_DOOR_RETURN_START.scene) {
      // Each originally restored companion was verified against its own 020 fresh recording.
      omitted.add('party-member-1')
      for (const { id } of [...view.cast, ...other.cast])
        if (observedLake(game, id) && observedLake(reforge, id)) omitted.add(id)
    }
    return [
      view.cast.filter(({ id }) => !omitted.has(id)),
      other.cast.filter(({ id }) => !omitted.has(id)),
    ]
  }
  const frame = (id) => reforge.rows.find((row) => row.id === id)
  let previous
  for (const { id, view } of milestone(game)
    .filter(({ view }) => view)
    .sort((a, b) => a.view.frame - b.view.frame)) {
    const other = right.get(id)
    if (!other) {
      issue('unpaired-return-milestone', null, { id, game: view })
      continue
    }
    const [a, b] = bodyTrack(view, other, id)
    if (!equal([view.scene, view.map, view.camera, a], [other.scene, other.map, other.camera, b]))
      issue('different-return-milestone-world-or-cast', frame(other.frame), {
        id,
        game: view,
        reforge: other,
      })
    else if (id !== INN_DOOR_RETURN_START.scene && !equal(view.occlusion, other.occlusion))
      issue('different-return-milestone-foreground-occlusion', frame(other.frame), {
        id,
        game: view.occlusion,
        reforge: other.occlusion,
      })
    if (previous && other.frame < previous.frame)
      issue('return-milestone-order-differs', frame(other.frame), { id, previous })
    previous = other
  }
  for (const page of game.pages) {
    const other = reforge.pages.find(({ ids }) => equal(ids, page.ids))
    if (other && !equal(page.marks, other.marks))
      issue('different-actual-return-dialogue-placement', frame(other.frame), {
        id: page.ids[0],
        game: page.marks,
        reforge: other.marks,
      })
  }
  const [battle] = game.encounters,
    [otherBattle] = reforge.encounters
  if (battle && otherBattle) {
    const origins = (encounter) =>
      encounter.flight.initial.map(({ slot, x, y, firstWidth }) => [slot, x, y, firstWidth])
    const sound = (encounter) => [encounter.evidence.sound?.id, encounter.evidence.sound?.duration]
    for (const [id, left, right] of [
      ['fight-field-and-foes', origins(battle), origins(otherBattle)],
      ['fight-branch', battle.evidence.roll.value, otherBattle.evidence.roll.value],
      ['fight-sound', sound(battle), sound(otherBattle)],
      [
        'fight-page-order',
        battle.pages.map(({ ids }) => ids),
        otherBattle.pages.map(({ ids }) => ids),
      ],
    ]) {
      if (!equal(left, right))
        issue('different-native-grass-battle', frame(otherBattle.firstBattleFrame), {
          id,
          game: left,
          reforge: right,
        })
    }
    for (const page of battle.pages) {
      const other = otherBattle.pages.find(({ ids }) => equal(ids, page.ids))
      if (!other || !equal(page.placement, other.placement))
        issue('different-grass-battle-dialogue-paint', frame(other?.frame), {
          id: page.ids[0],
          game: page.marks,
          reforge: other?.marks,
        })
    }
  }
  for (const { id, scene } of dialogues) {
    const frames = (side) => {
      const start = side.calls.find((call) => call.id === id)?.approach?.frame
      const end =
        id === 'return-ferry' ? side.ferry?.source?.frame : side.clearance?.firstClear?.frame
      return side.rows.filter(
        (row) => row.lit && row.world.scene === scene && row.id >= start && row.id <= end,
      )
    }
    const left = frames(game),
      right = frames(reforge)
    const track = (rows, name) =>
      rows
        .map((row) => {
          const displayed = actor(row, name)
          const body = displayed ? pose(displayed) : null
          return {
            row,
            pose: id === 'return-ferry' && verifiedAmbientBoat ? boatGeometry(body) : body,
          }
        })
        .filter((entry, index, all) => !index || !equal(entry.pose, all[index - 1].pose))
    if (!left.length || !right.length) continue
    const ids = new Set([...left, ...right].flatMap((row) => row.cast.map((body) => body.id)))
    for (const name of ids) {
      const a = track(left, name),
        b = track(right, name)
      const index = Array.from({ length: Math.max(a.length, b.length) }, (_, index) => index).find(
        (index) => !equal(a[index]?.pose, b[index]?.pose),
      )
      if (index === undefined) continue
      issue('different-return-dialogue-actor-sequence', b[index]?.row ?? right.at(-1), {
        id: `${id}/${name}`,
        game: a[index]?.pose,
        reforge: b[index]?.pose,
        gameFrame: a[index]?.row.id,
        reforgeFrame: b[index]?.row.id,
      })
    }
  }
  if (!equal(game.music, reforge.music))
    issue('different-return-music-sequence', null, { game: game.music, reforge: reforge.music })
}

function reviewedDifferences(game, reforge) {
  const follower = (side) =>
    side.departure.slice(0, 4).map((view) => ({
      frame: view?.frame,
      pose: view?.cast.find(({ id }) => id === 'party-member-1'),
    }))
  const [left, right] = [follower(game), follower(reforge)]
  const gameRoll = game.encounters[0]?.evidence.roll,
    reforgeRoll = reforge.encounters[0]?.evidence.roll
  const [gameBoat, reforgeBoat] = [game.ambientBoat, reforge.ambientBoat]
  return [
    ...(!equal(
      left.map(({ pose }) => pose),
      right.map(({ pose }) => pose),
    )
      ? [
          {
            id: 's019/party-member-1',
            aspect:
              game.profile === 'continuous'
                ? 'continuous-020-follower-gait-through-third-step'
                : 'native-020-restore-formation-until-third-step',
            game: left,
            reforge: right,
          },
        ]
      : []),
    ...(game.arrivalBoat &&
    reforge.arrivalBoat &&
    game.arrivalBoat.frame !== reforge.arrivalBoat.frame
      ? [
          {
            id: 's005/e116',
            aspect: 'moored-boat-saved-phase-through-entry-reveal',
            game: game.arrivalBoat,
            reforge: reforge.arrivalBoat,
          },
        ]
      : []),
    ...(gameBoat &&
    reforgeBoat &&
    !equal(
      gameBoat.drawn.map(({ pose }) => pose),
      reforgeBoat.drawn.map(({ pose }) => pose),
    )
      ? [
          {
            id: 's014/e203',
            aspect: 'docked-boat-native-ambient-phase-until-ferry-fade',
            game: gameBoat,
            reforge: reforgeBoat,
          },
        ]
      : []),
    ...(gameRoll && reforgeRoll
      ? [
          {
            id: grass.id,
            aspect: 'native-flight-branch-rng-timing',
            game: gameRoll,
            reforge: reforgeRoll,
          },
        ]
      : []),
  ]
}

async function readInnDoorReturnSources() {
  const [
    events,
    locale,
    { eventObjects: objects },
    authored,
    battleSprites,
    enemyTeams,
    coast,
    wharf,
    sprites,
  ] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('data/extracted/data/event-objects.json'),
    read('projects/pal/content/scenes/s019.json'),
    read('projects/pal/content/battle-sprites.json'),
    read('projects/pal/content/enemy-teams.json'),
    read('projects/pal/content/scenes/s014.json'),
    read('projects/pal/content/scenes/s005.json'),
    read('projects/pal/content/sprites.json'),
  ])
  const commands = events.segments.find(({ name }) => name === 'all').commands
  assert.deepEqual([commands[4898].opcode, commands[4898].operands], [0x25, [77, 3390, 0]])
  assert.deepEqual([commands[4899].opcode, commands[4899].operands], [0x13, [77, 1360, 952]])
  assert.deepEqual([commands[3390].opcode, commands[3390].operands], [0x40, [65535, 2, 0]])
  assert.deepEqual([commands[3423].op, commands[3423].advance], ['end', true])
  assert.deepEqual(enemyTeams.find(({ id }) => id === grass.team)?.slots, [
    'enemy-499',
    'enemy-499',
  ])
  assert.deepEqual([commands[40963].opcode, commands[40963].operands], [121, [37, 40965, 0]])
  assert.deepEqual([commands[40970].opcode, commands[40970].operands], [105, [1, 0, 0]])
  assert.deepEqual([commands[40971].opcode, commands[40971].operands], [6, [30, 0, 0]])
  assert.deepEqual([commands[41179].opcode, commands[41179].operands], [7, [16, 41075, 41073]])
  assert.deepEqual(
    [commands[grass.resume].opcode, commands[grass.resume].operands],
    [82, [grass.cooldown, 0, 0]],
  )
  const idle = battleSprites.find(({ id }) => id === 'enemy-battle-100').profile.idle
  const xiulanFrame = await readWorldSpritePose(objects[84].spriteNum, 0)
  const xiulanRect = [
    1376 - Math.floor(xiulanFrame.width / 2),
    951 - xiulanFrame.height,
    xiulanFrame.width,
    xiulanFrame.height,
  ]
  const pages = dialogues.flatMap(({ id, ...window }) =>
    sourceDialogueGroups(commands, [window]).map((group) => ({ ...group, id })),
  )
  assert.deepEqual(
    dialogues.map(({ id }) => pages.filter((page) => page.id === id).length),
    [1, 7],
  )
  return {
    commands,
    locale,
    objects,
    pages,
    idle,
    xiulanRect,
    dockedBoat: dockedBoatSource(objects[203], coast, sprites, commands),
    returnBoat: dockedBoatSource(objects[returnBoat.originalId], wharf, sprites, commands),
    lake: { authored, objects },
    atlas: new Map(),
  }
}

export async function compareInnDoorReturn(gamePath, reforgePath) {
  const source = await readInnDoorReturnSources()
  const game = await inspectRecording(resolve(gamePath), 'game', source)
  const reforge = await inspectRecording(resolve(reforgePath), 'reforge', source)
  return compareDoorReturnJourneys(game, reforge)
}

function inspectObservedInnDoorReturn(
  {
    report,
    trace,
    predecessor,
    terminal,
    files,
    presentation,
    escapeTrace,
    previousReport,
    previousPresentation,
    precedingTraces = [],
  },
  source,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    [fragment, profile, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.endWorld, { ...INN_DOOR_RETURN_END, controlReturned: true })
  assert.deepEqual(previousReport.endWorld, { ...INN_DOOR_RETURN_START, controlReturned: true })
  assert.equal(previousReport.fragment, '020')
  assert.equal(presentation.engine, report.engine)
  const { findings, issue } = findingsFor(report.engine)
  assertActorRecording(trace, report.engine)
  const continuous = profile === 'continuous'
  if (!continuous) {
    assert.equal(report.engine, 'reforge')
    assert.deepEqual(
      report.checks.predecessorRestore,
      verifyTempleRestore('reforge', trace, predecessor),
    )
  }
  return inspectDoorReturnJourney({
    reportPath: files[0].path,
    report,
    engine: report.engine,
    source,
    presentation,
    predecessor,
    terminal,
    story: trace,
    priorPresentation: previousPresentation,
    previousBounds: continuous ? previousReport.storyBounds : undefined,
    escape: escapeTrace,
    findings,
    issue,
    sourceChanges: [],
    originals: files,
    precedingTraces: continuous ? precedingTraces : undefined,
  })
}

export async function compareContinuousInnDoorReturn(sides) {
  const source = await readInnDoorReturnSources()
  const [game, reforge] = await Promise.all(
    sides.map((side) => inspectObservedInnDoorReturn(side, source, 'continuous')),
  )
  return compareDoorReturnJourneys(game, reforge)
}

export async function compareDiagnosticInnDoorReturn(gamePath, side) {
  const source = await readInnDoorReturnSources()
  const [game, reforge] = await Promise.all([
    inspectRecording(resolve(gamePath), 'game', source),
    inspectObservedInnDoorReturn(side, source, 'continuous-diagnostic'),
  ])
  assert.equal(game.revision, reforge.revision)
  return compareDoorReturnJourneys(game, reforge, 'continuous-diagnostic')
}

function compareDoorReturnJourneys(game, reforge, profile = game.profile) {
  assert.deepEqual(
    [game.profile, reforge.profile],
    profile === 'continuous-diagnostic' ? ['verify', profile] : [profile, profile],
  )
  const comparison = findingsFor('both')
  comparePresentations(game, reforge, comparison.issue)
  const findings = [...game.findings, ...reforge.findings, ...comparison.findings.values()]
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  return {
    fragment,
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge].map(({ rows: _rows, ...side }) => side),
    findings,
    sourceChanges,
    comparison: { findings, reviewedDifferences: reviewedDifferences(game, reforge) },
  }
}
