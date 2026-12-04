import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { isDeepStrictEqual as equal } from 'node:util'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot } from './browser-journey.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import {
  inspectNightExitPresentation,
  nightExitDialogueGroups,
} from './night-exit-presentation.mjs'
import { NIGHT_CASES } from './night-exit-route.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

const removeSpacing = (text) => text.replace(/\s/gu, '')
const originalScene = (name) => Number(name.slice(1)) + 1

function restore(trace, payload, engine) {
  assertErrandCollector(trace, '014')
  if (engine === 'reforge') return assertReforgeRestoreInput(trace, payload)
  assert.equal(trace.gameRestores.length, 1)
  assert.equal(trace.gameRestores[0].source, 'commit:loadGameFromSlot')
  return assertBoatGameRestore(payload, trace.gameRestores[0].payload)
}

function inputRoute(leg, spec, trace, game) {
  const engine = game ? 'game' : 'reforge'
  const plan = fixedRoutePlan(engine, spec)
  assert.deepEqual(leg.inputPlan, plan)
  const { startOrder, endOrder, replay } = leg
  assert(Number.isInteger(startOrder) && Number.isInteger(endOrder) && endOrder > startOrder)
  const completion = plan.completion
  const dialogue = completion.mode === 'dialogue'
  const end = {
    scene: game ? originalScene(completion.scene) : completion.scene,
    position: completion.position,
    ...(dialogue && (game ? { dialog: true } : { runtime: { dialogue: true } })),
  }
  const result = committedRouteReceipt({
    id: spec.id,
    engine,
    trace,
    startOrder,
    endOrder,
    scene: spec.scene,
    end,
    ready: !dialogue,
    inputCount: replay.steps.length,
  })
  assert.deepEqual(result, replay)
  assert.deepEqual(
    result.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  return result.steps.map(({ key, to }) => [key, continuousGrid(to, engine)])
}

const miaoActors = ['e59', 'e60', 'e61']
const saveFoot = (save, game) =>
  game
    ? continuousGrid([save.gs.party.x, save.gs.party.y], 'game')
    : [save.position.pos.col, save.position.pos.row]
function terminalState(before, after, mode, game) {
  const { scene, position } = NIGHT_CASES[mode].end
  const source = game ? before.gs : before.world
  const target = game ? after.gs : after.world
  assert.deepEqual(saveFoot(after, game), position)
  assert.deepEqual(target.inventory, source.inventory, 'inventory changed in a walking/story case')
  if (game) {
    assert.equal(after.gs.wNumScene, originalScene(scene))
    assert.equal(target.dwCash, source.dwCash)
    assert.equal(target.wNumMusic, 36)
    assert.equal(target.nightPalette, true)
    assert.deepEqual(target.partyMembers, source.partyMembers)
    if (mode === 'story')
      for (const id of [...miaoActors, 'e62'])
        assert.equal(target.allEventObjects.find((entity) => `e${entity.id}` === id).sState, 0)
  } else {
    assert.equal(after.position.sceneId, scene)
    assert.equal(target.money, source.money)
    assert.equal(target.ambience, 'night')
    assert.equal(target.audio.currentMusic, 'music.pal.036')
    assert.deepEqual(target.party, source.party)
    if (mode === 'story')
      for (const id of [...miaoActors, 'e62']) assert.equal(target.script.entityState.s003[id], 0)
  }
  const facing = game ? after.gs.party.facing : after.position.facing
  assert.equal(facing, 'left')
  return { scene, position, facing, music: 36, ambience: 'night' }
}

function gameAnchors(causes, mode, commands) {
  const sequence =
    mode === 'stairs'
      ? {
          bedroomDoor: [59, 3],
          downstairs: [35682, 47],
          aunt: [1810, 48],
          upstairs: [35655, 46],
        }
      : {
          cover: [94, 9],
          passageDown: [104, 9],
          lowerStair: [35691, 1],
          lowerRoomDoor: [251, 0],
          miao: [1838, 59],
          leaveInn: [1649, 44],
          hillside: [1631, 96],
          firstFieldScript: [20, null],
        }
  const executed = causes.filter(({ phase }) => phase === 'command')
  const anchors = Object.fromEntries(
    Object.entries(sequence).map(([name, [ip, actor]]) => {
      const command = executed.find(
        (row) => row.ip === ip && (actor === null || row.actor === actor),
      )
      assert(command, `Game missing native ${name}`)
      assert.deepEqual(command.command, commands[ip])
      return [name, command]
    }),
  )
  if (mode === 'stairs') {
    assert(executed.some(({ ip, runId }) => ip === 1827 && runId === anchors.aunt.runId))
    assert(!executed.some(({ ip }) => ip === 94 || ip === 1838))
  } else {
    const motion = [107, 110, 112, 115, 118, 121, 124, 126, 128].map((ip) => {
      const command = executed.find((e) => e.ip === ip && e.runId === anchors.passageDown.runId)
      assert(command && equal(command.command, commands[ip]), `missing source climb command ${ip}`)
      return command.order
    })
    assert(motion.every((order, index) => !index || order > motion[index - 1]))
    for (const [ip, actor] of [
      [1891, 59],
      [1894, 60],
      [1898, 61],
    ])
      assert(executed.some((row) => row.ip === ip && row.actor === actor))
    assert(!executed.some((row) => row.ip === 1810 && row.actor === 48))
  }
  return anchors
}

function reforgeAnchors(causes, mode) {
  const starts = causes.filter((row) => row.phase === 'run-started')
  const entry = (scene, entity, n = 0, behavior = 'default') => {
    const launches = starts.filter(
      ({ author }) =>
        author?.kind === 'entity-behavior' &&
        author.scene === scene &&
        author.entity === entity &&
        author.channel === 'trigger' &&
        author.behavior === behavior,
    )
    assert.equal(
      launches.length,
      entity === 'e9' ? 2 : 1,
      `incorrect ${scene}/${entity} trigger count`,
    )
    return launches[n]
  }
  if (mode === 'stairs') {
    const anchors = {
      bedroomDoor: entry('s001', 'e3'),
      downstairs: entry('s003', 'e47'),
      aunt: entry('s003', 'e48'),
      upstairs: entry('s003', 'e46'),
    }
    assert.equal(anchors.aunt.parentRunId, anchors.downstairs.runId)
    assert.equal(anchors.upstairs.parentRunId, anchors.aunt.runId)
    assert(
      !starts.some(
        ({ author }) => ['e9', 'e59'].includes(author?.entity) && author?.channel === 'trigger',
      ),
    )
    return anchors
  }
  const anchors = {
    cover: entry('s001', 'e9', 0, 'legacy-002'),
    passageDown: entry('s001', 'e9', 1, 'legacy-002'),
    lowerStair: entry('s001', 'e1'),
    lowerRoomDoor: entry('s001', 'e0'),
    miao: entry('s003', 'e59', 0, 'c8-ed1d621e396b'),
    leaveInn: entry('s003', 'e44'),
    hillside: entry('s004', 'e96'),
  }
  const leaf = (run, kind) =>
    causes
      .filter(
        (event) =>
          event.phase === 'leaf-completed' &&
          event.runId === run.runId &&
          event.occurrence?.command?.command?.kind === kind,
      )
      .map((row) => row.occurrence.command.command)
  assert.deepEqual(
    leaf(anchors.passageDown, 'playSound').map(({ asset }) => asset),
    ['sound.pal.045', 'sound.pal.093'],
  )
  assert.deepEqual(
    leaf(anchors.miao, 'setEntityState').map(({ target, state }) => [target.entity, state]),
    [
      ['e60', 0],
      ['e59', 0],
      ['e61', 0],
    ],
  )
  assert(
    !starts.some(
      ({ author }) =>
        author?.scene === 's003' &&
        (author.entity === 'e48' ||
          (author.channel === 'auto' && miaoActors.includes(author.entity))),
    ),
  )
  return anchors
}

async function side(path, engine, mode, commands, locale, nightTint) {
  const game = engine === 'game'
  const directory = dirname(path)
  const reportFile = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = reportFile.value
  const { route, fresh } = NIGHT_CASES[mode]
  assert.deepEqual(
    [report.status, report.fragment, report.engine, report.case],
    ['passed', '014', engine, mode],
  )
  assert.equal(report.route.status, 'passed')
  assert.equal(report.persistence.freshContext, true)
  assert.equal(report.checks.terminalSave, 'passed')
  assert.equal(report.checks.terminalRestore, 'passed')
  assert.deepEqual(report.errors, [])
  assertInputLedger(report.actions, { requireReceipts: true })
  const groups = nightExitDialogueGroups(commands, mode)
  assert.deepEqual(
    report.pages.map(({ scene, text }) => [scene, removeSpacing(text)]),
    groups.map(({ scene, rows }) => [scene, removeSpacing(rows.map(({ text }) => text).join(''))]),
  )
  assert.deepEqual(
    report.actions.filter(({ phase }) => phase === 'open-secret-passage').map(({ key }) => key),
    mode === 'story' ? ['Enter'] : [],
  )
  const def = report.dependencies.definition
  assert.equal(def.entry, 'scripts/e2e/night-exit.mjs')
  assert.equal(def.traceConfig, `scripts/e2e/night-exit-${engine}.config.mts`)
  assert.equal(def.packageName, engine)
  const current = await recordingDependencies(repoRoot, def)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, recorded]) => current.hashes[file] !== recorded)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  const prior = await readCheckpointInput(report.predecessor, engine, '013')
  assert.equal(prior.artifacts[0].sha256, report.predecessor.reportSha256)
  assert.equal(prior.artifacts[0].value.profile, 'verify')
  assert.equal(prior.artifacts[0].value.checks.terminalRestore, 'passed')
  assert.equal(report.contextTraces.length, 2)
  const [presentation, saved, runTrace, freshTrace] = await Promise.all([
    readEvidenceArtifact(directory, report.presentation),
    readEvidenceArtifact(directory, report.checkpoint),
    ...report.contextTraces.map((ref) => readLongEvidenceArtifact(directory, ref)),
  ])
  const originals = [presentation, saved, runTrace, freshTrace]
  assert(originals.every(({ binding }) => binding.status === 'verified'))
  assert.deepEqual(report.checks.predecessorRestore, restore(runTrace.value, prior.payload, engine))
  assert.deepEqual(report.persistence, {
    ...restore(freshTrace.value, saved.value, engine),
    freshContext: true,
  })
  if (game) {
    const capture = runTrace.value.saveCaptures.at(-1)
    assert.equal(runTrace.value.saveCompletions.at(-1).captureSeq, capture.seq)
    assertBoatGameSaveCapture(saved.value, capture.payload)
  }
  assert.equal(report.route.legs.length, route.length + 1)
  const moves = [...route, fresh].map((leg, index) =>
    inputRoute(
      report.route.legs[index],
      leg,
      index === route.length ? freshTrace.value : runTrace.value,
      game,
    ),
  )
  const terminal = terminalState(prior.payload, saved.value, mode, game)
  const anchors = game
    ? gameAnchors(runTrace.value.causes, mode, commands)
    : reforgeAnchors(runTrace.value.causes, mode)
  const orders = Object.values(anchors).map(({ order }) => order)
  assert(orders.every((order, i) => !i || order > orders[i - 1]))
  if (mode === 'story') {
    const leg = (id) => report.route.legs[route.findIndex((item) => item.id === id)]
    const stair = leg('lower-room-stair')
    const miaoStep = leg('meet-miao-leader').replay.steps.at(-1)
    anchors.lowerStairInput = runTrace.value.inputs.find(
      ({ order, type, key, repeat }) =>
        order > stair.startOrder &&
        order < stair.replay.steps[0].order &&
        type === 'keydown' &&
        key === 'ArrowRight' &&
        !repeat,
    )
    anchors.miaoLanding = runTrace.value.events.find(({ order }) => order === miaoStep.order)
    assert(anchors.lowerStairInput && anchors.miaoLanding)
    assert(anchors.lowerStairInput.order < anchors.lowerStair.order)
    assert(anchors.miaoLanding.order < anchors.miao.order)
  }
  const visuals = inspectNightExitPresentation(
    presentation.value,
    groups,
    locale,
    anchors,
    mode,
    nightTint,
  )
  return {
    engine,
    profile: report.profile,
    revision: report.revision,
    sourceChanges,
    originals: [reportFile, ...prior.artifacts, ...originals].map(
      ({ path, sha256, byteLength }) => ({ path, sha256, byteLength }),
    ),
    moves,
    terminal,
    anchors: Object.fromEntries(
      Object.entries(anchors).map(([name, { order, atMs, runId }]) => [
        name,
        { order, atMs, runId },
      ]),
    ),
    ...visuals,
  }
}

function compareScenery(game, reforge, clippedAtEdge) {
  const result = {}
  for (const [scene, positions] of Object.entries(reforge)) {
    const original = new Map(game[scene])
    const provenPoses = game[scene].flatMap(([, appearances]) => appearances.flat())
    result[scene] = positions
      .map(([position, appearances]) => {
        const cameraY = JSON.parse(position)[1] - 112
        const originalHere = original.get(position)?.flat() ?? []
        const views = []
        for (const appearance of appearances) {
          const visible = appearance.filter((pose) => {
            // The native Game cull uses its footpoint and sprite height before raster clipping.
            const gameTop = pose.position[1] - cameraY + 11 - pose.rect[3]
            const reforgeTop = pose.rect[1] - cameraY
            if (
              gameTop < 200 ||
              reforgeTop >= 200 ||
              originalHere.some(({ id }) => id === pose.id) ||
              !provenPoses.some((originalPose) => equal(originalPose, pose))
            )
              return true
            const edge = { scene, position: JSON.parse(position), pose, gameTop, reforgeTop }
            if (!clippedAtEdge.some((item) => equal(item, edge))) clippedAtEdge.push(edge)
            return false
          })
          if (!views.some((view) => equal(view, visible))) views.push(visible)
        }
        return [position, views]
      })
      .filter(([, views]) => views.some((view) => view.length))
  }
  return result
}

function movementTrack({ movements, beatOffsets }, id) {
  const poses = []
  const times = []
  for (const [index, cast] of movements.entries()) {
    const pose = cast.find((actor) => actor.id === id) ?? null
    if (poses.length && equal(poses.at(-1), pose)) continue
    poses.push(pose)
    if (index > 0) times.push(beatOffsets[index - 1])
  }
  return { poses, times }
}

function compareRows(game, reforge, findings, clippedAtEdge) {
  const match = (id, a, b) => {
    if (!equal(a, b)) findings.push({ issue: id, game: a, reforge: b })
  }
  const matchBeats = (id, a, b) => {
    // Each movement beat advances on the native 100 ms world clock.
    if (
      a.length !== b.length ||
      a.some((time, i) => time === null || b[i] === null || Math.abs(time - b[i]) > 100)
    )
      findings.push({ issue: `${id}-motion-cadence`, game: a, reforge: b })
  }
  for (const [i, cue] of game.cues.entries()) {
    const actual = reforge.cues[i]
    for (const field of ['layout', 'camera', 'cast'])
      match(`cue-${cue.id}-${field}`, cue[field], actual[field])
  }
  for (const [i, transition] of game.cuts.entries()) {
    const actual = reforge.cuts[i]
    match(
      `cut-${transition.id}-camera`,
      transition.firstVisible?.camera,
      actual.firstVisible?.camera,
    )
    match(`cut-${transition.id}-party`, transition.firstVisible?.party, actual.firstVisible?.party)
    match(`cut-${transition.id}-cast`, transition.cast, actual.cast)
  }
  const scenery = compareScenery(game.scenery, reforge.scenery, clippedAtEdge)
  match('static-cast-along-the-route', game.scenery, scenery)
  match('pre-interaction-miao-census', game.idleMiao, reforge.idleMiao)
  for (const [i, phase] of game.pacing.entries()) {
    for (const id of miaoActors) {
      const original = movementTrack(phase, id)
      const actual = movementTrack(reforge.pacing[i], id)
      match(`${phase.id}-${id}-poses`, original.poses, actual.poses)
      const from = original.times[0]
      const to = actual.times[0]
      // The original independent tracks can start in either order on adjacent 100 ms ticks.
      // Allow that one tick and a single 20 ms display interval. Compare every beat thereafter.
      if (!Number.isFinite(from) || !Number.isFinite(to) || Math.abs(from - to) > 120)
        findings.push({ issue: `${phase.id}-${id}-entry-beat`, game: from, reforge: to })
      matchBeats(
        `${phase.id}-${id}`,
        original.times.map((time) => time - from),
        actual.times.map((time) => time - to),
      )
    }
    const leader = movementTrack(reforge.pacing[i], 'e59').times[0]
    const guard = movementTrack(reforge.pacing[i], 'e61').times[0]
    if (Math.abs(leader - guard) > 20)
      findings.push({ issue: `${phase.id}-paired-entry-beat`, leader, guard })
  }
  for (const [i, phase] of game.motion.entries())
    matchBeats(phase.id, phase.beatOffsets, reforge.motion[i].beatOffsets)
  match('terminal-cast', game.terminal.cast, reforge.terminal.cast)
}

export async function compareNightExit(gamePath, reforgePath, mode) {
  assert(Object.hasOwn(NIGHT_CASES, mode))
  const read = async (path) => JSON.parse(await readFile(resolve(repoRoot, path), 'utf8'))
  const [source, locale, ambiences] = await Promise.all([
    read('data/extracted/events/all.json'),
    read('projects/pal/content/locale.json'),
    read('projects/pal/content/ambiences.json'),
  ])
  const { commands } = source.segments.find(({ name }) => name === 'all')
  const nightTint = ambiences.find(({ id }) => id === 'night')?.tint
  assert(nightTint)
  const game = await side(resolve(gamePath), 'game', mode, commands, locale, nightTint)
  const reforge = await side(resolve(reforgePath), 'reforge', mode, commands, locale, nightTint)
  assert.equal(game.profile, reforge.profile)
  assert.equal(game.revision, reforge.revision)
  assert.deepEqual(game.moves, reforge.moves)
  const findings = [game, reforge].flatMap(({ engine, findings }) =>
    findings.map((item) => ({ engine, ...item })),
  )
  const clippedAtEdge = []
  compareRows(game, reforge, findings, clippedAtEdge)
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  return {
    fragment: '014',
    case: mode,
    kind: 'archived-recording-recomparison',
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    recordings: [game, reforge],
    comparison: { findings, clippedAtEdge },
    sourceChanges,
  }
}
