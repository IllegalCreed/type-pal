import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { bindPresentationRecording, recompareBoundStory } from './bound-story-comparison.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import {
  assertDialogueCursors,
  compareRenderedDialogue,
  renderedLabel,
  sourceDialogueGroups,
} from './rendered-dialogue-comparison.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'
import { verifyLakeMotion } from './return-to-inn-lake.mjs'
import { RETURN_ROUTE, RETURN_SCENES, returnLegCompletion } from './return-to-inn-route.mjs'
import { compareVillageAutomaticPaint, insidePanel } from './return-to-inn-village.mjs'
import { requireSceneTransferCoverage } from './scene-handoff.mjs'
import { compositeSamples, foot } from './story-world-frames.mjs'

const mapNumbers = [9, 8, 119, 25, 7, 3, 2, 1, 10, 12]
const room = RETURN_ROUTE.at(-1)
const musicPath = [24, 77, 8]
const encounters = [
  ['e208', 'team-40', [116, 29], 4],
  ['e206', 'team-16', [117, 74], 2],
]
const sceneMaps = new Map(
  RETURN_SCENES.map((scene, index) => [scene, `map-${String(mapNumbers[index]).padStart(3, '0')}`]),
)
const normalize = (text) => (text ?? '').replace(/\s/gu, '').replace(/[∶：:]$/u, '')
const asset = (name) => (typeof name === 'string' ? Number(/\.(\d+)$/u.exec(name)?.[1]) : name)
const read = async (name) => JSON.parse(await readFile(resolve(repoRoot, name), 'utf8'))

function checkRestore(trace, payload, engine) {
  if (engine === 'reforge') return assertReforgeRestoreInput(trace, payload)
  assert.equal(trace.gameRestores.length, 1)
  assertBoatGameRestore(payload, trace.gameRestores[0].payload)
}

function checkLeg(report, leg, trace, index) {
  const engine = report.engine
  const spec = RETURN_ROUTE[index]
  const plan = fixedRoutePlan(engine, {
    id: spec.actor,
    ...spec,
    completion: returnLegCompletion(index),
  })
  const { startOrder, endOrder, replay } = leg
  assert.equal(leg.scene, spec.scene)
  assert.deepEqual(leg.inputPlan, plan)
  assert(Number.isInteger(startOrder) && Number.isInteger(endOrder) && startOrder < endOrder)
  const actual = committedRouteReceipt({
    id: spec.actor,
    engine,
    trace,
    startOrder,
    endOrder,
    scene: spec.scene,
    end: {
      position: plan.completion.position,
      scene: engine === 'game' ? Number(plan.completion.scene.slice(1)) + 1 : plan.completion.scene,
    },
    ready: true,
    inputCount: replay.steps.length,
  })
  assert.deepEqual(actual, replay)
  assert.deepEqual(
    replay.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  const committed = trace.events.find(
    (row) =>
      row.order > startOrder &&
      row.scene === plan.completion.scene &&
      row.kind === 'actor' &&
      row.id === 'party' &&
      equal(row.state.position, plan.completion.position),
  )
  assert(committed, `missing actual destination commit for ${plan.id}`)
  return replay.steps.length
}

export async function readReturnToInn(path, engine) {
  const directory = dirname(path)
  const current = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = current.value
  assert.equal(report.status, 'passed')
  assert.equal(report.route.status, 'passed')
  assert.equal(report.engine, engine)
  assert.equal(report.fragment, '012')
  assert.equal(report.case, 'story')
  assert.equal(report.persistence.freshContext, true)
  assert.equal(report.checks.terminalSave, 'passed')
  assert.equal(report.checks.terminalRestore, 'passed')

  const prior = await readCheckpointInput(report.predecessor, engine, '011')
  assert.equal(prior.artifacts[0].sha256, report.predecessor.reportSha256)
  const [presented, terminal] = await Promise.all(
    [report.presentation, report.checkpoint].map((artifact) =>
      readEvidenceArtifact(directory, artifact),
    ),
  )
  const traces = []
  for (const reference of report.contextTraces)
    traces.push(await readLongEvidenceArtifact(directory, reference))
  const originals = [presented, terminal, ...traces]
  assert(originals.every(({ binding }) => binding.status === 'verified'))
  assert.equal(presented.value.engine, engine, 'wrong presentation engine')
  const [story, fresh] = traces.map(({ value }) => value)
  assert.equal(traces.length, 2)
  assertErrandCollector(story, '012 story')
  assertErrandCollector(fresh, '012 fresh room')
  checkRestore(story, prior.payload, engine)
  checkRestore(fresh, terminal.value, engine)
  if (engine === 'game') {
    const saved = story.saveCaptures.at(-1)
    assert.equal(story.saveCompletions.at(-1).captureSeq, saved.seq)
    assertBoatGameSaveCapture(terminal.value, saved.payload)
  }
  return inspectReturnJourney({
    report,
    engine,
    presentation: presented.value,
    terminal: terminal.value,
    story,
    fresh,
    originals: [current, ...prior.artifacts, ...originals],
  })
}

function inspectReturnJourney({ report, engine, presentation, terminal, story, fresh, originals }) {
  assert.equal(report.route.legs.length, RETURN_ROUTE.length - (fresh ? 0 : 1))
  const moves = report.route.legs.map((leg, index) =>
    checkLeg(report, leg, index === RETURN_ROUTE.length - 1 ? fresh : story, index),
  )
  const terminalPosition =
    engine === 'game'
      ? [terminal.gs.party.x, terminal.gs.party.y]
      : [
          (terminal.position.pos ?? terminal.position).col,
          (terminal.position.pos ?? terminal.position).row,
        ]
  assert.deepEqual(continuousGrid(terminalPosition, engine), room.start)
  assert.equal(
    engine === 'game' ? terminal.gs.wNumScene : terminal.position.sceneId,
    engine === 'game' ? 3 : room.scene,
  )
  return {
    report,
    presentation,
    story,
    moves,
    terminalMusic: asset(
      engine === 'game' ? terminal.gs.wNumMusic : terminal.world.audio.currentMusic,
    ),
    originals: originals.map(({ path, sha256, byteLength }) => ({ path, sha256, byteLength })),
  }
}

function activeCast(world, engine, autonomous) {
  return world.cast
    .filter(({ id }) => !autonomous.has(id))
    .map((pose) => {
      const { id, position, facing, frame, rect } = pose
      const [x, y, w, h] = rect
      return {
        id,
        position,
        facing,
        asset: asset(pose.asset),
        frame,
        rect: [x, engine === 'reforge' && id === 'party' ? y - 3 : y, w, h],
      }
    })
}

function stableCast(world, engine, autonomous) {
  return activeCast(world, engine, autonomous).filter(
    (pose) => pose.id !== 'party' && insidePanel(pose, world.camera),
  )
}

function checkStaticCast(source, target, engine, autonomous) {
  const findings = new Map()
  for (const [key, frames] of source.moves) {
    const counterparts = target.moves.get(key)
    if (!counterparts) continue
    const scene = frames[0].world.scene
    const compareEngine = engine === 'game' ? 'reforge' : 'game'
    const sameCell = counterparts.map(({ world }) =>
      stableCast(world, compareEngine, autonomous.get(scene)),
    )
    for (const frame of frames) {
      const from = stableCast(frame.world, engine, autonomous.get(scene))
      if (sameCell.some((to) => equal(to, from))) continue
      if (!findings.has(scene))
        findings.set(scene, {
          issue: 'different-static-sprite-paint',
          scene,
          frame: frame.id,
          engine,
          camera: frame.world.camera,
          from,
          compared: sameCell[0],
        })
    }
  }
  return [...findings.values()]
}

function inkView(ink) {
  return ink
    .filter(([kind]) => kind !== 'cursor')
    .map(([kind, value, ...position]) => [
      kind,
      kind === 'portrait' ? asset(value) : normalize(value),
      ...position.map((component) => Math.round(component)),
    ])
    .sort((a, b) => a[3] - b[3] || a[2] - b[2] || a[0].localeCompare(b[0]))
}

function verifyFerryFade(rows, pixels, issue) {
  const arrival = rows.findIndex(({ world, painted }) => painted && world?.scene === 's005')
  const source = rows
    .slice(0, arrival)
    .findLast(
      ({ world, slots, effects }) =>
        world?.scene === 's014' &&
        slots.some(({ lines }) => lines.length === 3) &&
        !effects.held &&
        !effects.paletteFade,
    )
  assert(source && arrival > source.id, 'missing last ferry page and the outgoing scene fade')
  const base = Buffer.from(pixels[source.pixels], 'base64')
  const region = (start, end) =>
    [...base.keys()].filter((index) => index >= start && index < end && base[index] >= 50)
  const scenery = region(3 * 64, 19 * 64)
  const dialogue = region(24 * 64, 38 * 64)
  assert(scenery.length >= 60 && dialogue.length >= 60, 'the final ferry frame needs both layers')
  const factor = (frame, region) =>
    region.reduce((total, index) => total + frame[index], 0) /
    region.reduce((total, index) => total + base[index], 0)
  const faded = []
  for (const row of rows.slice(source.id + 1, arrival)) {
    const actual = Buffer.from(pixels[row.pixels], 'base64')
    const background = factor(actual, scenery)
    const foreground = factor(actual, dialogue)
    if (background < 0.1 || background > 0.9) continue
    faded.push({ frame: row.id, background, foreground })
    if (Math.abs(background - foreground) > 0.075 || row.slots.length !== source.slots.length)
      issue('ferry-dialogue-does-not-fade-with-scene', row, { background, foreground })
  }
  if (faded.length < 6) issue('missing-ferry-fade-frames', source, { count: faded.length })
  return { source: source.id, arrival, faded }
}

// A layout match can only validate marks that were actually submitted.
// Check the retained and active slots against this same composite first.
function verifyFerryInk(frame, marks, locale, issue) {
  const portraits = []
  const titles = []
  const lines = []
  for (const slot of frame.slots) {
    if (slot.portrait != null) portraits.push(slot.portrait)
    if (slot.speaker) titles.push(normalize(renderedLabel(locale, slot.speaker)))
    lines.push(...slot.lines.filter(Boolean))
  }
  const drawn = (kind) => marks.filter(([type]) => type === kind).map(([, value]) => value)
  if (!equal(drawn('portrait').map(asset), portraits)) issue('wrong-ferry-portrait', frame)
  if (!equal(drawn('title').map(normalize), titles)) issue('wrong-ferry-title', frame)
  if (!equal(drawn('text'), lines)) issue('wrong-ferry-text', frame)
}

function returnFrames(recording) {
  const { frames, pixels, errors, overflow, width, height } = recording
  assertDialogueCursors(recording)
  assert.equal(overflow, false)
  assert.deepEqual(errors, [])
  assert(frames.length > 0 && width === 64 && height === 40)
  const luminance = pixels.map((bytes) => {
    const raw = Buffer.from(bytes, 'base64')
    assert.equal(raw.length, width * height)
    return {
      mean: raw.reduce((sum, value) => sum + value, 0) / raw.length,
      black: raw.every((value) => value <= 3),
    }
  })
  return frames.map((frame, index) => {
    assert(frame.id === index && (!index || frame.atMs >= frames[index - 1].atMs))
    assert(typeof frame.effects.battle === 'boolean')
    const { world, slots, marks, image } = compositeSamples(frame, recording, luminance)
    return { ...frame, world, slots, marks, image }
  })
}

function inspectFieldDraws(rows, { engine }, locale, issue) {
  const moves = new Map()
  const firstLit = new Set()
  let battleFrameHeld = false
  for (const frame of rows) {
    const world = frame.world
    if (frame.effects.battle) battleFrameHeld = true
    if (world?.scene && frame.painted) battleFrameHeld = false
    if (
      !world &&
      !frame.image.black &&
      !frame.effects.battle &&
      !(battleFrameHeld && frame.effects.held && frame.effects.paletteFade) &&
      !frame.effects.victoryReturn
    )
      issue('lit-frame-without-world-draw', frame)
    if (frame.effects.battle && frame.slots.length) issue('battle-with-world-dialogue', frame)
    if (!world) continue
    const { scene, map, camera, cast } = world
    if (map !== sceneMaps.get(scene))
      issue('wrong-rendered-map', frame, { map, expected: sceneMaps.get(scene) })
    if (frame.painted && frame.dialogue == null) issue('missing-overlay-observation', frame)
    if (scene === 's014') verifyFerryInk(frame, frame.marks, locale, issue)
    if (scene === 's014' && frame.slots.some(({ lines, speaker }) => lines.length || speaker)) {
      const principal = activeCast(world, engine, new Set())
        .filter(({ id }) => id === 'party' || id === 'e201')
        .map(({ id, position, facing, asset, frame }) => [id, position, facing, asset, frame])
      const expected = [
        ['party', [720, 824], 'down', 2, 0],
        ['e201', [704, 832], 'up', 13, 6],
      ]
      if (!equal(principal, expected))
        issue('wrong-ferry-dialogue-cast', frame, { principal, expected })
      if (frame.image.mean < 6 && !frame.effects.held)
        issue('dark-backdrop-during-ferry-dialogue', frame)
    }
    const party = cast.find(({ id }) => id === 'party')
    if (!party || !equal(camera, [party.position[0] - 160, party.position[1] - 112]))
      issue('wrong-camera-footpoint', frame, { camera, party })
    for (const pose of cast) {
      if (
        pose.frameResourceId == null ||
        !Number.isInteger(pose.frame) ||
        !pose.facing ||
        pose.asset == null ||
        !pose.rect?.every(Number.isFinite)
      )
        issue('incomplete-drawn-actor', frame, { id: pose.id, pose })
    }
    if (!frame.image.black) firstLit.add(scene)
    if (
      firstLit.has(scene) &&
      frame.image.black &&
      !frame.effects.held &&
      !frame.effects.blackHold &&
      !frame.effects.paletteFade &&
      !frame.effects.dither &&
      !frame.effects.victoryReturn &&
      !rows[frame.id + 1]?.effects.paletteFade
    )
      issue('black-field-frame-without-transition', frame)
    if (!frame.image.black && frame.painted && !frame.effects.battle && party) {
      const key = JSON.stringify([scene, party.position])
      if (!moves.has(key)) moves.set(key, [])
      moves.get(key).push(frame)
    }
  }

  return moves
}

function visibleEntries(rows, engine, autonomous, issue) {
  return RETURN_SCENES.map((scene, index) => {
    const painted = rows.find((row) => row.world?.scene === scene && row.painted)
    const first = rows.find((row) => row.world?.scene === scene && row.image.mean >= 6)
    assert(painted && first, `missing painted/visible visit ${scene}`)
    const entry = foot(RETURN_ROUTE[index].start)
    const start = index ? rows.slice(0, painted.id).findLast((row) => row.image.mean >= 6) : rows[0]
    const settled = rows
      .slice(first.id)
      .find(
        (row) =>
          row.painted &&
          row.world?.scene === scene &&
          !row.effects.held &&
          !row.effects.paletteFade &&
          !row.effects.blackHold,
      )
    assert(start && settled)
    for (const row of rows.slice(painted.id, settled.id + 1)) {
      if (row.image.mean < 6) continue
      const party = row.world?.cast.find(({ id }) => id === 'party')
      if (row.world?.scene !== scene || !equal(party?.position, entry))
        issue('wrong-visible-entry-frame', row, { expected: scene, position: entry, party })
    }
    return {
      scene,
      from: start.id,
      through: settled.id,
      first: first.id,
      atMs: first.atMs,
      camera: first.world.camera,
      ambience: first.world.ambience,
      cast: activeCast(first.world, engine, new Set([...autonomous.get(scene), 'party'])),
      party: first.world.cast.find(({ id }) => id === 'party')?.facing,
    }
  })
}

export function inspectReturnPresentation(recording, groups, locale, autonomous) {
  const { pixels, ink } = recording
  const rows = returnFrames(recording)
  const findings = new Map()
  const issue = (type, frame, details = {}) => {
    const scene = frame.world?.scene ?? null
    const key = JSON.stringify([type, scene, details.id])
    if (!findings.has(key))
      findings.set(key, { issue: type, frame: frame.id, atMs: frame.atMs, scene, ...details })
  }
  const traversal = requireSceneTransferCoverage(rows, RETURN_SCENES)
  if (traversal) issue(traversal.issue, rows[0], { route: traversal.route })
  const moves = inspectFieldDraws(rows, recording, locale, issue)
  const visible = visibleEntries(rows, recording.engine, autonomous, issue)
  const ferryFade = verifyFerryFade(rows, pixels, issue)
  const dialogue = compareRenderedDialogue(
    rows.map(({ world, slots, atMs, id }) => ({ scene: world?.scene, slots, atMs, id })),
    groups,
    locale,
  )
  const cues = groups.map(({ rows: text }) => {
    const key = normalize(text.map(({ text }) => text).join(''))
    const full = rows.filter((row) =>
      row.slots.some((slot) => normalize(slot.lines.join('')) === key),
    )
    if (!full.length) return { id: text[0].id, frames: [], start: null, firstAtMs: null }
    return {
      id: text[0].id,
      frames: full.map((row) => [row.id, inkView(row.marks)]),
      start: full[0].id,
      firstAtMs: full[0].atMs,
    }
  })
  const music = rows.reduce((path, { effects, world }) => {
    const track = asset(effects.music)
    if (world && track !== path.at(-1)) path.push(track)
    return path
  }, [])
  return {
    rows,
    moves,
    visible,
    cues,
    ferryFade,
    music,
    dialogueInk: ink,
    findings: [...findings.values(), ...dialogue.findings],
  }
}

function readReturnRecordings(gamePath, reforgePath) {
  return Promise.all([readReturnToInn(gamePath, 'game'), readReturnToInn(reforgePath, 'reforge')])
}

export async function compareReturnToInn(gamePath, reforgePath) {
  return compareReturnJourneys(await readReturnRecordings(gamePath, reforgePath))
}

const returnSources = {
  commands: 'data/extracted/events/all.json',
  objects: 'data/extracted/data/event-objects.json',
  locale: 'projects/pal/content/locale.json',
  scenes: RETURN_SCENES.map((scene) => `projects/pal/content/scenes/${scene}.json`),
}

export async function recompareReturnToInn(gamePath, reforgePath) {
  const recordings = await readReturnRecordings(gamePath, reforgePath)
  return recompareBoundStory({
    root: repoRoot,
    fragment: '012',
    verifierModule: import.meta.url,
    recordings: recordings.map(bindPresentationRecording),
    semanticPaths: [
      returnSources.commands,
      returnSources.objects,
      returnSources.locale,
      ...returnSources.scenes,
    ],
    scope:
      '012 native return route, encounters, ferry, village appearances and terminal restore observations.',
    compare: () => compareReturnJourneys(recordings),
  })
}

function observedReturnSide({ report, presentation, trace, terminal, files }, profile) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    ['012', profile, 'story', 'passed', 'passed'],
  )
  assert.equal(report.endWorld.controlReturned, true)
  assert.equal(presentation.engine, report.engine)
  assertErrandCollector(trace, '012 live story')
  return inspectReturnJourney({
    report,
    engine: report.engine,
    presentation,
    terminal,
    story: trace,
    originals: files,
  })
}

function compareObservedReturnPair(sides, profile) {
  assert.deepEqual(
    sides.map(({ report }) => report.engine),
    ['game', 'reforge'],
  )
  return compareReturnJourneys(sides.map((side) => observedReturnSide(side, profile)))
}

export function compareContinuousReturnToInn(sides) {
  return compareObservedReturnPair(sides, 'continuous')
}

export function compareDiagnosticReturnPair(sides) {
  return compareObservedReturnPair(sides, 'continuous-diagnostic')
}

export async function compareDiagnosticReturnToInn(gamePath, side) {
  const game = await readReturnToInn(gamePath, 'game')
  assert.equal(side.report.engine, 'reforge')
  return compareReturnJourneys([game, observedReturnSide(side, 'continuous-diagnostic')])
}

function verifySettlements(report, findings) {
  const { engine } = report
  for (const { entityId, status, screens, before, after } of report.encounters) {
    const { exp: beforeExp, hidden: wasHidden, ...prior } = before
    const { exp: afterExp, hidden, ...settled } = after
    if (
      status !== 'passed' ||
      !Array.isArray(screens) ||
      !screens.length ||
      screens.some((page) => typeof page !== 'string' || !page) ||
      new Set(screens).size !== screens.length ||
      !equal(before.party, engine === 'game' ? [0] : ['li-xiaoyao']) ||
      wasHidden !== false ||
      !Number.isSafeInteger(beforeExp) ||
      !Number.isSafeInteger(afterExp) ||
      hidden !== true ||
      !equal(prior, settled)
    )
      findings.push({ issue: 'incomplete-native-settlement', engine, entityId })
  }
}

function compareDialogueLayout(game, reforge) {
  const allReferenceInk = new Map()
  for (const { ink: index } of game.rows) {
    for (const [kind, value, ...position] of inkView(game.dialogueInk[index] ?? [])) {
      if (!allReferenceInk.has(kind)) allReferenceInk.set(kind, new Map())
      const entries = allReferenceInk.get(kind)
      const key = JSON.stringify([value, position])
      entries.set(key, { value, position })
    }
  }
  const layoutFindings = new Map()
  for (const { id, ink: index, world } of reforge.rows) {
    if (world?.scene !== 's014') continue
    for (const [kind, value, ...position] of inkView(reforge.dialogueInk[index] ?? [])) {
      const candidates = [...(allReferenceInk.get(kind)?.values() ?? [])]
      const exists = candidates.some(
        (expected) =>
          (kind === 'text' ? expected.value.startsWith(value) : expected.value === value) &&
          equal(expected.position, position),
      )
      if (!exists) {
        const key = JSON.stringify([kind, value, position])
        if (!layoutFindings.has(key))
          layoutFindings.set(key, {
            issue: 'different-drawn-dialogue-layout',
            frame: id,
            kind,
            value,
            position,
          })
      }
    }
  }
  return [...layoutFindings.values()]
}

async function compareReturnJourneys(sides) {
  const expected = await read(returnSources.commands)
  const commands = expected.segments[0].commands
  const hooks = await read(returnSources.objects)
  const groups = sourceDialogueGroups(commands, [
    { scene: 's014', first: 4267, last: 4284, initialSlot: 'top' },
  ])
  const locale = await read(returnSources.locale)
  const definitions = await Promise.all(returnSources.scenes.map(read))
  const autonomous = new Map(
    definitions.map(({ id, entities }) => [
      id,
      new Set(
        entities
          .filter(
            (e) => e.hostile || e.behaviors?.auto || e.pages?.some((page) => page.animation?.loop),
          )
          .map((e) => e.id),
      ),
    ]),
  )
  const recordings = []
  const findings = []
  const inspections = []
  for (const side of sides) {
    const { engine } = side.report
    const inspection = inspectReturnPresentation(
      side.presentation,
      groups,
      engine === 'game' ? {} : locale,
      autonomous,
    )
    findings.push(...inspection.findings.map((finding) => ({ engine, ...finding })))
    verifySettlements(side.report, findings)
    const actual = side.report.encounters.map(({ entityId, teamId, position, before, after }) => [
      entityId,
      teamId,
      position,
      after.exp - before.exp,
    ])
    if (!equal(actual, encounters))
      findings.push({ issue: 'wrong-native-encounter', engine, actual, expected: encounters })
    if (!equal(inspection.music, musicPath) || side.terminalMusic !== 8)
      findings.push({
        issue: 'wrong-continued-field-score',
        engine,
        tracks: inspection.music,
        terminal: side.terminalMusic,
      })
    const lake = verifyLakeMotion({
      trace: side.story,
      engine,
      authored: definitions.find(({ id }) => id === 's019'),
      commands,
      objects: hooks.eventObjects,
    })
    findings.push(...lake.findings)
    const counts = Object.fromEntries(
      RETURN_SCENES.map((scene) => [
        scene,
        inspection.rows.filter((row) => row.world?.scene === scene && row.painted).length,
      ]),
    )
    recordings.push({
      engine,
      moves: side.moves,
      actual,
      music: inspection.music,
      checks: side.report.checks,
      frames: side.presentation.frames.length,
      counts,
      lake: lake.proof,
      ferryFade: inspection.ferryFade,
      reveals: inspection.visible.map(({ cast: _cast, ...row }) => row),
      originals: side.originals,
      cues: inspection.cues.map(({ frames: _frames, ...row }) => row),
    })
    inspections.push(inspection)
  }

  const [game, reforge] = inspections
  const village = compareVillageAutomaticPaint(game, reforge, sides, autonomous.get('s004'))
  findings.push(
    ...checkStaticCast(game, reforge, 'game', autonomous),
    ...checkStaticCast(reforge, game, 'reforge', autonomous),
  )
  for (const [i, expected] of game.visible.entries()) {
    const { scene, camera, ambience, cast, party } = expected
    const observed = reforge.visible[i]
    if (
      !equal(
        { scene, camera, ambience, cast, party },
        Object.fromEntries(
          ['scene', 'camera', 'ambience', 'cast', 'party'].map((field) => [field, observed[field]]),
        ),
      )
    )
      findings.push({ issue: 'different-first-visible-scene', game: expected, reforge: observed })
  }

  findings.push(...compareDialogueLayout(game, reforge))
  for (const [key, frames] of game.moves) {
    if (!reforge.moves.has(key))
      findings.push({ issue: 'missing-reforge-world-footpoint-paint', key, frame: frames[0].id })
  }
  for (const [key, frames] of reforge.moves) {
    if (!game.moves.has(key))
      findings.push({ issue: 'missing-game-world-footpoint-paint', key, frame: frames[0].id })
  }
  findings.push(...village.findings)
  return {
    status: findings.length ? 'rework' : 'passed',
    recordings,
    villageAutomaticPaint: village.proof,
    findings,
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const [game, reforge, out] = process.argv.slice(2)
  assert(game && reforge && out, 'expected Game report, Reforge report, and comparison output')
  const result = await compareReturnToInn(resolve(game), resolve(reforge))
  await writeFile(resolve(out), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx' })
  console.log(`[012 comparison] ${result.status}: ${result.findings.length} findings`)
  if (result.status !== 'passed') process.exitCode = 1
}
