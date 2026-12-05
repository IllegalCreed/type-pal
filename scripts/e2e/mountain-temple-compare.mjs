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
import { readTemplePredecessor, verifyTempleRestore } from './mountain-temple-checkpoint.mjs'
import { inspectTemplePresentation } from './mountain-temple-presentation.mjs'
import { TEMPLE_END, TEMPLE_FRESH, TEMPLE_ROUTE, TEMPLE_SCENES } from './mountain-temple-route.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const cuts = [
  { id: 'temple-grounds', from: 's006', to: 's007', actor: 149, ip: 1639, transfer: 1640 },
  { id: 'inside-temple', from: 's007', to: 's011', actor: 170, ip: 2197, transfer: 2197 },
]
const leaf = (row) => row.occurrence?.command?.command
const directions = ['down', 'left', 'up', 'right']
const spriteNumber = (asset) =>
  typeof asset === 'string' ? Number(asset.split('.').at(-1)) : asset
const worldPoint = (engine, position) => {
  const [col, row] = position
  return engine === 'game' ? position : [16 * (col - row), 8 * (col + row)]
}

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
    return {
      ...cut,
      atMs: entry.atMs,
      tick: entry.tick,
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

function verifyAmbient(engine, trace, commands, bounds) {
  const game = engine === 'game'
  const ambientRuns = new Map(
    trace.causes
      .filter((row) => row.phase === 'run-started' && row.author?.channel === 'auto')
      .map((row) => [row.runId, row.author]),
  )
  const played = trace.causes.filter(
    ({ atMs, phase, command, ...row }) =>
      atMs >= bounds.startAtMs &&
      atMs <= bounds.endAtMs &&
      (game
        ? phase === 'command' && command?.opcode === 0x47
        : phase === 'leaf-completed' && leaf(row)?.kind === 'playSound'),
  )
  const sounds = played.map((row) => {
    const actor = { s006: 168, s007: 173 }[row.scene]
    assert(actor, 'unexpected environment audio source scene')
    const id = game ? row.command.operands[0] : Number(leaf(row).asset.split('.').at(-1))
    assert([66, 73].includes(id))
    if (game) {
      assert.equal(row.actor, actor)
      assert.deepEqual(row.command, commands[row.ip])
    } else {
      const caller = ambientRuns.get(row.runId)
      assert.deepEqual([caller?.scene, caller?.entity], [row.scene, `e${actor}`])
    }
    return { scene: row.scene, id, atMs: row.atMs }
  })
  for (const scene of ['s006', 's007'])
    assert(
      sounds.some((row) => row.scene === scene && row.id === 66),
      `no native insect audio in ${scene}`,
    )
  return sounds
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
    assert.deepEqual(position, {
      sceneId: 's011',
      pos: { col: 46, row: 3, height: 0 },
      facing: 'up',
    })
    assert.deepEqual(world.inventory, before.world.inventory)
    const actor = (payload) => [
      payload.world.script?.entityState?.s011?.e195,
      payload.world.script?.entityPos?.s011?.e195 ?? { col: 46, row: 0, height: 0 },
      payload.world.script?.behaviors?.entities?.s011?.e195,
    ]
    assert.deepEqual(actor(after), actor(before))
  }
}

function verifyChaseDraws(engine, draws, trace, originalActors) {
  const game = engine === 'game'
  const nativeCommit = game ? 'commit:monsterChasePlayer' : 'commit:meta.entity.pos'
  for (const [id, draw] of Object.entries(draws)) {
    const expected = originalActors.s006[id]
    const events = trace.events.filter(
      (row) =>
        row.scene === 's006' &&
        row.id === id &&
        row.source === nativeCommit &&
        !equal(row.before?.position, row.state.position),
    )
    const positions = [expected.start]
    for (const event of events) {
      const before = worldPoint(engine, event.before.position)
      const after = worldPoint(engine, event.state.position)
      if (expected.floating) {
        const [dx, dy] = after.map((axis, i) => Math.abs(axis - before[i]))
        assert.deepEqual(
          [dx, dy],
          [expected.speed * 2, expected.speed],
          `wrong chase stride for ${id}`,
        )
      }
      positions.push(after)
    }
    assert(
      draw.poses.every(({ position }) => positions.some((point) => equal(point, position))),
      `drawn positions detached from chase commits: ${id}`,
    )
    draw.moves = events.length
    draw.positions = new Set(draw.poses.map(({ position }) => JSON.stringify(position))).size
    draw.spriteFrames = [...new Set(draw.poses.map(({ frame }) => frame))]
    if (!game && events.length === 0 && !expected.chase) {
      const idle = (facing) => expected.framesPerDir * directions.indexOf(facing)
      assert(
        draw.poses.every(({ frame, facing }) => frame === idle(facing)),
        `wrong Reforge idle pose for ${id}`,
      )
    }
  }
}

function hillsidePaints(presentation, renders, engine) {
  const black = presentation.pixels.map((sample) =>
    Buffer.from(sample, 'base64').every((value) => value <= 7),
  )
  let index = -1
  return presentation.frames.flatMap((row) => {
    while (renders[index + 1]?.atMs <= row.atMs) index++
    const world = presentation.worlds[row.world]
    const { held, blackHold, paletteFade } = row.effects
    const fading = engine === 'game' ? paletteFade != null : paletteFade > 0
    return row.painted &&
      world?.scene === 's006' &&
      !held &&
      !blackHold &&
      !fading &&
      !black[row.pixels]
      ? [{ frame: row.id, world, render: renders[index] }]
      : []
  })
}

export function verifyStationaryChase({
  engine,
  id,
  trace,
  paints,
  expected,
  atlas,
  endTick,
  savedPhase,
}) {
  const game = engine === 'game'
  const first = trace.worldRenders.find(({ scene }) => scene === 's006')
  assert(first, `${id}: missing hillside visit`)
  const { sceneVisit } = first
  const events = trace.events.filter(
    (event) => event.sceneVisit === sceneVisit && event.scene === 's006' && event.id === id,
  )
  const logical = events.filter(({ kind }) => kind === 'actor')
  const initial = logical.find(
    ({ source }) => source === (game ? 'commit:scene-materialized' : 'commit:scene-ready'),
  )
  const phase = (state) => (game ? state?.frame : state?.frameDebug?.gait)
  const group = expected.chase.group
  const period = group || atlas.length
  assert([0, 2].includes(group) && period > 1, `${id}: wrong original gait group`)
  assert(
    initial &&
      Number.isInteger(phase(initial.state)) &&
      phase(initial.state) === savedPhase &&
      (game || initial.state.frameDebug.gaitOwner?.source === 'hostile'),
    `${id}: missing initial native gait`,
  )
  const steps = logical.filter(
    (event) =>
      event.order > initial.order &&
      (game
        ? event.source === 'commit:monsterChasePlayer'
        : phase(event.before) !== phase(event.state)),
  )
  assert(steps.length > 0, `${id}: missing stationary hostile advances`)
  if (game) {
    const callers = trace.causes.filter(
      (cause) =>
        cause.sceneVisit === sceneVisit &&
        cause.scene === 's006' &&
        cause.phase === 'command' &&
        cause.channel === 'auto' &&
        cause.actor === Number(id.slice(1)) &&
        cause.ip === expected.chase.ip &&
        equal(cause.command, expected.chase.command),
    )
    assert.equal(steps.length, callers.length, `${id}: original chase caller count`)
    assert(
      steps.every((step, i) => callers[i].tick === step.tick && callers[i].order < step.order),
      `${id}: gait advances detached from original chase callers`,
    )
  } else {
    assert.equal(steps.length, endTick - initial.tick, `${id}: missing active hostile tick`)
  }
  let previous = phase(initial.state)
  for (const [index, step] of steps.entries()) {
    const next = game ? (previous + 1) % period : previous + 1
    assert(
      phase(step.before) === previous &&
        phase(step.state) === next &&
        equal(worldPoint(engine, step.state.position), expected.start) &&
        equal(step.before.position, step.state.position) &&
        (game ||
          (step.tick === initial.tick + index + 1 &&
            step.state.frameDebug.gaitOwner?.source === 'hostile' &&
            step.state.frameDebug.lastMovedWorldTick === step.tick)),
      `${id}: detached stationary hostile step at order ${step.order}`,
    )
    previous = next
  }

  const taps = events.filter(({ kind }) => kind === 'actor-render')
  const resources = new Map(trace.resources.map((resource) => [resource.order, resource]))
  const culled = new Set()
  const clipped = new Set()
  let painted = 0
  let opaque = 0
  for (const { frame, world, render } of paints) {
    const pose = world.cast.find((actor) => actor.id === id)
    if (!pose && !game) continue
    const camera = world.camera
    assert(
      render?.scene === world.scene &&
        render.sceneVisit === sceneVisit &&
        equal([render.view.camera.x, render.view.camera.y], camera),
      `${id}: unbound hillside camera at frame ${frame}`,
    )
    const bodies = taps.filter(
      (tap) => tap.renderId <= render.renderId && tap.throughRenderId >= render.renderId,
    )
    const body = bodies.length === 1 ? bodies[0].state : null
    if (!pose) {
      const height = body?.geometry?.worldRect?.[3]
      if (
        body?.visible === true &&
        body.drawStatus === 'not-drawn' &&
        equal(body.position, expected.start) &&
        body.position[1] - camera[1] + 11 - height >= 200
      )
        culled.add(JSON.stringify(camera))
      continue
    }
    const state = logical.findLast(
      (event) => event.order < render.order || event.renderId === render.renderId,
    )?.state
    const facing = directions.indexOf(state?.facing)
    const index = (phase(state) % period) + group * facing
    const original = atlas[index]
    const resource = resources.get(pose.frameResourceId)
    const [x, y, width, height] = pose.rect
    assert(
      facing >= 0 &&
        index === pose.frame &&
        original &&
        (game || state.frameDebug.gaitOwner?.source === 'hostile') &&
        body?.visible === true &&
        body.drawStatus === 'drawn' &&
        equal(worldPoint(engine, body.position), pose.position) &&
        state.facing === pose.facing &&
        body.facing === pose.facing &&
        body.frame === pose.frame &&
        spriteNumber(pose.asset) === expected.sprite &&
        spriteNumber(body.resourceAssetId ?? body.assetId) === expected.sprite &&
        body.frameResourceId === pose.frameResourceId &&
        body.drawOrder === pose.drawOrder &&
        equal(body.geometry?.worldRect, pose.rect) &&
        equal([x, y], [pose.position[0] - Math.floor(width / 2), pose.position[1] + 7 - height]) &&
        equal([width, height], [resource?.width, resource?.height]) &&
        equal([width, height], [original.width, original.height]) &&
        equal(resource.pixels, [...original.pixels]) &&
        equal(resource.opaque, [...original.opaque]),
      `${id}: drawn sprite detached from its native gait or original resource at frame ${frame}`,
    )
    painted++
    const [cx, cy] = camera
    const inView = original.opaque.some(
      (value, offset) =>
        value !== 0 &&
        x + (offset % width) >= cx &&
        x + (offset % width) < cx + 320 &&
        y + Math.floor(offset / width) >= cy &&
        y + Math.floor(offset / width) < cy + 200,
    )
    if (inView) opaque++
    else clipped.add(JSON.stringify(camera))
  }
  return {
    advances: steps.length,
    phase: [phase(initial.state), previous],
    painted,
    opaque,
    clipped: [...clipped],
    culled: [...culled],
  }
}

export function canReviewHillsideCull(draw, proof) {
  return (
    draw.moves === 0 &&
    draw.gameCullMin >= 200 &&
    proof &&
    proof.reforge.painted === draw.frames &&
    proof.reforge.opaque === 0 &&
    proof.reforge.clipped.every((camera) => proof.game.culled.includes(camera))
  )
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
  verifyTerminal(engine, prior.payload, saved.value)
  assert(
    !fresh.value.causes.some((row) =>
      engine === 'game'
        ? row.channel === 'trigger' && row.actor === 195
        : row.phase === 'run-started' &&
          row.author?.channel === 'trigger' &&
          row.author.entity === 'e195',
    ),
  )
  assert.equal(report.route.legs.length, TEMPLE_ROUTE.length + 1)
  const route = [...TEMPLE_ROUTE, TEMPLE_FRESH].map((leg, i) =>
    verifyRoute(
      report.route.legs[i],
      leg,
      i === TEMPLE_ROUTE.length ? fresh.value : story.value,
      engine,
    ),
  )
  const storyRoute = route.slice(0, TEMPLE_ROUTE.length)
  const cutEntries = verifyCuts(engine, story.value, storyRoute, commands)
  const views = inspectTemplePresentation(presentation.value, {
    cuts: cutEntries,
    originalActors,
    nightTint,
    route: storyRoute,
  })
  verifyChaseDraws(engine, views.hillsideCast, story.value, originalActors)
  return {
    recording: {
      engine,
      profile: report.profile,
      revision: report.revision,
      sourceChanges,
      originals: [raw, ...prior.artifacts, ...originals].map(({ path, sha256, byteLength }) => ({
        path,
        sha256,
        byteLength,
      })),
      moves: route.map(({ steps }) => steps.map(({ key, grid }) => [key, grid])),
      sounds: verifyAmbient(engine, story.value, commands, report.storyBounds),
      ...views,
    },
    trace: story.value,
    paints: hillsidePaints(presentation.value, story.value.worldRenders, engine),
    endTick: cutEntries[0].tick,
    checkpoint: prior.payload,
  }
}

export async function compareMountainTemple(gamePath, reforgePath) {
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
  const sides = await Promise.all([
    readSide(resolve(gamePath), 'game', commands, originalActors, nightTint),
    readSide(resolve(reforgePath), 'reforge', commands, originalActors, nightTint),
  ])
  const [game, reforge] = sides.map(({ recording }) => recording)
  assert.equal(game.profile, reforge.profile)
  assert.equal(game.revision, reforge.revision)
  assert.deepEqual(game.moves, reforge.moves)
  const findings = [game, reforge].flatMap(({ engine, findings }) =>
    findings.map((row) => ({ engine, ...row })),
  )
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
          ({ recording, trace, paints, endTick, checkpoint }) => {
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
            })
          },
        )
        stationaryChase[id] = { game: gameProof, reforge: reforgeProof }
        match(`${id}-stationary-native-chase-count`, gameProof.advances, reforgeProof.advances)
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
  const sourceChanges = [...game.sourceChanges, ...reforge.sourceChanges]
  return {
    fragment: '015',
    kind: 'archived-recording-recomparison',
    status: findings.length || sourceChanges.length ? 'needs-review' : 'passed',
    boundary: TEMPLE_END,
    recordings: [game, reforge],
    comparison: { findings, reviewedDifferences, stationaryChase },
    sourceChanges,
  }
}
