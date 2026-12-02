import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual as equal } from 'node:util'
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
  const toPixels = (position) => {
    const [col, row] = position
    return game ? position : [16 * (col - row), 8 * (col + row)]
  }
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
      const before = toPixels(event.before.position)
      const after = toPixels(event.state.position)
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
    if (!game && events.length === 0) {
      // Idle poses are drawn from the canonical sprite layout, even if Game's old auto
      // opcode advances its gait counter when the enemy stays at the same footpoint.
      const idle = (facing) =>
        expected.framesPerDir * ['down', 'left', 'up', 'right'].indexOf(facing)
      assert(
        draw.poses.every(({ frame, facing }) => frame === idle(facing)),
        `wrong Reforge idle pose for ${id}`,
      )
    }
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
  const views = inspectTemplePresentation(presentation.value, {
    cuts: verifyCuts(engine, story.value, storyRoute, commands),
    originalActors,
    nightTint,
    route: storyRoute,
  })
  verifyChaseDraws(engine, views.hillsideCast, story.value, originalActors)
  return {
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
        eventObjects.map(({ id, spriteNum, x, y, autoLabel }) => {
          const chase = autoLabel && commands[Number(autoLabel.slice(2))]
          const layout = layouts.get(spriteNum)
          return [
            `e${id}`,
            {
              sprite: spriteNum,
              start: [x, y],
              ...(chase?.opcode === 0x4c && {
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
  const [game, reforge] = await Promise.all([
    readSide(resolve(gamePath), 'game', commands, originalActors, nightTint),
    readSide(resolve(reforgePath), 'reforge', commands, originalActors, nightTint),
  ])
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
  for (const id of new Set([
    ...Object.keys(game.hillsideCast),
    ...Object.keys(reforge.hillsideCast),
  ])) {
    const left = game.hillsideCast[id]
    const right = reforge.hillsideCast[id]
    if (!left || !right) {
      if (!left && right.moves === 0 && right.gameCullMin >= 200) {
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
          aspect: 'idle-sprite-frame',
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
    comparison: { findings, reviewedDifferences },
    sourceChanges,
  }
}
