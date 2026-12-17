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
import {
  HILLSIDE_LEAD_BEATS,
  TEMPLE_END,
  TEMPLE_FRESH,
  TEMPLE_ROUTE,
  TEMPLE_SCENES,
} from './mountain-temple-route.mjs'
import { compareStoryWorldResources } from './story-world-draw-resources.mjs'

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

// The first insect call is mandatory eight ticks after entering s006.
// Later repetitions depend on random branches, including an unbounded wait.
// Bind the entire visit to the exit contact before counting any pre-input audio.
function checkGameHillsideAudio(causes, commands, contact) {
  const calls = new Map()
  let previous
  let firstTick
  for (const row of causes) {
    if (row.actor !== 168) continue
    if (row.phase === 'command') {
      assert.equal(row.channel, 'auto')
      assert.deepEqual(row.command, commands[row.ip])
      calls.set(row.autoCallId, row)
    }
    if (row.phase !== 'auto-step') continue
    const command = calls.get(row.autoCallId)
    assert(
      command && command.occurrence.id === row.occurrence.id && command.tick === row.tick,
      'missing original hillside ambient command',
    )
    calls.delete(row.autoCallId)
    if (previous) {
      assert.equal(row.tick, previous.tick + 1, 'hillside ambient tick gap')
      assert.deepEqual(row.before, previous.after, 'hillside ambient cursor drift')
    } else {
      assert.deepEqual([row.before.ip, row.before.idle], [38641, 0])
      firstTick = row.tick
    }
    if (row.tick === firstTick + 8) assert.equal(command.ip, 38642)
    previous = row
  }
  assert.equal(calls.size, 0)
  assert.equal(previous?.tick, contact, 'hillside ambient sequence ended before contact')
}

function checkReforgeHillsideAudio(causes, contact) {
  const starts = causes.filter((row) => row.phase === 'run-started' && row.self?.entity === 'e168')
  assert.equal(starts.length, 1, 'expected one automatic hillside audio run')
  const [start] = starts
  const track = causes.filter((row) => row.runId === start.runId)
  const played = track.filter(
    (row) => row.phase === 'leaf-completed' && leaf(row)?.kind === 'playSound',
  )
  const requested = track.filter(
    (row) => row.phase === 'command' && leaf(row)?.kind === 'playSound',
  )
  assert(requested.length && requested.length === played.length, 'missing hillside audio receipt')
  for (const [i, row] of requested.entries()) {
    assert.deepEqual(row.occurrence, played[i].occurrence)
    assert(row.atMs <= played[i].atMs)
  }
  assert.equal(leaf(played[0]).asset, 'sound.pal.066')
  const waits = track.filter((row) => row.phase === 'wait-start')
  const ended = new Map(
    track.filter((row) => row.phase === 'wait-end').map((row) => [row.waitId, row]),
  )
  assert.equal(waits[0]?.ms, 800)
  assert.equal(waits[0].tick, start.tick)
  assert.equal(ended.get(waits[0].waitId)?.clock.now, played[0].clock.now)
  for (const [index, wait] of waits.entries()) {
    assert.deepEqual(
      [wait.lifecycle.sceneSession, wait.activityId, wait.runnerId],
      [start.author.sceneSession, start.activityId, start.runnerId],
    )
    const end = ended.get(wait.waitId)
    const next = waits[index + 1]
    assert(end && end.occurrence.id === wait.occurrence.id, 'unbound hillside wait')
    if (end.reason === 'deadline') {
      assert(end.clock.now >= wait.deadline)
      if (next) assert.equal(end.clock.now, next.clock.now, 'hillside audio lost a wait')
      else {
        const gate = track.find(
          (row) => row.phase === 'gate-wait' && row.tick >= contact && row.atMs >= end.atMs,
        )
        assert(
          gate &&
            track.some(
              (row) =>
                row.phase === 'gate-rejected' &&
                row.aborted &&
                row.gateId === gate.gateId &&
                row.atMs >= gate.atMs,
            ),
          'hillside audio stopped before exit',
        )
      }
    } else {
      assert(!next && end.reason === 'abort' && end.tick >= contact)
      assert(
        track.some(
          (row) =>
            row.phase === 'wait-pause' &&
            row.waitId === wait.waitId &&
            row.tick >= contact &&
            row.atMs <= end.atMs,
        ),
        'hillside audio cancellation lacks its exit pause',
      )
    }
  }
  assert(
    causes.some(
      (row) =>
        row.phase === 'auto-aborted' &&
        row.entity === 'e168' &&
        row.aborted &&
        row.activationId === start.activityId &&
        row.sceneSession === start.author.sceneSession &&
        row.tick >= contact,
    ),
    'missing hillside exit cancellation',
  )
}

export function verifyTempleAmbient(
  engine,
  trace,
  commands,
  bounds,
  precedingTraces = [],
  contact,
) {
  const game = engine === 'game'
  const causes = [...precedingTraces, trace].flatMap((stage) => stage.causes)
  const connected = Number.isSafeInteger(contact)
  if (connected) {
    const bridge = precedingTraces.at(-1)
    assert.deepEqual([bridge?.from, bridge?.to], ['014', '015'])
    const hillside = causes.filter((row) => row.scene === 's006')
    if (game) checkGameHillsideAudio(hillside, commands, contact)
    else checkReforgeHillsideAudio(hillside, contact)
  }
  const ambientRuns = new Map(
    causes
      .filter((row) => row.phase === 'run-started' && row.author?.channel === 'auto')
      .map((row) => [row.runId, row]),
  )
  const endedRuns = new Map(
    causes.filter((row) => row.phase === 'run-ended').map((row) => [row.runId, row.atMs]),
  )
  const played = (connected ? causes : trace.causes).filter(
    ({ atMs, phase, command, ...row }) =>
      (atMs >= bounds.startAtMs || (connected && row.scene === 's006')) &&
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
      assert(caller, `missing native ambient caller in ${row.scene}`)
      assert.deepEqual(caller.self, { scene: row.scene, entity: `e${actor}` })
      assert.deepEqual(
        [caller.author.scene, caller.author.entity, caller.author.sceneSession],
        [row.scene, `e${actor}`, row.lifecycle.sceneSession],
      )
      assert.deepEqual([caller.activityId, caller.runnerId], [row.activityId, row.runnerId])
      assert(caller.atMs <= row.atMs && row.atMs <= (endedRuns.get(row.runId) ?? Infinity))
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
      ? [{ frame: row.id, world, render: renders[index], sample: presentation.pixels[row.pixels] }]
      : []
  })
}

function hillsideMoves(side) {
  const commits = new Map(
    side.trace.events
      .filter(({ kind, id, scene }) => kind === 'actor' && id === 'party' && scene === 's006')
      .map((event) => [event.order, event]),
  )
  return side.routeSteps.map((step) => {
    const commit = commits.get(step.order)
    return { ...step, tick: commit?.tick, visit: commit?.sceneVisit }
  })
}

function hillsideTurnInputs(trace, before, after) {
  const inputs = trace.inputs.filter(({ order }) => order > before.order && order < after.order)
  const [release, press] = inputs
  if (
    inputs.length === 2 &&
    !release.repeat &&
    !press.repeat &&
    release.type === 'keyup' &&
    release.key === before.key &&
    press.type === 'keydown' &&
    press.key === after.key &&
    press.seq === release.seq + 1
  )
    return { release, press }
}

function hillsidePaintWindow(side, before, after, tick) {
  const renders = side.trace.worldRenders.filter(
    (row) =>
      row.scene === 's006' &&
      row.sceneVisit === before.visit &&
      row.tick === tick &&
      row.order > before.order &&
      row.order < after.order,
  )
  const accepted = new Set(renders)
  const paints = side.paints.filter(({ render }) => accepted.has(render))
  if (renders.length && new Set(paints.map(({ render }) => render)).size === renders.length)
    return paints
}

export function verifyHillsideInputPause(game, reforge) {
  const left = hillsideMoves(game)
  const right = hillsideMoves(reforge)
  if (
    !left.length ||
    !equal(
      left.map(({ key, position }) => [key, position]),
      right.map(({ key, position }) => [key, position]),
    )
  )
    return
  let index
  for (let i = 1; i < left.length; i++) {
    const sourceTicks = left[i].tick - left[i - 1].tick
    const candidateTicks = right[i].tick - right[i - 1].tick
    if (sourceTicks === 1 && candidateTicks === 1) continue
    if (index !== undefined || sourceTicks !== 2 || candidateTicks !== 1) return
    index = i
  }
  if (index === undefined) return
  const before = left[index - 1]
  const after = left[index]
  const peerBefore = right[index - 1]
  const peerAfter = right[index]
  if (
    before.key === after.key ||
    before.visit !== after.visit ||
    peerBefore.visit !== peerAfter.visit
  )
    return
  const sourceInput = hillsideTurnInputs(game.trace, before, after)
  const peerInput = hillsideTurnInputs(reforge.trace, peerBefore, peerAfter)
  if (!sourceInput || !peerInput) return
  const tick = before.tick + 1
  const clocks = game.trace.causes.filter(
    (row) =>
      row.phase === 'clock' &&
      row.scene === 's006' &&
      row.sceneVisit === before.visit &&
      row.tick === tick &&
      row.clock?.frameId === tick,
  )
  const [clock] = clocks
  if (
    clocks.length !== 1 ||
    clock.order <= sourceInput.release.order ||
    clock.order >= sourceInput.press.order
  )
    return
  const held = new Set()
  for (const input of game.trace.inputs) {
    if (input.order >= clock.order) break
    if (!input.key?.startsWith('Arrow')) continue
    if (input.type === 'keydown') held.add(input.key)
    if (input.type === 'keyup') held.delete(input.key)
  }
  if (held.size) return
  const shifted = game.trace.events.some(
    (row) =>
      row.kind === 'actor' &&
      row.id === 'party' &&
      row.scene === 's006' &&
      row.sceneVisit === before.visit &&
      row.tick === tick &&
      row.before &&
      !equal(row.before.position, row.state.position),
  )
  if (shifted) return
  const preceding = hillsidePaintWindow(game, before, after, before.tick)?.at(-1)
  const paused = hillsidePaintWindow(game, before, after, tick)
  const peer = hillsidePaintWindow(reforge, peerBefore, peerAfter, peerBefore.tick)
  if (!preceding || !paused || !peer || !preceding.sample) return
  const camera = preceding.world.camera
  if (
    paused.some(({ sample }) => sample !== preceding.sample) ||
    [preceding, ...paused, ...peer].some(
      ({ world, render }) =>
        !equal(world.camera, camera) ||
        !equal([render.view.camera.x, render.view.camera.y], camera) ||
        !equal(world.cast.find(({ id }) => id === 'party')?.position, before.position),
    )
  )
    return
  return {
    routeStep: index,
    camera,
    game: {
      tick,
      clockOrder: clock.order,
      precedingFrame: preceding.frame,
      input: sourceInput,
      paints: paused,
    },
    reforge: { tick: peerBefore.tick, input: peerInput, paints: peer },
  }
}

function stationaryPauseEvidence(
  pause,
  steps,
  drawingAt,
  { engine, id, phase, group, period, atlas },
) {
  const witnesses = steps.filter(({ tick }) => tick === pause.tick)
  const [step] = witnesses
  if (witnesses.length !== 1) return
  const position = worldPoint(engine, step.state.position)
  const facing = directions.indexOf(step.state.facing)
  const frame = (phase(step.state) % period) + group * facing
  const sprite = atlas[frame]
  if (facing < 0 || !sprite) return
  const { width, height } = sprite
  const x = position[0] - Math.floor(width / 2)
  const y = position[1] + 7 - height
  const rect = [x, y, width, height]
  const draws = []
  for (const { frame: presentationFrame, world, render } of pause.paints) {
    const [cx, cy] = world.camera
    const draw = drawingAt(render.renderId)
    if (
      step.order >= render.order ||
      world.cast.some((actor) => actor.id === id) ||
      draw?.state.visible !== true ||
      draw.state.drawStatus !== 'not-drawn' ||
      !equal(worldPoint(engine, draw.state.position), position) ||
      draw.state.facing !== step.state.facing ||
      !equal(draw.state.geometry?.worldRect, rect) ||
      !(x + width <= cx || y + height <= cy || x >= cx + 320 || y >= cy + 200)
    )
      return
    draws.push({ frame: presentationFrame, renderId: render.renderId, actorDrawOrder: draw.order })
  }
  return { tick: pause.tick, step: step.order, spriteFrame: frame, rect, draws }
}

// Game increments frameNum in tickByMode before the dispatch observer samples
// the actors. Prove the cut is inside that prologue, before the first chase.
function gameDispatchEntry(trace, paint, logical, previous, caller) {
  const entry = logical[0]
  if (entry.tick !== paint.tick + 1 || entry.before !== null || !equal(previous.state, entry.state))
    return false
  const phases = [
    'auto-mode-dispatch',
    'auto-event-decision',
    'clock',
    'auto-explore-start',
    'auto-explore-triggered',
    'auto-owed',
    'auto-batch-start',
  ]
  const prefix = trace.causes.slice(0, phases.length)
  if (
    !phases.every((phase, i) => {
      const row = prefix[i]
      return (
        row?.phase === phase &&
        row.engine === 'game' &&
        row.scene === entry.scene &&
        row.sceneVisit === entry.sceneVisit &&
        row.tick === entry.tick &&
        row.clock?.frameId === (i < 2 ? paint.tick : entry.tick) &&
        row.order > (i ? prefix[i - 1].order : entry.order)
      )
    })
  )
    return false
  const batch = prefix.at(-1)
  const actor = Number(entry.id.slice(1))
  const step = logical.find((row) => row.source === 'commit:monsterChasePlayer')
  return (
    prefix[0].mode === 'explore' &&
    batch.commandsReady === true &&
    Number.isInteger(batch.batchId) &&
    batch.npcIds?.includes(actor) &&
    caller.batchId === batch.batchId &&
    caller.tick === entry.tick &&
    caller.order > batch.order &&
    step?.tick === entry.tick &&
    caller.order < step.order &&
    step.order < trace.worldRenders[0].order
  )
}

function carriedHillsidePose(id, logical, phase, { predecessor, bridge }, trace, caller) {
  const paint = bridge.worldRenders.at(-1) ?? predecessor.worldRenders.at(-1)
  const entry = logical[0]
  if (paint?.scene !== 's006' || entry?.source !== 'observe:causal') return
  const matches = (row) =>
    row.kind === 'actor' &&
    row.id === id &&
    row.scene === paint.scene &&
    row.sceneVisit === paint.sceneVisit &&
    row.order < paint.order
  const previous = bridge.events.findLast(matches) ?? predecessor.events.findLast(matches)
  const pose = (state) => [state.position, state.facing, state.visible, state.sprite, phase(state)]
  if (
    !previous ||
    previous.tick !== paint.tick ||
    (paint.tick !== entry.tick &&
      !(caller && gameDispatchEntry(trace, paint, logical, previous, caller))) ||
    !Number.isFinite(previous.atMs) ||
    !Number.isFinite(entry.atMs) ||
    previous.atMs > entry.atMs ||
    !equal(pose(previous.state), pose(entry.state))
  )
    return
  return entry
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
  history,
  pause,
  launch,
}) {
  const game = engine === 'game'
  const first = trace.worldRenders.find(({ scene }) => scene === 's006')
  assert(first, `${id}: missing hillside visit`)
  const { sceneVisit } = first
  const events = trace.events.filter(
    (event) => event.sceneVisit === sceneVisit && event.scene === 's006' && event.id === id,
  )
  const logical = events.filter(({ kind }) => kind === 'actor')
  const materialized = logical.find(
    ({ source }) => source === (game ? 'commit:scene-materialized' : 'commit:scene-ready'),
  )
  const phase = (state) => (game ? state?.frame : state?.frameDebug?.gait)
  const callers = game
    ? trace.causes.filter(
        (cause) =>
          cause.sceneVisit === sceneVisit &&
          cause.scene === 's006' &&
          cause.phase === 'command' &&
          cause.channel === 'auto' &&
          cause.actor === Number(id.slice(1)) &&
          cause.ip === expected.chase.ip &&
          equal(cause.command, expected.chase.command),
      )
    : []
  const initial =
    materialized ?? (history && carriedHillsidePose(id, logical, phase, history, trace, callers[0]))
  const group = expected.chase.group
  const period = group || atlas.length
  assert([0, 2].includes(group) && period > 1, `${id}: wrong original gait group`)
  assert(
    initial &&
      Number.isInteger(phase(initial.state)) &&
      (!materialized || phase(initial.state) === savedPhase) &&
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
  if (launch) {
    const firstKey = trace.inputs.find((row) => row.type === 'keydown')
    const ready = steps[HILLSIDE_LEAD_BEATS - 1]
    const moving = steps[HILLSIDE_LEAD_BEATS]
    assert(
      firstKey?.key === launch.key &&
        ready?.order < firstKey.order &&
        firstKey.order < moving?.order &&
        firstKey.order < launch.order &&
        ready.tick + 1 === launch.tick &&
        moving.tick === launch.tick,
      `${id}: hillside launch is detached from the first movement beat`,
    )
  }
  if (game) {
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
  const drawingAt = (id) => {
    const bodies = taps.filter((tap) => tap.renderId <= id && tap.throughRenderId >= id)
    return bodies.length === 1 ? bodies[0] : undefined
  }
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
    const body = drawingAt(render.renderId)?.state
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
  const pauseProof =
    pause &&
    stationaryPauseEvidence(pause, steps, drawingAt, {
      engine,
      id,
      phase,
      group,
      period,
      atlas,
    })
  return {
    advances: steps.length,
    phase: [phase(initial.state), previous],
    ...(pauseProof && { inputPause: pauseProof }),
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
