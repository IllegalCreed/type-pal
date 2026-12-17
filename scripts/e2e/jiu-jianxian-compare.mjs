import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import {
  inspectTeachingPresentation,
  TEACHING_RANGES,
  TEACHING_SOUNDS,
  verifyTeachingPresentationParity,
} from './jiu-jianxian-presentation.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { sourceDialogueGroups } from './rendered-dialogue-comparison.mjs'
import { matchStoryCast } from './story-cast-binding.mjs'
import { assertStoryRecordingContexts, readLongStoryCheckpoint } from './story-checkpoint-input.mjs'
import { compareStoryWorldResources } from './story-world-draw-resources.mjs'

const scene = 's011'
const leaf = (row) => row.occurrence?.command?.command

function verifySave(engine, preserved, after) {
  if (engine === 'game') {
    const gs = after.gs,
      roles = gs.PlayerRolesRuntime
    const npc = gs.allEventObjects.find(({ id }) => id === 195)
    assert.deepEqual(
      [gs.wNumScene, gs.party.x, gs.party.y, gs.party.facing],
      [12, 672, 400, 'down'],
    )
    assert.deepEqual([npc.sState, npc.facing, npc.triggerMode], [0, 'down', 2])
    assert.equal(gs.nightPalette, false)
    assert.equal(gs.sceneOnEnterOverride[8], 2360)
    assert.equal(roles.rgwMagic.filter(([id]) => id === 345).length, 1)
    assert.equal(preserved.gs.PlayerRolesRuntime.rgwMagic.filter(([id]) => id === 345).length, 0)
    assert.equal(roles.rgwHP[0], roles.rgwMaxHP[0])
    assert.equal(roles.rgwMP[0], roles.rgwMaxMP[0])
    assert.deepEqual(gs.inventory, preserved.gs.inventory)
    for (const id of [114, 75, 168, 173]) {
      assert.equal(gs.allEventObjects.find((row) => row.id === id)?.sState, 0)
    }
  } else {
    const { world, position } = after
    const leader = world.party.find(({ id }) => id === 'li-xiaoyao')
    const behaviors = world.script.behaviors
    const { col, row, height } = position.pos ?? position
    assert.deepEqual(
      [position.sceneId, col, row, height, position.facing],
      [scene, 46, 4, 0, 'down'],
    )
    assert.equal(world.script.entityState[scene].e195, 0)
    assert.equal(world.ambience, 'day')
    assert.deepEqual(behaviors.scenes.s007.onEnter.selection, { kind: 'use', value: 'legacy-001' })
    assert.deepEqual(behaviors.entities.s011.e195.triggerActivation.value, {
      on: 'interact',
      range: 2,
    })
    assert.equal(world.learnedSkills['li-xiaoyao'].filter((id) => id === '345').length, 1)
    assert(!preserved.world.learnedSkills['li-xiaoyao'].includes('345'))
    assert.equal(leader.hp, leader.maxHP)
    assert.equal(leader.mp, leader.maxMP)
    assert.deepEqual(world.inventory, preserved.world.inventory)
    for (const [sceneId, id] of [
      ['s004', 'e114'],
      ['s003', 'e75'],
      ['s006', 'e168'],
      ['s007', 'e173'],
    ]) {
      assert.equal(world.script.entityState[sceneId]?.[id], 0)
    }
  }
}

function verifyCaller(engine, trace, fresh, commands, film) {
  const game = engine === 'game'
  const start = (row) =>
    game
      ? row.phase === 'command' && row.channel === 'trigger' && row.actor === 195 && row.ip === 2205
      : row.phase === 'run-started' &&
        row.author?.channel === 'trigger' &&
        row.author.entity === 'e195'
  const calls = trace.causes.filter(start)
  assert.equal(calls.length, 1, 'one native touch invocation')
  if (fresh) assert(!fresh.causes.some(start), 'completed teaching replayed after restoring')
  const entry = calls[0]
  assert.equal(entry.scene, scene)
  const primary = trace.causes.filter(({ runId }) => runId === entry.runId)
  assert(primary.every((row) => row.scene === scene))
  let sounds, music
  if (game) {
    const commandsRun = primary.filter(({ phase }) => phase === 'command')
    assert.deepEqual(
      [...new Set(commandsRun.map(({ ip }) => ip))],
      Array.from({ length: 155 }, (_, i) => 2205 + i),
    )
    for (const { command, ip } of commandsRun) assert.deepEqual(command, commands[ip])
    sounds = commandsRun
      .filter(({ command }) => command.opcode === 0x47)
      .map(({ command, atMs }) => ({ sound: command.operands[0], atMs }))
    music = commandsRun
      .filter(({ command }) => command.opcode === 0x43)
      .map(({ command }) => command.operands[0])
  } else {
    assert.equal(entry.stage, 'initial')
    assert.equal(entry.author.behavior, 'default')
    const commandsRun = primary.filter(({ phase }) => phase === 'leaf-completed')
    assert.deepEqual(leaf(commandsRun[0]), {
      kind: 'faceEntityToParty',
      target: { scene, entity: 'e195' },
    })
    assert.equal(commandsRun.filter((row) => leaf(row)?.kind === 'learnSkill').length, 1)
    const ranges = commandsRun.filter((row) => leaf(row)?.kind === 'playFrameAnimation')
    assert.deepEqual(
      ranges.map((row) => [leaf(row).startFrame, leaf(row).endFrame ?? 409]),
      TEACHING_RANGES,
    )
    sounds = commandsRun
      .filter((row) => leaf(row)?.kind === 'playSound')
      .map((row) => ({ sound: Number(leaf(row).asset.split('.').at(-1)), atMs: row.atMs }))
    music = commandsRun
      .filter((row) => ['playMusic', 'stopMusic'].includes(leaf(row)?.kind))
      .map((row) =>
        leaf(row).kind === 'stopMusic' ? 0 : Number(leaf(row).asset.split('.').at(-1)),
      )
    assert.equal(primary.filter(({ phase }) => phase === 'run-ended').length, 1)
  }
  assert.deepEqual(music, [0, 86])
  assert.deepEqual(
    sounds.map(({ sound }) => sound),
    TEACHING_SOUNDS,
  )
  for (const [index, { atMs }] of sounds.entries()) {
    assert(atMs >= film.segments[index].endAtMs)
    assert(atMs <= film.segments[index + 1].startAtMs)
  }
  return {
    scene: entry.scene,
    order: entry.order,
    atMs: entry.atMs,
    landing: entry.poses?.party?.state?.position,
    landingOrder: entry.poses?.party?.commitOrder,
    music,
    sounds,
  }
}

function verifyRoutes(report, story, fresh, engine, call) {
  assert.equal(report.route.legs.length, fresh ? 2 : 1)
  const route = report.route.legs.map((leg, index) => {
    const { inputPlan, replay, startOrder, endOrder } = leg
    const result = committedRouteReceipt({
      id: inputPlan.id,
      engine,
      trace: index ? fresh : story,
      startOrder,
      endOrder,
      scene,
      end: {
        scene: engine === 'game' ? 12 : scene,
        position: inputPlan.completion.position,
        ...(!index && (engine === 'game' ? { dialog: true } : { runtime: { dialogue: true } })),
      },
      ready: Boolean(index),
      inputCount: 1,
    })
    assert.deepEqual(result, replay)
    const expected = index
      ? { key: 'ArrowDown', start: [46, 4], end: [46, 5], mode: 'ready' }
      : { key: 'ArrowUp', start: [46, 3], end: [46, 2], mode: 'dialogue' }
    const [step] = result.steps
    assert.deepEqual(
      [
        step.key,
        continuousGrid(step.from, engine),
        continuousGrid(step.to, engine),
        result.completion.mode,
      ],
      [expected.key, expected.start, expected.end, expected.mode],
    )
    if (!index) {
      assert(call.order > step.order && call.atMs < report.pages[0].atMs)
      assert(call.landingOrder >= step.order && call.landingOrder < call.order)
      assert.deepEqual(call.landing, step.to)
    }
    return expected
  })
  assert.deepEqual(
    report.actions
      .filter(({ phase, kind }) => phase === 'teaching-pages' && kind === 'press')
      .map(({ key }) => key),
    Array.from({ length: 13 }, () => 'Enter'),
  )
  assert.deepEqual(
    report.endWorld,
    {
      scene,
      position: engine === 'game' ? [672, 400] : [46, 4, 0],
      facing: 'down',
      controlReturned: true,
    },
    'terminal endWorld does not match the teaching landing',
  )
  return route
}

async function readSide(path, engine, commands, groups, locale) {
  const directory = dirname(path)
  const originalReport = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = originalReport.value
  assert.deepEqual(
    [
      report.fragment,
      report.engine,
      report.case,
      report.status,
      report.route.status,
      report.checks.terminalSave,
      report.checks.terminalRestore,
    ],
    ['016', engine, 'story', 'passed', 'passed', 'passed', 'passed'],
  )
  assert.deepEqual(report.errors, [])
  assertStoryRecordingContexts(report)
  assertInputLedger(report.actions, { requireReceipts: true })
  const definition = report.dependencies.definition
  assert.deepEqual(
    [definition.entry, definition.traceConfig, definition.packageName],
    [
      'scripts/e2e/jiu-jianxian-teaching.mjs',
      `scripts/e2e/jiu-jianxian-teaching-${engine}.config.mts`,
      engine,
    ],
  )
  const current = await recordingDependencies(repoRoot, definition)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const sourceChanges = Object.entries(report.hashes).flatMap(([file, recorded]) =>
    current.hashes[file] === recorded ? [] : [{ file, recorded, current: current.hashes[file] }],
  )
  const prior = await readLongStoryCheckpoint(report.predecessor.report, engine, '015', scene)
  assert.deepEqual(prior.predecessor, report.predecessor)
  assert.equal(report.contextTraces.length, 2)
  const [presentation, film, terminal, storyTrace, freshTrace] = await Promise.all([
    ...[report.presentation, report.film, report.checkpoint].map((ref) =>
      readEvidenceArtifact(directory, ref),
    ),
    ...report.contextTraces.map((ref) => readLongEvidenceArtifact(directory, ref)),
  ])
  const raw = [presentation, film, terminal, storyTrace, freshTrace]
  assert(raw.every(({ binding }) => binding.status === 'verified'))
  const story = storyTrace.value,
    fresh = freshTrace.value
  assert.deepEqual(
    report.checks.predecessorRestore,
    verifyTempleRestore(engine, story, prior.payload),
  )
  assert.deepEqual(report.persistence, {
    ...verifyTempleRestore(engine, fresh, terminal.value),
    freshContext: true,
  })
  if (engine === 'game') {
    const captured = story.saveCaptures.at(-1)
    assert.equal(story.saveCompletions.at(-1).captureSeq, captured.seq)
    assertBoatGameSaveCapture(terminal.value, captured.payload)
  }
  return inspectTeachingJourney({
    path,
    report,
    engine,
    commands,
    groups,
    locale,
    story,
    fresh,
    prior: prior.payload,
    terminal: terminal.value,
    film: film.value,
    presentation: presentation.value,
    originals: [originalReport, ...prior.artifacts, ...raw],
    sourceChanges,
  })
}

// The film recorder observes every native paint. The page also commits
// dialogue, held frames and fades that do not advance the film.
function verifyPaintBindings(engine, story, presentation, film) {
  assert.equal(presentation.engine, engine)
  const drawn = matchStoryCast(story)
  let previous = -Infinity
  for (const paint of film.paints) {
    assert(Number.isFinite(paint.atMs) && paint.atMs > previous, 'non-increasing film clock')
    previous = paint.atMs
  }
  for (const frame of presentation.frames) {
    const cut = frame.effects.film
    if (cut) {
      const paint = film.paints[cut.frame]
      assert(
        paint && paint.frame === cut.frame && paint.asset === cut.asset,
        'unbound film asset or frame',
      )
    }
    if (frame.dialogue != null)
      assert(Array.isArray(presentation.dialogues[frame.dialogue]), 'missing dialogue entry')
    if (frame.ink != null) assert(Array.isArray(presentation.ink[frame.ink]), 'missing ink entry')
    if (!frame.painted) continue
    const world = presentation.worlds[frame.world]
    assert(world && world.scene === scene, 'missing painted temple world')
    for (const actor of world.cast)
      assert(drawn(frame.atMs, world.scene, actor), 'unbound teaching sprite resource')
  }
}

function inspectTeachingJourney({
  path,
  report,
  engine,
  commands,
  groups,
  locale,
  story,
  fresh,
  prior,
  terminal,
  film,
  presentation,
  originals,
  sourceChanges,
}) {
  verifySave(engine, prior, terminal)
  verifyPaintBindings(engine, story, presentation, film)
  const call = verifyCaller(engine, story, fresh, commands, film)
  const route = verifyRoutes(report, story, fresh, engine, call)
  return {
    engine,
    report: path,
    trace: story,
    profile: report.profile,
    revision: report.revision,
    sourceChanges,
    originals: originals.map(({ path, sha256, byteLength }) => ({ path, sha256, byteLength })),
    route,
    call,
    ...inspectTeachingPresentation(presentation, film, report, groups, locale),
  }
}

async function readTeachingSources() {
  const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))
  const [source, locale] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
  ])
  const { commands } = source.segments.find(({ name }) => name === 'all')
  const groups = sourceDialogueGroups(commands, [{ scene, first: 2205, last: 2309 }])
  assert.equal(groups.length, 13)
  return { commands, groups, locale }
}

export async function compareJiuJianxianTeaching(gamePath, reforgePath) {
  const { commands, groups, locale } = await readTeachingSources()
  const [game, reforge] = await Promise.all([
    readSide(resolve(gamePath), 'game', commands, groups, locale),
    readSide(resolve(reforgePath), 'reforge', commands, groups, locale),
  ])
  return compareTeachingJourneys(game, reforge)
}

function observedTeachingSide(
  { report, trace, predecessor, terminal, files, presentation, film },
  sources,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    ['016', profile, 'story', 'passed', 'passed'],
  )
  assertInputLedger(report.actions, { requireReceipts: true })
  return inspectTeachingJourney({
    path: files[0].path,
    report,
    engine: report.engine,
    ...sources,
    story: trace,
    prior: predecessor,
    terminal,
    presentation,
    film,
    originals: files,
    sourceChanges: [],
  })
}

export async function compareContinuousJiuJianxianTeaching(sides) {
  const sources = await readTeachingSources()
  const [game, reforge] = sides.map((side) => observedTeachingSide(side, sources, 'continuous'))
  return compareTeachingJourneys(game, reforge)
}

export async function compareDiagnosticJiuJianxianTeaching(gamePath, side) {
  const sources = await readTeachingSources()
  const { commands, groups, locale } = sources
  const game = await readSide(resolve(gamePath), 'game', commands, groups, locale)
  const reforge = observedTeachingSide(side, sources, 'continuous-diagnostic')
  assert.deepEqual([game.profile, reforge.engine], ['verify', 'reforge'])
  return compareTeachingJourneys(game, reforge, { storyProfile: true })
}

async function compareTeachingJourneys(game, reforge, { storyProfile = false } = {}) {
  if (!storyProfile) assert.equal(game.profile, reforge.profile)
  const parity = verifyTeachingPresentationParity(game, reforge)
  const resources = await compareStoryWorldResources(repoRoot, [game, reforge])
  const findings = [
    ...game.findings,
    ...reforge.findings,
    ...parity.findings,
    ...resources.findings,
  ]
  const recordings = [game, reforge].map(
    ({ trace: _trace, completeFilm: _samples, findings: _findings, ...row }) => row,
  )
  for (const side of recordings) {
    for (const { path, sha256: recorded } of side.originals)
      assert.equal(sha256(await readFile(path)), recorded, '016 raw file changed during comparison')
  }
  return {
    kind: 'archived-recording-recomparison',
    fragment: '016',
    status: findings.length ? 'needs-review' : 'passed',
    recordings,
    sourceChanges: recordings.flatMap(({ sourceChanges }) => sourceChanges),
    comparison: { parity, findings },
  }
}
