import assert from 'node:assert/strict'
import { basename, dirname } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { browserJourneySources, repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { assertDiagnosticPair, continuousGrid } from './continuous-route.mjs'
import { assertDialogueCapture } from './dialogue-capture.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { assertFixedSchedule, verifyHeldLeg } from './fixed-route-receipts.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { inspectOrdinaryPlayerStride } from './ordinary-player-stride.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { inspectBoardedReveal, inspectBoardingFade } from './suzhou-arrival/boarding-fades.mjs'
import { inspectDealerClears, inspectDealerGreeting } from './suzhou-arrival/boat-owner.mjs'
import { inspectClearWindows, inspectPages } from './suzhou-arrival/dialogue.mjs'
import {
  compareFieldGait,
  compareFieldIdleWindows,
  inspectFieldGait,
  inspectFieldIdleWindows,
  inspectLeaderPreTurns,
} from './suzhou-arrival/field-gait.mjs'
import { inspectAmbientBoat } from './suzhou-arrival/harbor-cycle.mjs'
import { inspectControl, inspectSavedHarbor } from './suzhou-arrival/pier-control.mjs'
import { arrivalRecordingInputs } from './suzhou-arrival/recording-inputs.mjs'
import {
  inspectNativeCauses,
  inspectVisits,
  readStartingHandoff,
} from './suzhou-arrival/scene-visits.mjs'
import { engineScene, originalContract } from './suzhou-arrival/script-source.mjs'
import { inspectItems } from './suzhou-arrival/travel-kit.mjs'
import { inspectFarewell, inspectFieldTransfers } from './suzhou-arrival/village-crossing.mjs'
import { inspectBoatNative } from './suzhou-arrival/voyage.mjs'
import {
  bindNativeDraws,
  compositeRows,
  inspectInk,
  inspectSpriteBytes,
} from './suzhou-arrival/world-paint.mjs'
import {
  BAG,
  SCROLL,
  SUZHOU_END,
  SUZHOU_ROUTE,
  SUZHOU_SCENES,
  SUZHOU_START,
  TRAVEL_GOODS,
} from './suzhou-arrival-route.mjs'

function verifyRoutes(report, story, fresh, keys) {
  const { engine, route } = report
  const legs = Object.values(SUZHOU_ROUTE).filter((leg) => fresh || leg !== SUZHOU_ROUTE.fresh)
  assertFixedSchedule(report, legs, SUZHOU_ROUTE.fresh)
  return legs.map((leg, index) => {
    const recorded = route.legs[index]
    const onFreshContext = leg === SUZHOU_ROUTE.fresh
    // The new page starts its own input order. Exclude title and load interactions.
    const edges = onFreshContext
      ? fresh.inputs.filter((event) => event.order > recorded.startOrder)
      : keys.filter((event) => event.routeId === leg.id)
    const plan = verifyHeldLeg(engine, recorded, leg, edges, SUZHOU_ROUTE.fresh)
    const dialogue = plan.completion.mode === 'dialogue'
    const witness = committedRouteReceipt({
      ...recorded,
      id: leg.id,
      engine,
      trace: onFreshContext ? fresh : story,
      ready: !dialogue,
      inputCount: edges.length,
      end: {
        scene: engineScene(plan.completion.scene, engine),
        position: plan.completion.position,
        ...(engine === 'game' ? { dialog: dialogue } : { runtime: { dialogue } }),
      },
    })
    assert.deepEqual(witness, recorded.replay)
    return {
      id: leg.id,
      steps: witness.steps.map(({ key, to }) => [key, continuousGrid(to, engine)]),
      completion: {
        ...witness.completion,
        position: continuousGrid(witness.completion.position, engine),
      },
    }
  })
}

function bindStoryKeys(report, trace, issue) {
  const {
    actions,
    storyBounds: { startAtMs, endAtMs },
  } = report
  const ledger = actions
    .filter(
      ({ context, phase }) =>
        context !== 'terminal-restore' && !['restore', 'terminal-save'].includes(phase),
    )
    .flatMap((action) =>
      (action.kind === 'press'
        ? action.execution.dispatches.filter(({ retry }) => !retry)
        : [action]
      ).map(({ kind, key }) => ({
        kind,
        key,
        phase: action.phase,
        scene: action.scene,
        scope: action.scope,
        routeId: action.routeId,
        reason: action.reason,
      })),
    )
  const native = trace.inputs.filter(
    ({ atMs, repeat }) => !repeat && atMs >= startAtMs && atMs <= endAtMs,
  )
  if (
    !equal(
      native.map(({ type, key }) => [type, key]),
      ledger.map(({ kind, key }) => [`key${kind}`, key]),
    )
  ) {
    issue('unbound-story-key-ledger', {
      native: native.map(({ type, key }) => [type, key]),
      ledger,
    })
    return []
  }
  return native.map((event, index) => ({
    ...event,
    phase: ledger[index].phase,
    routeId: ledger[index].routeId,
    scene: ledger[index].scene,
    scope: ledger[index].scope,
    reason: ledger[index].reason,
  }))
}

function captureFrames(report, presentation, issue) {
  if (report.profile !== 'capture') return null
  const { media } = presentation
  const endpoint = media.at(-1)
  try {
    assert.equal(report.media?.status, 'passed', 'incomplete arrival recording')
    assertDialogueCapture(presentation, report.media.browser.canvasFrames)
    assert(endpoint.native >= report.markers.end.frameId, 'capture missed pier control')
  } catch (error) {
    if (!(error instanceof assert.AssertionError)) throw error
    issue('encoded-frames-detached-from-native-story-capture', {
      reason: error.message,
      count: media.length,
      endpoint,
      marked: report.markers.end,
      recorded: report.media?.browser.canvasFrames,
    })
  }
  return media.length ? media : null
}

async function bound(reader, directory, reference) {
  const artifact = await reader(directory, reference)
  assert.equal(artifact.binding.status, 'verified')
  return artifact.value
}

async function inspect(path, engine, contract) {
  const directory = dirname(path)
  const { value: report, sha256: reportSha256 } = await readEvidenceArtifact(directory, {
    path: basename(path),
  })
  assert.deepEqual(
    [
      report.fragment,
      report.engine,
      report.status,
      report.kind,
      report.case,
      report.route.status,
      report.checks.terminalSave,
      report.checks.terminalRestore,
      report.persistence.freshContext,
    ],
    ['024', engine, 'passed', report.profile, 'story', 'passed', 'passed', 'passed', true],
  )
  assert(['verify', 'capture'].includes(report.profile))
  assert.deepEqual(report.checkpointWorld, { ...SUZHOU_END, controlReturned: true })
  assert.deepEqual(report.errors, [])
  assert.equal(report.contextTraces.length, 2)
  const [current, prior, presentation, restored, story, fresh, terminal] = await Promise.all([
    recordingDependencies(repoRoot, {
      entry: 'scripts/e2e/suzhou-arrival.mjs',
      traceConfig: 'scripts/e2e/suzhou-arrival.config.mts',
      packageName: engine,
      declared: browserJourneySources(arrivalRecordingInputs(engine)),
    }),
    readCheckpointInput(report.predecessor, engine, '023'),
    bound(readEvidenceArtifact, directory, report.presentation),
    bound(readEvidenceArtifact, directory, report.freshPresentation),
    ...report.contextTraces.map((reference) =>
      bound(readLongEvidenceArtifact, directory, reference),
    ),
    bound(readEvidenceArtifact, directory, report.checkpoint),
  ])
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const predecessor = prior.artifacts[0]
  assert.equal(predecessor.sha256, report.predecessor.reportSha256)
  assert.equal(predecessor.value.profile, 'verify')
  assert.equal(predecessor.value.checks.terminalRestore, 'passed')
  assert.deepEqual(predecessor.value.checkpointWorld, { ...SUZHOU_START, controlReturned: true })
  verifyTempleRestore(engine, story, prior.payload)
  verifyTempleRestore(engine, fresh, terminal)
  const sourceChanges = Object.entries(current.hashes)
    .filter(([name, hash]) => report.hashes[name] !== hash)
    .map(([file, hash]) => ({ engine, file, recorded: report.hashes[file], current: hash }))
  const recording = await inspectSuzhouJourney({
    path,
    report,
    engine,
    contract,
    presentation,
    story,
    predecessor: prior.payload,
    terminal,
    restored,
    fresh,
    sourceChanges,
  })
  return { ...recording, reportSha256 }
}

async function inspectSuzhouJourney({
  path,
  report,
  engine,
  contract,
  presentation,
  story,
  predecessor,
  terminal,
  restored,
  fresh,
  sourceChanges,
  precedingTraces,
  previousTrace,
  previousReport,
  previousPresentation,
}) {
  const problems = new Map()
  const issue = (kind, detail, id = '') => {
    const key = `${kind}/${id}`
    if (!problems.has(key)) problems.set(key, { issue: kind, ...detail })
  }
  const departure = report.route.legs.find(({ phase }) => phase === SUZHOU_ROUTE.village.id)
  const departureGait = standingInputFinding(
    departure,
    story.inputs,
    report.villageDepartureGait,
    0,
  )
  if (departureGait) issue(departureGait.issue, departureGait)
  const frames = compositeRows(presentation, engine)
  const media = captureFrames(report, presentation, issue)
  const firstNative = Math.min(report.markers.start.frameId, media?.[0].native ?? Infinity)
  const lastNative =
    media?.at(-1).native ?? report.markers.controlTail?.frameId ?? report.markers.end.frameId
  const rows = frames.slice(firstNative, lastNative + 1)
  const freshRows = restored && compositeRows(restored, engine)
  const { source, groups, locale } = contract
  const nativeDraws = bindNativeDraws(rows, story, engine, locale, issue)
  const nativeFresh = fresh && bindNativeDraws(freshRows, fresh, engine, locale, issue)
  const keys = bindStoryKeys(report, story, issue)
  const calls = inspectNativeCauses(story, engine, source, keys, issue)
  const resources = new Map(story.resources.map((frame) => [frame.order, frame]))
  const startingHandoff =
    report.profile === 'continuous' || previousTrace
      ? readStartingHandoff(
          {
            report: previousReport,
            presentation: previousPresentation,
            trace: report.profile === 'continuous' ? precedingTraces.at(-1) : previousTrace,
          },
          engine,
          locale,
          issue,
        )
      : undefined
  const visits = inspectVisits(
    rows,
    story,
    nativeDraws,
    keys,
    engine,
    resources,
    issue,
    startingHandoff,
  )
  const preTurns = inspectLeaderPreTurns(rows, nativeDraws, report, keys)
  const stride = inspectOrdinaryPlayerStride(report, story, presentation)
  for (const { issue: kind, ...detail } of stride.findings)
    issue(kind, { ...detail, frame: detail.paints?.[0]?.frame }, detail.id)
  const fieldGait = inspectFieldGait(rows, nativeDraws, story, report, keys)
  const idleWindows = inspectFieldIdleWindows(rows, nativeDraws, story, keys, fieldGait, engine)
  const dealerGreeting = inspectDealerGreeting(rows, nativeDraws, story, report, calls, issue)
  const [sprites, restoredSprites] = await Promise.all([
    inspectSpriteBytes(rows, resources, issue),
    fresh &&
      inspectSpriteBytes(
        freshRows,
        new Map(fresh.resources.map((frame) => [frame.order, frame])),
        issue,
      ),
  ])
  for (const row of rows) {
    inspectInk(row, engine, locale, issue)
    if (
      (row.darkBackdrop || row.darkImage) &&
      !row.effects.held &&
      !row.effects.blackHold &&
      row.slots.some(
        ({ lines, speaker, portrait }) => lines.some(Boolean) || speaker || portrait !== null,
      )
    )
      issue('dialogue-painted-over-an-unintended-black-world', {
        frame: row.id,
        scene: row.world?.scene,
        ink: row.ink,
      })
  }
  const pages = inspectPages(report, rows, story, keys, groups, locale, resources, issue)
  const clears = inspectClearWindows(rows, pages, keys, nativeDraws, story, engine, issue)
  const dealerClears = inspectDealerClears(rows, story, pages, calls, engine, issue)
  const transfers = inspectFieldTransfers(rows, visits, calls, story, nativeDraws, engine, issue)
  const farewell = inspectFarewell(
    rows,
    pages,
    calls,
    story,
    engine,
    source,
    transfers.find(({ id }) => id === 'village')?.clocks.firstLight,
    issue,
  )
  const ambientBoat = inspectAmbientBoat(
    rows,
    nativeDraws,
    story,
    predecessor,
    engine,
    contract,
    issue,
    precedingTraces,
  )
  const boat = inspectBoatNative(rows, nativeDraws, story, calls, keys, engine, source, issue)
  boat.persisted = inspectSavedHarbor(terminal, engine, boat.goal, issue)
  const boardingFade = inspectBoardingFade(rows, pages, boat, locale, issue)
  const boardedReveal = inspectBoardedReveal(rows, nativeDraws, boat, story, calls, engine, issue)
  const kit = inspectItems(report, predecessor, terminal, keys, frames, issue)
  const end = inspectControl(
    report,
    frames,
    freshRows,
    story,
    fresh,
    pages,
    nativeDraws,
    terminal,
    media,
    issue,
  )
  return {
    engine,
    report: path,
    revision: report.revision,
    profile: report.profile,
    predecessor: report.predecessor,
    storyBounds: report.storyBounds,
    markers: report.markers,
    pages,
    clears,
    kit,
    visits,
    preTurns,
    fieldGait,
    idleWindows,
    dealerGreeting,
    dealerClears,
    transfers,
    farewell,
    ambientBoat,
    boat,
    boardingFade,
    boardedReveal,
    end,
    route: verifyRoutes(report, story, fresh, keys),
    nativeDraws: {
      story: nativeDraws.size,
      sprites,
      ...(fresh && { fresh: nativeFresh.size, restoredSprites }),
    },
    findings: [...problems.values()],
    sourceChanges,
  }
}

export async function inspectSuzhouArrivalReport(path, engine) {
  return inspect(path, engine, await originalContract())
}

function visibleOrientation(pose, scene) {
  if (scene === 's021' && pose?.id === 'party-member-1' && pose.asset === 3 && pose.frame === 9)
    return { ...pose, facing: 'right' }
  return pose
}

function differencesAtFirstChange(left, right) {
  const first = Math.min(left?.length ?? 0, right?.length ?? 0)
  for (let index = 0; index < first; index++)
    if (!equal(left[index].pose, right[index].pose))
      return { index, game: left[index], reforge: right[index] }
  if (left?.length !== right?.length)
    return { index: first, game: left?.[first] ?? null, reforge: right?.[first] ?? null }
  return null
}

function inspectObservedSuzhouArrival(side, contract, profile) {
  const {
    report,
    trace,
    predecessor,
    terminal,
    files,
    presentation,
    precedingTraces,
    previousReport,
    previousPresentation,
  } = side
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.route.status, report.status],
    ['024', profile, 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.endWorld, { ...SUZHOU_END, controlReturned: true })
  assert.equal(presentation.engine, report.engine)
  if (profile === 'continuous-diagnostic' && !side.previousTrace) {
    assert.equal(report.engine, 'reforge')
    const restored = verifyTempleRestore('reforge', trace, predecessor)
    assert(trace.inputs.length && trace.inputs.every(({ order }) => order > restored.order))
  } else assert.equal(previousReport.fragment, '023')
  return inspectSuzhouJourney({
    path: files[0].path,
    report,
    engine: report.engine,
    contract,
    presentation,
    story: trace,
    predecessor,
    terminal,
    sourceChanges: [],
    precedingTraces,
    previousTrace: side.previousTrace,
    previousReport,
    previousPresentation,
  })
}

/** A same-page chapter supplies the real live starting and terminal world. */
export async function compareContinuousSuzhouArrival(sides) {
  const contract = await originalContract()
  const [game, reforge] = await Promise.all(
    sides.map((side) => inspectObservedSuzhouArrival(side, contract, 'continuous')),
  )
  return compareSuzhouJourneys(game, reforge)
}

export async function compareSuzhouArrival(gamePath, reforgePath) {
  const contract = await originalContract()
  const [game, reforge] = await Promise.all([
    inspect(gamePath, 'game', contract),
    inspect(reforgePath, 'reforge', contract),
  ])
  return compareSuzhouJourneys(game, reforge)
}

export async function compareDiagnosticSuzhouArrival(gamePath, side) {
  assert(!side.previousTrace)
  const contract = await originalContract()
  const [game, reforge] = await Promise.all([
    inspect(gamePath, 'game', contract),
    inspectObservedSuzhouArrival(side, contract, 'continuous-diagnostic'),
  ])
  return compareSuzhouJourneys(game, reforge, 'continuous-diagnostic')
}

/** A local departure can inherit the room without carrying a full chapter's boat history. */
export async function compareDiagnosticSuzhouPair(sides) {
  assertDiagnosticPair(sides, '023', '024')
  const contract = await originalContract()
  const [game, reforge] = await Promise.all(
    sides.map((side) => {
      assert(side.previousTrace && side.previousPresentation)
      return inspectObservedSuzhouArrival(side, contract, 'continuous-diagnostic')
    }),
  )
  return compareSuzhouJourneys(game, reforge)
}

function compareSuzhouJourneys(game, reforge, profile = game.profile) {
  const diagnostic = profile === 'continuous-diagnostic' && game.profile === 'verify'
  assert.deepEqual(
    [game.profile, reforge.profile],
    diagnostic ? ['verify', profile] : [profile, profile],
  )
  assert.equal(game.revision, reforge.revision)
  assert.deepEqual(diagnostic ? game.route.slice(0, -1) : game.route, reforge.route)
  const findings = [game, reforge].flatMap((side) =>
    side.findings.map((finding) => ({ engine: side.engine, ...finding })),
  )
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  const presentationEquivalences = []
  const ambientClockProved = game.ambientBoat.passed && reforge.ambientBoat.passed
  const match = (issue, id, left, right) => {
    if (!equal(left, right)) findings.push({ issue, id, game: left, reforge: right })
  }
  const testedItems = new Set([BAG, SCROLL, '166', ...Object.keys(TRAVEL_GOODS)])
  const travelKit = ({ terminal }) => ({
    ...terminal,
    inventory: Object.fromEntries(
      Object.entries(terminal.inventory).filter(([id]) => testedItems.has(id)),
    ),
  })
  match('persisted-travel-kit', '024', travelKit(game.kit), travelKit(reforge.kit))
  const inheritedInventory = Object.entries({
    ...game.kit.opening.inventory,
    ...reforge.kit.opening.inventory,
  }).flatMap(([item]) => {
    if (testedItems.has(item)) return []
    const gameCount = game.kit.opening.inventory[item] ?? 0
    const reforgeCount = reforge.kit.opening.inventory[item] ?? 0
    return gameCount === reforgeCount ? [] : [{ item, game: gameCount, reforge: reforgeCount }]
  })
  match(
    'wrong-fully-lit-suzhou-deck-sample',
    '024',
    game.boardedReveal?.settledDeckSha256,
    reforge.boardedReveal?.settledDeckSha256,
  )
  for (const [index, left] of game.kit.operations.entries()) {
    const right = reforge.kit.operations[index]
    match('menu-operation', left.id, [left.id, left.item], [right?.id, right?.item])
    const gameMarker = left.selectedFrame?.menu?.marker
    const reforgeMarker = right?.selectedFrame?.menu?.marker
    if (gameMarker && reforgeMarker && !equal(gameMarker, reforgeMarker)) {
      presentationEquivalences.push({
        id: left.id,
        reason: 'game-shared-inventory-and-reforge-filtered-inventory',
        game: gameMarker,
        reforge: reforgeMarker,
        gameSource: 'packages/game/src/core/menu/inventory-menu.ts',
        reforgeSource:
          left.id === 'equip-iron-sword'
            ? 'packages/reforge/src/menu/equip-menu-state.ts'
            : 'packages/reforge/src/menu/use-menu-state.ts',
      })
    }
  }
  const fieldGait = compareFieldGait(game.fieldGait, reforge.fieldGait)
  if (fieldGait.receipts.length)
    presentationEquivalences.push({
      id: 'normal-field-stride',
      reason: 'legal-native-walk-cycle-phase-during-the-same-physical-hold',
      receipts: fieldGait.receipts,
    })
  const fieldIdle = compareFieldIdleWindows(game.idleWindows, reforge.idleWindows)
  if (fieldIdle.receipts.length)
    presentationEquivalences.push({
      id: 'unheld-field-direction-change',
      reason: 'standing-draw-after-release-and-before-the-next-native-direction-key',
      receipts: fieldIdle.receipts,
    })
  const visiblePose = (pose, scene) =>
    ambientClockProved && scene === 's005' && pose?.id === 'e116'
      ? { ...pose, frame: 'proved-ambient-phase' }
      : visibleOrientation(pose, scene)
  for (const scene of SUZHOU_SCENES) {
    const left = game.visits.find((visit) => visit.scene === scene)
    const right = reforge.visits.find((visit) => visit.scene === scene)
    for (const field of ['ambience', 'camera', 'map', 'music', 'occlusion'])
      match(`first-visible-${field}`, scene, left?.first[field], right?.first[field])
    for (const field of ['camera', 'map', 'occlusion'])
      match(
        `first-lit-${field}`,
        scene,
        left?.first.initial?.[field],
        right?.first.initial?.[field],
      )
    match(
      'first-lit-cast',
      scene,
      left?.first.initial?.cast.map((pose) => visiblePose(pose, scene)),
      right?.first.initial?.cast.map((pose) => visiblePose(pose, scene)),
    )
    const preTurnFrames = new Set(
      reforge.preTurns
        .filter((witness) => witness.scene === scene)
        .flatMap(({ frames }) => frames.map(({ frame }) => frame)),
    )
    for (const id of new Set([
      ...Object.keys(left?.tracks ?? {}),
      ...Object.keys(right?.tracks ?? {}),
    ])) {
      const normal = (track, readPose) =>
        track
          ?.map((step) => ({ ...step, pose: readPose(step) }))
          .filter(({ pose }, index, steps) => index === 0 || !equal(pose, steps[index - 1].pose))
      const beforeGuardHandoff = (track, side) =>
        scene === 's021' &&
        ['e405', 'e406'].includes(id) &&
        side.profile === 'verify' &&
        !side.markers.controlTail
          ? track?.filter(({ frame }) => frame <= (side.end.arrivalGuard.first ?? Infinity))
          : track
      const trajectory = (track, side) =>
        beforeGuardHandoff(track, side)?.filter(
          ({ frame }) => !fieldIdle.allowed[side.engine].has(`${id}/${frame}`),
        )
      const original = normal(trajectory(left?.tracks[id], game), ({ pose, frame }) => {
        const aligned = fieldGait.aligned.get(`${id}/${frame}`)
        return aligned === undefined ? visiblePose(pose, scene) : { ...pose, frame: aligned }
      })
      const candidate = trajectory(right?.tracks[id], reforge)
      const revised = normal(
        id === 'party' ? candidate?.filter(({ frame }) => !preTurnFrames.has(frame)) : candidate,
        ({ pose }) => visiblePose(pose, scene),
      )
      const difference = differencesAtFirstChange(original, revised)
      if (difference)
        findings.push({ issue: 'visible-actor-trajectory', id: `${scene}/${id}`, ...difference })
    }
    match(
      'first-visible-cast',
      scene,
      left?.first.cast.map((pose) => visiblePose(pose, scene)),
      right?.first.cast.map((pose) => visiblePose(pose, scene)),
    )
  }
  if (reforge.preTurns.length)
    presentationEquivalences.push({
      id: 'directed-field-walking',
      reason: 'native-direction-key-before-first-movement-with-unchanged-feet-and-camera',
      reforge: reforge.preTurns,
    })
  const originalLanding = game.visits
    .find(({ scene }) => scene === 's021')
    ?.first.cast.find(({ id }) => id === 'party-member-1')
  const revisedLanding = reforge.visits
    .find(({ scene }) => scene === 's021')
    ?.first.cast.find(({ id }) => id === 'party-member-1')
  if (
    originalLanding?.facing !== revisedLanding?.facing &&
    equal(visibleOrientation(originalLanding, 's021'), visibleOrientation(revisedLanding, 's021'))
  )
    presentationEquivalences.push({
      id: 's021/party-member-1',
      reason: 'landing-uses-the-same-original-drawn-frame',
      game: originalLanding,
      reforge: revisedLanding,
    })
  if (
    ambientClockProved &&
    !equal(
      game.ambientBoat.frames.map(({ frame }) => frame),
      reforge.ambientBoat.frames.map(({ frame }) => frame),
    )
  )
    presentationEquivalences.push({
      id: 's005/e116',
      reason: 'independently-restored-ambient-boat-loop-phase',
      game: game.ambientBoat,
      reforge: reforge.ambientBoat,
    })
  for (const left of game.pages) {
    const right = reforge.pages.find(({ id }) => id === left.id)
    match('dialogue-layout', left.id, left.ink, right?.ink)
    match('dialogue-camera', left.id, left.camera, right?.camera)
    match(
      'dialogue-cast',
      left.id,
      left.cast.map((pose) => visiblePose(pose, left.scene)),
      right?.cast.map((pose) => visiblePose(pose, right.scene)),
    )
    match('dialogue-occlusion', left.id, left.occlusion, right?.occlusion)
  }
  return {
    fragment: '024',
    case: 'story',
    kind: profile,
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge],
    comparison: {
      findings,
      presentationEquivalences,
      inheritedInventory,
      ...(game.end.restoredFormation &&
        reforge.end.restoredFormation && {
          freshFormation: {
            game: game.end.restoredFormation,
            reforge: reforge.end.restoredFormation,
          },
        }),
    },
    sourceChanges,
  }
}

export {
  inspectDealerLanding,
  inspectSuzhouLiveDealerLanding,
} from './suzhou-arrival/boat-owner.mjs'
export { inspectVillageTransfer } from './suzhou-arrival/village-crossing.mjs'

export { inspectPaintedSuzhouRide } from './suzhou-arrival/voyage.mjs'
