import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { HILLSIDE_LEAD_BEATS } from './mountain-temple-route.mjs'

const directions = ['down', 'left', 'up', 'right']
const spriteNumber = (asset) =>
  typeof asset === 'string' ? Number(asset.split('.').at(-1)) : asset
const worldPoint = (engine, position) => {
  const [col, row] = position
  return engine === 'game' ? position : [16 * (col - row), 8 * (col + row)]
}

export function verifyChaseDraws(engine, draws, trace, originalActors) {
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

export function hillsidePaints(presentation, renders, engine) {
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

export function hillsideMoves(side) {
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
