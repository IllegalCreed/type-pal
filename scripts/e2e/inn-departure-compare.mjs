import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInnDepartureAuntRoomFade } from './inn-departure-fade.mjs'
import {
  bindNativeDraws,
  blackCaptions,
  departureFrames,
  inspectPresentation,
  verifyHallDeparture,
  worldPx,
} from './inn-departure-presentation.mjs'
import { INN_DEPARTURE_END, INN_DEPARTURE_ROUTE } from './inn-departure-route.mjs'
import { travelBundleCount } from './inn-departure-settlement.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'

const engineScene = (scene, engine) => (engine === 'game' ? Number(scene.slice(1)) + 1 : scene)
const spec = INN_DEPARTURE_ROUTE
const legs = [...spec.visitAunt, spec.night, ...spec.morning, spec.enterAuntRoom, spec.trust]
const dialogueWindows = [
  { scene: 's003', first: 2887, last: 2908, initialSlot: 'bottom' },
  { scene: 's001', first: 2920, last: 2937, initialSlot: 'top' },
  { scene: 's003', first: 2939, last: 3063, initialSlot: 'top' },
  { scene: 's002', first: 3081, last: 3191, initialSlot: 'bottom' },
]

function verifyRoute(report, story, fresh) {
  const { engine, route } = report
  assert.equal(route.status, 'passed')
  assertInputLedger(report.actions, { requireReceipts: true })
  assertInputLedger(route.inputs, { requireReceipts: true })
  assert.deepEqual(
    route.inputs,
    report.actions.filter(({ kind }) => kind !== 'press'),
    'route holds differ from dispatched inputs',
  )
  assert.deepEqual(
    report.storyBounds,
    { startAtMs: report.markers.start.atMs, endAtMs: report.markers.end.atMs },
    'story clock changed',
  )
  const expected = fresh ? [...legs, spec.fresh] : legs
  assert.equal(route.legs.length, expected.length)
  return expected.map((leg, index) => {
    const record = route.legs[index]
    const plan = fixedRoutePlan(engine, leg)
    const dialogue = plan.completion.mode === 'dialogue'
    assert.deepEqual(record.inputPlan, plan)
    const witness = committedRouteReceipt({
      ...record,
      id: leg.id,
      engine,
      trace: leg === spec.fresh ? fresh : story,
      ready: !dialogue,
      inputCount: plan.steps.length,
      end: {
        scene: engineScene(plan.completion.scene, engine),
        position: plan.completion.position,
        ...(engine === 'game' ? { dialog: dialogue } : { runtime: { dialogue } }),
      },
    })
    assert.deepEqual(witness, record.replay)
    assert.deepEqual(
      witness.steps.map(({ order: _order, ...step }) => step),
      plan.steps,
    )
    return {
      id: leg.id,
      movement: witness.steps.map(({ key, to }) => [key, continuousGrid(to, engine)]),
      completion: {
        ...witness.completion,
        position: continuousGrid(witness.completion.position, engine),
      },
    }
  })
}

function verifyConfirmations(report, trace, issue) {
  const { actions, pages, storyBounds } = report
  const ledger = actions.filter(
    ({ key, kind, phase }) => key === 'Enter' && kind === 'press' && phase !== 'restore',
  )
  const beforeDoor = pages.findIndex(({ phase }) => phase === 'aunt-entrusts-linger')
  const phases = pages.map(({ phase }) => phase)
  phases.splice(beforeDoor, 0, 'open-aunt-door')
  const pressed = trace.inputs.filter(
    ({ type, key, repeat, atMs }) =>
      type === 'keydown' &&
      key === 'Enter' &&
      !repeat &&
      atMs >= storyBounds.startAtMs &&
      atMs <= storyBounds.endAtMs,
  )
  const consumed = trace.causes.filter((event) =>
    report.engine === 'game'
      ? event.phase === 'dialog-input'
      : event.phase === 'dialogue' &&
        event.source === 'advance' &&
        event.before?.phase === 'waiting-input',
  )
  if (
    beforeDoor < 0 ||
    !equal(
      ledger.map(({ phase }) => phase),
      phases,
    ) ||
    pressed.length !== phases.length ||
    consumed.length !== pages.length
  ) {
    issue('unbound-dialogue-or-door-input-ledger', {
      phases,
      dispatched: ledger.length,
      native: pressed.length,
      advanced: consumed.length,
    })
    return
  }
  const openings = trace.events.filter(
    (row) =>
      row.kind === 'actor' &&
      row.scene === 's003' &&
      ['e70', 'e71'].includes(row.id) &&
      row.before?.state === 2 &&
      row.state.state < 2,
  )
  const door = pressed[beforeDoor]
  if (
    !equal(openings.map(({ id }) => id).sort(), ['e70', 'e71']) ||
    openings[0].sceneVisit !== openings[1].sceneVisit ||
    openings.some(({ atMs }) => atMs < door.atMs || atMs >= pages[beforeDoor].atMs)
  )
    issue('door-input-did-not-open-both-leaves', { nativeOrder: door.order, openings })
  const pageKeys = pressed.filter((_, index) => index !== beforeDoor)
  for (const [index, page] of pages.entries()) {
    const release = consumed[index]
    if (
      pageKeys[index].atMs < page.atMs ||
      release.atMs < pageKeys[index].atMs ||
      release.atMs >= (pages[index + 1]?.atMs ?? storyBounds.endAtMs) ||
      release.scene !== page.scene
    )
      issue(
        'dialogue-confirmation-outside-its-page',
        { index, page, native: pageKeys[index], release },
        index,
      )
  }
}

function inspectSettlement(end, before, engine, verdict) {
  const beforeCount = travelBundleCount(before, engine)
  const endCount = travelBundleCount(end, engine)
  assert.equal(endCount, beforeCount + 1, 'the terminal save does not contain the awarded bundle')
  if (engine === 'game') {
    assert.deepEqual(end.gs.party, { x: 1392, y: 728, facing: INN_DEPARTURE_END.facing })
    assert.deepEqual([end.gs.wNumScene, end.gs.nightPalette, end.gs.wNumMusic], [3, false, 8])
    const objects = end.gs.allEventObjects
    assert.deepEqual(
      [30, 37, 38, 40, 56, 68].map((id) => objects[id].sState),
      [0, 2, 2, 0, 0, 0],
    )
    for (const id of [56, 68])
      assert.deepEqual([objects[id].x, objects[id].y, objects[id].facing], [1376, 1408, 'left'])
    assert.deepEqual(
      [objects[38].x, objects[38].y, objects[38].facing, objects[38].scriptedFrame],
      [1392, 744, 'up', 0],
    )
    assert.equal(objects[37].scriptedFrame, 1)
    assert.equal(end.gs.allEventObjects[38].triggerResume.ip, 3192)
    assert.deepEqual(
      [176, 84, 76].map((id) => end.gs.allEventObjects[id].triggerLabel),
      ['L_3254', 'L_3266', 'L_3271'],
    )
  } else {
    const { col, row, height } = end.position.pos ?? end.position
    assert.deepEqual({ col, row, height }, { col: 89, row: 2, height: 0 })
    assert.equal(end.position.facing, INN_DEPARTURE_END.facing)
    assert.deepEqual([end.world.ambience, end.world.audio.currentMusic], ['day', 'music.pal.008'])
    const { entityState, entityPos } = end.world.script
    assert.deepEqual(
      [
        entityState.s001.e30,
        entityState.s002.e37,
        entityState.s002.e38,
        entityState.s002.e40,
        entityState.s003.e56,
        entityState.s003.e68,
      ],
      [0, 2, 2, 0, 0, 0],
    )
    for (const actor of ['e56', 'e68'])
      assert.deepEqual(entityPos.s003[actor], { col: 131, row: 45, height: 0 })
    assert.deepEqual(entityPos.s002.e38, { col: 90, row: 3, height: 0 })
    if (end.sceneRuntime || !verdict) {
      for (const actor of ['e56', 'e68'])
        assert.equal(end.sceneRuntime.s003.entities[actor].facing, 'left')
      const { e37, e38 } = end.sceneRuntime.s002.entities
      assert.deepEqual(
        [e37.facing ?? 'down', e37.fixedFrame, e38.facing, e38.fixedFrame],
        ['down', 1, 'up', 0],
      )
      assert.equal(e38.motion.move, undefined)
    } else
      verdict('missing-native-terminal-runtime-poses', {
        actors: { s003: ['e56', 'e68'], s002: ['e37', 'e38'] },
        fields: ['facing', 'fixedFrame', 'motion'],
      })
    const bindings = end.world.script.behaviors.entities
    assert.equal(bindings.s002.e38.trigger.cursor.at.stage, 'legacy-002')
    assert.deepEqual(
      [
        bindings.s008.e176.trigger.selection.value,
        bindings.s004.e84.trigger.selection.value,
        bindings.s004.e76.trigger.selection.value,
      ],
      ['legacy-004', 'legacy-003', 'legacy-003'],
    )
  }
  return endCount - beforeCount
}

async function bound(reader, directory, reference) {
  const file = await reader(directory, reference)
  assert.equal(file.binding.status, 'verified')
  return file
}

async function inspect(path, engine, groups, locale, ambiences) {
  const directory = dirname(path)
  const { value: report } = await readEvidenceArtifact(directory, { path: basename(path) })
  assert.deepEqual(
    [
      report.engine,
      report.fragment,
      report.status,
      report.kind,
      report.case,
      report.checks.terminalRestore,
    ],
    [engine, '023', 'passed', report.profile, 'story', 'passed'],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.equal(report.checks.terminalSave, 'passed')
  assert.equal(report.contextTraces.length, 2)
  assert.equal(report.persistence.freshContext, true)
  assert.deepEqual(report.checkpointWorld, { ...INN_DEPARTURE_END, controlReturned: true })
  assert.deepEqual(report.errors, [])
  const definition = report.dependencies.definition
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    ['scripts/e2e/inn-departure.mjs', 'scripts/e2e/inn-departure.config.mts', engine],
  )
  const [current, predecessor, presentation, freshPresentation, story, fresh, terminal] =
    await Promise.all([
      recordingDependencies(repoRoot, definition),
      readCheckpointInput(report.predecessor, engine, '022'),
      bound(readEvidenceArtifact, directory, report.presentation),
      bound(readEvidenceArtifact, directory, report.freshPresentation),
      ...report.contextTraces.map((ref) => bound(readLongEvidenceArtifact, directory, ref)),
      bound(readEvidenceArtifact, directory, report.checkpoint),
    ])
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  assert.equal(predecessor.artifacts[0].sha256, report.predecessor.reportSha256)
  verifyTempleRestore(engine, story.value, predecessor.payload)
  verifyTempleRestore(engine, fresh.value, terminal.value)
  if (engine === 'game') {
    const capture = story.value.saveCaptures.at(-1)
    const completion = story.value.saveCompletions.at(-1)
    assert.equal(completion.captureSeq, capture.seq)
    assert(capture.order < completion.order)
    assertBoatGameSaveCapture(terminal.value, capture.payload)
  }
  const restored = departureFrames(freshPresentation.value, engine)
  for (const [marker, point] of [
    ['freshStart', INN_DEPARTURE_END],
    ['freshStep', spec.fresh.completion],
  ]) {
    const drawn = restored[report.markers[marker]?.frameId]
    const party = drawn?.world?.cast.find(({ id }) => id === 'party')
    assert.equal(drawn?.world?.scene, point.scene)
    assert.deepEqual(party?.position, worldPx(point.position))
    assert(!drawn.ink.length && !drawn.slots.length && !drawn.darkImage)
  }
  const sourceChanges = Object.entries(current.hashes)
    .filter(([name, hash]) => report.hashes[name] !== hash)
    .map(([file, hash]) => ({ engine, file, recorded: report.hashes[file], current: hash }))
  return inspectDepartureJourney({
    path,
    report,
    engine,
    groups,
    locale,
    ambiences,
    presentation: presentation.value,
    story: story.value,
    predecessor: predecessor.payload,
    terminal: terminal.value,
    fresh: fresh.value,
    sourceChanges,
  })
}

function inspectDepartureJourney({
  path,
  report,
  engine,
  groups,
  locale,
  ambiences,
  presentation,
  story,
  predecessor,
  terminal,
  fresh,
  sourceChanges,
}) {
  const problems = new Map()
  const issue = (kind, details, id = '') => {
    const key = `${kind}/${id}`
    if (!problems.has(key)) problems.set(key, { issue: kind, ...details })
  }
  const frameRows = departureFrames(presentation, engine)
  const visual = inspectPresentation(report, frameRows, groups, locale, ambiences, issue)
  const hallDeparture = verifyHallDeparture(visual, frameRows, story, engine, issue)
  const auntRoomFade = assertInnDepartureAuntRoomFade(presentation, story, engine)
  const nativeDraws = bindNativeDraws(frameRows, story, engine, locale, issue)
  verifyConfirmations(report, story, issue)
  return {
    engine,
    report: path,
    revision: report.revision,
    profile: report.profile,
    predecessor: report.predecessor,
    route: verifyRoute(report, story, fresh),
    storyBounds: report.storyBounds,
    nativeDraws,
    hallDeparture,
    auntRoomFade,
    bundle: inspectSettlement(
      terminal,
      predecessor,
      engine,
      report.profile === 'continuous' ? issue : undefined,
    ),
    ...visual,
    findings: [...problems.values()],
    sourceChanges,
  }
}

// Game uses [0, 1, 0, 2] relative to the facing's standing frame. Its stored
// clock can start two beats apart, as observed in Game verify and capture.
function otherInnHallStartingFoot(poses) {
  const standingFrame = { down: 0, left: 3, right: 9 }
  return poses.map((pose, index) => {
    const before = poses[index - 1]
    if (pose?.asset !== 2 || !before || equal(before.position, pose.position)) return pose
    const base = standingFrame[pose.facing]
    const foot = pose.frame - base
    if (foot !== 1 && foot !== 2) return pose
    return { ...pose, frame: base + (3 - foot) }
  })
}

export function oppositeNightHallStride(id, left, right) {
  return (
    id === 'night-hall/party' && !equal(left, right) && equal(otherInnHallStartingFoot(left), right)
  )
}

async function readDepartureSources() {
  const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path)))
  const [events, locale, ambienceList] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/ambiences.json'),
  ])
  const ambiences = new Map(ambienceList.map(({ id, tint }) => [id, tint]))
  const groups = sourceDialogueGroups(events.segments[0].commands, dialogueWindows)
  assert.equal(groups.length, 43, 'review the original dialogue windows')
  return { groups, locale, ambiences }
}

function inspectObservedInnDeparture(
  { report, trace, predecessor, terminal, files, presentation },
  source,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    ['023', profile, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.endWorld, { ...INN_DEPARTURE_END, controlReturned: true })
  assert.equal(presentation.engine, report.engine)
  if (profile === 'continuous-diagnostic') {
    assert.equal(report.engine, 'reforge')
    const restored = verifyTempleRestore('reforge', trace, predecessor)
    assert.deepEqual(report.checks.predecessorRestore, restored)
    assert(trace.inputs.every(({ order }) => order > restored.order))
  }
  return inspectDepartureJourney({
    path: files[0].path,
    report,
    engine: report.engine,
    ...source,
    presentation,
    story: trace,
    predecessor,
    terminal,
    sourceChanges: [],
  })
}

export async function compareContinuousInnDeparture(sides) {
  const source = await readDepartureSources()
  const [game, reforge] = sides.map((side) =>
    inspectObservedInnDeparture(side, source, 'continuous'),
  )
  return compareDepartureJourneys(game, reforge)
}

export async function compareInnDeparture(gameReport, reforgeReport) {
  const { groups, locale, ambiences } = await readDepartureSources()
  const [game, reforge] = await Promise.all([
    inspect(gameReport, 'game', groups, locale, ambiences),
    inspect(reforgeReport, 'reforge', groups, locale, ambiences),
  ])
  return compareDepartureJourneys(game, reforge)
}

export async function compareDiagnosticInnDeparture(gamePath, side) {
  const source = await readDepartureSources()
  const { groups, locale, ambiences } = source
  const [game, reforge] = await Promise.all([
    inspect(gamePath, 'game', groups, locale, ambiences),
    inspectObservedInnDeparture(side, source, 'continuous-diagnostic'),
  ])
  return compareDepartureJourneys(game, reforge, 'continuous-diagnostic')
}

function compareDepartureJourneys(game, reforge, profile = game.profile) {
  const diagnostic = profile === 'continuous-diagnostic'
  assert.deepEqual(
    [game.profile, reforge.profile],
    diagnostic ? ['verify', profile] : [profile, profile],
  )
  assert.equal(game.revision, reforge.revision)
  assert.deepEqual(diagnostic ? game.route.slice(0, -1) : game.route, reforge.route)
  const findings = [game, reforge].flatMap((side) =>
    side.findings.map((finding) => ({ engine: side.engine, ...finding })),
  )
  const presentationEquivalences = []
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  function match(issue, id, game, reforge) {
    if (!equal(game, reforge)) findings.push({ issue, id, game, reforge })
  }
  for (const [index, left] of game.sequence.entries()) {
    const right = reforge.sequence[index]
    match(
      'first-visible-scene-and-camera',
      index,
      [left.visit, left.map, left.camera],
      right && [right.visit, right.map, right.camera],
    )
    match('first-visible-cast', index, left.cast, right?.cast)
    match('first-visible-occlusion', index, left.occlusion, right?.occlusion)
    const leftTracks = game.npcTracks[index]
    const rightTracks = reforge.npcTracks[index] ?? {}
    for (const id of new Set([...Object.keys(leftTracks), ...Object.keys(rightTracks)])) {
      match('visible-npc-track', `${index}/${id}`, leftTracks[id], rightTracks[id])
    }
  }
  const reforgePages = new Map(reforge.pages.map((page) => [page.id, page]))
  for (const left of game.pages) {
    const right = reforgePages.get(left.id)
    match('dialogue-draw-layout', left.id, left.ink, right?.ink)
    if (!blackCaptions.includes(left.id)) {
      match('dialogue-camera', left.id, left.camera, right?.camera)
      match('dialogue-visible-cast', left.id, left.cast, right?.cast)
      match('dialogue-occlusion', left.id, left.occlusion, right?.occlusion)
    }
  }
  for (const [phase, actors] of Object.entries(game.motion)) {
    for (const [actor, frames] of Object.entries(actors)) {
      const id = `${phase}/${actor}`
      const left = frames.map(({ pose }) => pose)
      const right = reforge.motion[phase]?.[actor]?.map(({ pose }) => pose)
      if (oppositeNightHallStride(id, left, right)) {
        presentationEquivalences.push({ id, reason: 'opposite-native-starting-foot' })
      } else {
        match('scripted-visible-actor-track', id, left, right)
      }
    }
  }
  match('terminal-cast', '023', game.end.cast, reforge.end.cast)
  match('terminal-occlusion', '023', game.end.occlusion, reforge.end.occlusion)
  return {
    fragment: '023',
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge],
    comparison: { findings, presentationEquivalences },
    sourceChanges,
  }
}
