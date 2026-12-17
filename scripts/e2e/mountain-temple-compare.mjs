import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual as equal } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { parsePalSpriteChunk } from '../../packages/shared/src/rle.ts'
import { assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { committedRouteReceipt } from './committed-route.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertDependencyClosure, recordingDependencies } from './evidence-dependencies.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { verifyTempleAmbient } from './mountain-temple-ambient.mjs'
import {
  canReviewHillsideCull,
  hillsideMoves,
  hillsidePaints,
  verifyChaseDraws,
  verifyHillsideInputPause,
  verifyStationaryChase,
} from './mountain-temple-chase.mjs'
import { readTemplePredecessor, verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { inspectTemplePresentation } from './mountain-temple-presentation.mjs'
import { TEMPLE_END, TEMPLE_FRESH, TEMPLE_ROUTE, TEMPLE_SCENES } from './mountain-temple-route.mjs'
import { compareStoryWorldResources } from './story-world-draw-resources.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const cuts = [
  { id: 'temple-grounds', from: 's006', to: 's007', actor: 149, ip: 1639, transfer: 1640 },
  { id: 'inside-temple', from: 's007', to: 's011', actor: 170, ip: 2197, transfer: 2197 },
]
const leaf = (row) => row.occurrence?.command?.command
function verifyCuts(engine, trace, route, commands) {
  const foreground =
    engine === 'game'
      ? trace.causes.filter((row) => row.phase === 'command' && row.channel === 'trigger')
      : trace.causes.filter(
          (row) => row.phase === 'run-started' && row.author?.channel === 'trigger',
        )
  const entries = cuts.map((cut, index) => {
    const { actor, from, to, ip, transfer } = cut
    const matches = foreground.filter(
      (row) =>
        row.scene === from &&
        (engine === 'game'
          ? row.ip === ip && row.actor === actor
          : row.author?.entity === `e${actor}` && row.author.behavior === 'default'),
    )
    assert.equal(matches.length, 1, cut.id)
    const [entry] = matches
    if (engine === 'game') {
      assert.deepEqual(entry.command, commands[ip])
      const load = trace.causes.find((row) => row.runId === entry.runId && row.ip === transfer)
      assert.deepEqual(load?.command, commands[transfer])
      assert.equal(load.command.sceneId, Number(to.slice(1)) + 1)
    } else {
      const load = trace.causes.filter(
        (row) =>
          row.runId === entry.runId &&
          row.phase === 'leaf-completed' &&
          leaf(row)?.kind === 'loadScene',
      )
      assert.deepEqual(
        load.map((row) => leaf(row).scene),
        [to],
      )
    }
    const leg = route[index]
    assert(entry.order > leg.lastOrder && entry.order < leg.endOrder)
    const landing = trace.events.find(({ order }) => order === leg.lastOrder)
    assert.deepEqual(
      [landing?.id, landing?.scene, landing?.sceneVisit],
      ['party', from, entry.sceneVisit],
    )
    assert(Number.isSafeInteger(landing.tick) && landing.tick <= entry.tick)
    return {
      ...cut,
      atMs: entry.atMs,
      tick: entry.tick,
      landingTick: landing.tick,
      trigger: leg.steps.at(-1).grid,
      arrival: TEMPLE_ROUTE[index].completion.position,
    }
  })
  assert(
    !foreground.some((row) =>
      engine === 'game' ? row.actor === 195 : row.author?.entity === 'e195',
    ),
  )
  assert(
    !trace.causes.some((row) =>
      engine === 'game'
        ? row.command?.op === 'startBattle' || row.command?.op === 'showDialog'
        : ['battle', 'dialog'].includes(leaf(row)?.kind) && row.phase === 'leaf-completed',
    ),
  )
  return entries
}

function verifyRoute(leg, expected, trace, engine) {
  const plan = fixedRoutePlan(engine, expected)
  assert.deepEqual(leg.inputPlan, plan)
  const { startOrder, endOrder, replay } = leg
  const result = committedRouteReceipt({
    id: plan.id,
    engine,
    trace,
    startOrder,
    endOrder,
    scene: expected.scene,
    end: {
      scene:
        engine === 'game'
          ? Number(expected.completion.scene.slice(1)) + 1
          : expected.completion.scene,
      position: plan.completion.position,
    },
    ready: true,
    inputCount: replay.steps.length,
  })
  assert.deepEqual(result, replay)
  assert.deepEqual(
    result.steps.map(({ order: _order, ...step }) => step),
    plan.steps,
  )
  const steps = result.steps.map(({ key, to, order }) => {
    const grid = continuousGrid(to, engine)
    const position = [16 * (grid[0] - grid[1]), 8 * (grid[0] + grid[1])]
    return { key, grid, position, order }
  })
  return { scene: expected.scene, lastOrder: steps.at(-1).order, endOrder, steps }
}

function verifyTerminal(engine, before, after) {
  if (engine === 'game') {
    const gs = after.gs
    const { nSpriteFramesAuto, ...actor } = gs.allEventObjects.find(({ id }) => id === 195)
    const { nSpriteFramesAuto: _unloaded, ...original } = before.gs.allEventObjects.find(
      ({ id }) => id === 195,
    )
    assert.deepEqual([gs.wNumScene, gs.party.x, gs.party.y, gs.party.facing], [12, 688, 392, 'up'])
    assert.deepEqual([actor.sState, actor.triggerLabel, actor.triggerMode], [2, 'L_2205', 6])
    assert.deepEqual(actor, original)
    assert.equal(nSpriteFramesAuto, 12)
    assert.deepEqual(gs.inventory, before.gs.inventory)
  } else {
    const { position, world } = after
    const { col, row, height } = position.pos ?? position
    assert.deepEqual(
      [position.sceneId, col, row, height, position.facing],
      ['s011', 46, 3, 0, 'up'],
    )
    assert.deepEqual(world.inventory, before.world.inventory)
    const actor = (payload) => [
      payload.world.script?.entityState?.s011?.e195,
      payload.world.script?.entityPos?.s011?.e195 ?? { col: 46, row: 0, height: 0 },
      payload.world.script?.behaviors?.entities?.s011?.e195,
    ]
    assert.deepEqual(actor(after), actor(before))
  }
}

async function readSide(path, engine, commands, originalActors, nightTint) {
  const directory = dirname(path)
  const raw = await readEvidenceArtifact(directory, { path: basename(path) })
  const report = raw.value
  assert.deepEqual(
    [report.engine, report.fragment, report.case, report.status, report.route.status],
    [engine, '015', 'story', 'passed', 'passed'],
  )
  assert.deepEqual(report.errors, [])
  assert.equal(report.checks.terminalSave, 'passed')
  assert.equal(report.checks.terminalRestore, 'passed')
  assert.equal(report.contexts.length, 2)
  for (const context of report.contexts)
    assert.deepEqual(context.initialDatabases, [], 'inherited browser database')
  assertInputLedger(report.actions, { requireReceipts: true })
  const def = report.dependencies.definition
  assert.equal(def.entry, 'scripts/e2e/mountain-temple.mjs')
  assert.equal(def.traceConfig, `scripts/e2e/mountain-temple-${engine}.config.mts`)
  assert.equal(def.packageName, engine)
  const current = await recordingDependencies(root, def)
  assertDependencyClosure(report.dependencies, current)
  assert.deepEqual(report.hashes, report.dependencies.hashes)
  const sourceChanges = Object.entries(report.hashes)
    .filter(([file, recorded]) => current.hashes[file] !== recorded)
    .map(([file, recorded]) => ({ engine, file, recorded, current: current.hashes[file] }))
  const prior = await readTemplePredecessor(engine, report.predecessor.report)
  assert.deepEqual(prior.predecessor, report.predecessor)
  assert.equal(report.contextTraces.length, 2)
  const [presentation, saved, story, fresh] = await Promise.all([
    readEvidenceArtifact(directory, report.presentation),
    readEvidenceArtifact(directory, report.checkpoint),
    ...report.contextTraces.map((ref) => readLongEvidenceArtifact(directory, ref)),
  ])
  const originals = [presentation, saved, story, fresh]
  assert(originals.every(({ binding }) => binding.status === 'verified'))
  assert.deepEqual(
    report.checks.predecessorRestore,
    verifyTempleRestore(engine, story.value, prior.payload),
  )
  assert.deepEqual(report.persistence, {
    ...verifyTempleRestore(engine, fresh.value, saved.value),
    freshContext: true,
  })
  if (engine === 'game') {
    const capture = story.value.saveCaptures.at(-1)
    assert.equal(story.value.saveCompletions.at(-1).captureSeq, capture.seq)
    assertBoatGameSaveCapture(saved.value, capture.payload)
  }
  assert(
    !fresh.value.causes.some((row) =>
      engine === 'game'
        ? row.channel === 'trigger' && row.actor === 195
        : row.phase === 'run-started' &&
          row.author?.channel === 'trigger' &&
          row.author.entity === 'e195',
    ),
  )
  return inspectTempleJourney({
    report,
    engine,
    commands,
    originalActors,
    nightTint,
    presentation: presentation.value,
    terminal: saved.value,
    predecessor: prior.payload,
    story: story.value,
    fresh: fresh.value,
    originals: [raw, ...prior.artifacts, ...originals],
    sourceChanges,
  })
}

function inspectTempleJourney({
  report,
  engine,
  commands,
  originalActors,
  nightTint,
  presentation,
  terminal,
  predecessor,
  story,
  fresh,
  precedingTraces,
  worldBridge,
  originals,
  sourceChanges,
}) {
  verifyTerminal(engine, predecessor, terminal)
  const [x, y] = TEMPLE_END.position
  assert.deepEqual(
    report.endWorld,
    {
      ...TEMPLE_END,
      position: engine === 'game' ? [terminal.gs.party.x, terminal.gs.party.y] : [x, y, 0],
      controlReturned: true,
    },
    'terminal summary differs from the temple save',
  )
  assert.equal(presentation.engine, engine)
  const expected = fresh ? [...TEMPLE_ROUTE, TEMPLE_FRESH] : TEMPLE_ROUTE
  assert.equal(report.route.legs.length, expected.length)
  const route = expected.map((leg, i) =>
    verifyRoute(report.route.legs[i], leg, leg === TEMPLE_FRESH ? fresh : story, engine),
  )
  const storyRoute = route.slice(0, TEMPLE_ROUTE.length)
  const cutEntries = verifyCuts(engine, story, storyRoute, commands)
  const views = inspectTemplePresentation(presentation, {
    cuts: cutEntries,
    trace: story,
    originalActors,
    nightTint,
    route: storyRoute,
  })
  verifyChaseDraws(engine, views.hillsideCast, story, originalActors)
  const prior = precedingTraces?.at(-1)
  assert(!worldBridge || prior, '015 world handoff lacks its preceding original')
  const ambientHistory = worldBridge ? [...precedingTraces, worldBridge] : precedingTraces
  return {
    recording: {
      engine,
      profile: report.profile,
      revision: report.revision,
      sourceChanges,
      originals: originals.map(({ path, sha256, byteLength }) => ({
        path,
        sha256,
        byteLength,
      })),
      moves: route.map(({ steps }) => steps.map(({ key, grid }) => [key, grid])),
      sounds: verifyTempleAmbient(
        engine,
        story,
        commands,
        report.storyBounds,
        ambientHistory,
        worldBridge && cutEntries[0].landingTick,
      ),
      ...views,
    },
    trace: story,
    paints: hillsidePaints(presentation, story.worldRenders, engine),
    routeSteps: storyRoute[0].steps,
    // The exit contact ends chase updates even when the trigger runner dispatches later.
    endTick: cutEntries[0].landingTick,
    checkpoint: predecessor,
    history: worldBridge && { predecessor: prior, bridge: worldBridge },
  }
}

async function readTempleSources() {
  const json = async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'))
  const [source, ambiences, sprites, ...sceneData] = await Promise.all([
    json('data/extracted/events/all.json'),
    json('projects/pal/content/ambiences.json'),
    json('projects/pal/content/sprites.json'),
    ...TEMPLE_SCENES.map((id) => json(`data/extracted/data/scene/${Number(id.slice(1))}.json`)),
  ])
  const { commands } = source.segments.find(({ name }) => name === 'all')
  const layouts = new Map(
    sprites.map(({ asset, layout }) => [Number(asset.split('.').at(-1)), layout]),
  )
  const originalActors = Object.fromEntries(
    sceneData.map(({ sceneId, eventObjects }) => [
      `s${String(sceneId).padStart(3, '0')}`,
      Object.fromEntries(
        eventObjects.map(({ id, spriteNum, x, y, autoLabel, nSpriteFrames }) => {
          const chase = autoLabel && commands[Number(autoLabel.slice(2))]
          const layout = layouts.get(spriteNum)
          return [
            `e${id}`,
            {
              sprite: spriteNum,
              start: [x, y],
              ...(chase?.opcode === 0x4c && {
                chase: { ip: Number(autoLabel.slice(2)), command: chase, group: nSpriteFrames },
                speed: chase.operands[1] || 4,
                floating: chase.operands[2] !== 0,
              }),
              framesPerDir: layout?.kind === 'directional' ? layout.framesPerDir : 0,
            },
          ]
        }),
      ),
    ]),
  )
  const nightTint = ambiences.find(({ id }) => id === 'night')?.tint
  assert(nightTint)
  return { commands, originalActors, nightTint }
}

export async function compareMountainTemple(gamePath, reforgePath) {
  const { commands, originalActors, nightTint } = await readTempleSources()
  const sides = await Promise.all([
    readSide(resolve(gamePath), 'game', commands, originalActors, nightTint),
    readSide(resolve(reforgePath), 'reforge', commands, originalActors, nightTint),
  ])
  return compareTempleJourneys(sides, originalActors)
}

function observedTempleSide(
  { report, trace, predecessor, terminal, files, presentation, precedingTraces, worldBridge },
  sources,
  profile,
) {
  assert.deepEqual(
    [report.fragment, report.profile, report.case, report.status, report.route.status],
    ['015', profile, 'story', 'passed', 'passed'],
  )
  assertInputLedger(report.actions, { requireReceipts: true })
  return inspectTempleJourney({
    report,
    engine: report.engine,
    ...sources,
    presentation,
    predecessor,
    terminal,
    story: trace,
    precedingTraces,
    worldBridge,
    originals: files,
    sourceChanges: [],
  })
}

export async function compareContinuousMountainTemple(sides) {
  const sources = await readTempleSources()
  const inspected = sides.map((side) => observedTempleSide(side, sources, 'continuous'))
  return compareTempleJourneys(inspected, sources.originalActors)
}

export async function compareDiagnosticMountainTemple(gamePath, side) {
  const sources = await readTempleSources()
  const { commands, originalActors, nightTint } = sources
  const game = await readSide(resolve(gamePath), 'game', commands, originalActors, nightTint)
  const reforge = observedTempleSide(side, sources, 'continuous-diagnostic')
  assert.deepEqual([game.recording.profile, reforge.recording.engine], ['verify', 'reforge'])
  return compareTempleJourneys([game, reforge], originalActors, { storyMoves: true })
}

async function compareTempleJourneys(sides, originalActors, { storyMoves = false } = {}) {
  const [game, reforge] = sides.map(({ recording }) => recording)
  assert.equal(game.revision, reforge.revision)
  if (storyMoves) assert.deepEqual(game.moves.slice(0, TEMPLE_ROUTE.length), reforge.moves)
  else {
    assert.equal(game.profile, reforge.profile)
    assert.deepEqual(game.moves, reforge.moves)
  }
  const findings = [game, reforge].flatMap(({ engine, findings }) =>
    findings.map((row) => ({ engine, ...row })),
  )
  const world = await compareStoryWorldResources(
    root,
    sides.map(({ recording, trace }) => ({ engine: recording.engine, trace })),
  )
  findings.push(...world.findings)
  const match = (issue, a, b) => {
    if (!equal(a, b)) findings.push({ issue, game: a, reforge: b })
  }
  match('first-hillside-cast', game.first.cast, reforge.first.cast)
  for (const [i, handoff] of game.handoffs.entries()) {
    const actual = reforge.handoffs[i].firstVisible
    match(`${handoff.id}-first-camera`, handoff.firstVisible?.camera, actual?.camera)
    match(`${handoff.id}-first-cast`, handoff.firstVisible?.cast, actual?.cast)
  }
  match('temple-actor-position-and-pose', game.temple, reforge.temple)
  match('end-before-jiu-jianxian', game.terminal.cast, reforge.terminal.cast)
  const reviewedDifferences = []
  const stationaryChase = {}
  const inputPause = verifyHillsideInputPause(...sides)
  const launches = sides.map((side) => side.history && hillsideMoves(side)[0])
  const pausedActors = ['e154', 'e156', 'e158']
  const atlases = new Map()
  for (const id of new Set([
    ...Object.keys(game.hillsideCast),
    ...Object.keys(reforge.hillsideCast),
  ])) {
    const left = game.hillsideCast[id]
    const right = reforge.hillsideCast[id]
    const expected = originalActors.s006[id]
    if (expected.chase && !(left?.moves || right?.moves)) {
      try {
        if (!atlases.has(expected.sprite)) {
          const file = resolve(root, `data/extracted/data/sprite/${expected.sprite}.rle`)
          atlases.set(expected.sprite, parsePalSpriteChunk(gunzipSync(await readFile(file))))
        }
        const [gameProof, reforgeProof] = sides.map(
          ({ recording, trace, paints, endTick, checkpoint, history }, index) => {
            const savedPhase =
              recording.engine === 'game'
                ? checkpoint.gs.allEventObjects.find((actor) => actor.id === Number(id.slice(1)))
                    ?.scriptedFrame
                : checkpoint.sceneRuntime?.s006?.entities?.[id]?.motion?.gait?.phase
            return verifyStationaryChase({
              engine: recording.engine,
              id,
              trace,
              paints,
              expected,
              atlas: atlases.get(expected.sprite),
              endTick,
              savedPhase,
              history,
              launch: launches[index],
              pause: inputPause?.[recording.engine],
            })
          },
        )
        stationaryChase[id] = { game: gameProof, reforge: reforgeProof }
      } catch (error) {
        findings.push({
          issue: 'unbound-stationary-hostile-gait-or-draw',
          actor: id,
          error: error.message,
        })
      }
    }
    if (!left || !right) {
      const proof = stationaryChase[id]
      if (!left && canReviewHillsideCull(right, proof)) {
        reviewedDifferences.push({
          actor: id,
          aspect: 'bottom-edge-culling',
          gameCullMin: right.gameCullMin,
        })
        continue
      }
      match(`${id}-visible-on-the-hillside`, !!left, !!right)
      continue
    }
    match(`${id}-takes-visible-chase-steps`, left.positions > 1, right.positions > 1)
    if (left.moves > 0 || right.moves > 0) {
      if (left.positions > 1 && (left.spriteFrames.length < 2 || right.spriteFrames.length < 2))
        findings.push({ issue: 'moving-enemy-uses-a-single-sprite-frame', actor: id })
    } else {
      match(
        `${id}-stationary-footpoint-and-facing`,
        [left.firstPose.position, left.firstPose.facing],
        [right.firstPose.position, right.firstPose.facing],
      )
      if (!equal(left.spriteFrames, right.spriteFrames))
        reviewedDifferences.push({
          actor: id,
          aspect: expected.chase ? 'stationary-hostile-gait-phase' : 'idle-sprite-frame',
          game: left.spriteFrames,
          reforge: right.spriteFrames,
        })
    }
  }
  const pauseProved =
    inputPause &&
    pausedActors.every((id) => {
      const proof = stationaryChase[id]
      return (
        proof?.game.inputPause &&
        proof.reforge.inputPause &&
        proof.game.advances === proof.reforge.advances + 1
      )
    })
  for (const [id, proof] of Object.entries(stationaryChase)) {
    if (!pauseProved || !pausedActors.includes(id))
      match(`${id}-stationary-native-chase-count`, proof.game.advances, proof.reforge.advances)
  }
  if (pauseProved) {
    reviewedDifferences.push({
      aspect: 'native-input-pause-with-stationary-actors-outside-the-viewport',
      actors: pausedActors,
      routeStep: inputPause.routeStep,
      camera: inputPause.camera,
      game: {
        clockOrder: inputPause.game.clockOrder,
        precedingFrame: inputPause.game.precedingFrame,
        ...inputPause.game.input,
      },
      reforge: inputPause.reforge.input,
    })
  }
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  return {
    fragment: '015',
    kind: 'archived-recording-recomparison',
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    boundary: TEMPLE_END,
    recordings: [game, reforge],
    comparison: { findings, reviewedDifferences, stationaryChase, worldResources: world.proofs },
    sourceChanges,
  }
}
