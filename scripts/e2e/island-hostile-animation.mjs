import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { continuousGrid } from './continuous-route.mjs'

const distance = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))

// Reconstruct the pre-step claim independently from poses present before the cadence callback.
// The four source terrain enemies share the same range and continue their chase outside the camera.
export function islandChaseClocks(trace, engine, originals) {
  const actors = [...originals.keys()]
  const scene = 's015'
  const rows = [...trace.events, ...trace.causes]
    .filter((e) => e.scene === scene)
    .sort((a, b) => a.order - b.order)
  const states = new Map()
  const ticks = new Map(actors.map((id) => [id, []]))
  let control = false
  for (const e of rows) {
    if (e.kind === 'actor') states.set(e.id, e.state)
    if (e.kind === 'control') control = e.state
    if (engine === 'game') {
      if (e.phase !== 'command' || e.command?.opcode !== 0x4c) continue
      const id = `e${e.actor}`
      const source = originals.get(id)
      if (!source) continue
      assert.equal(e.command.label, source.chase.label)
      ticks.get(id).push(e)
    } else if (
      e.phase === 'cadence' &&
      e.after.tick === e.before.tick + 1 &&
      !e.frozen &&
      control
    ) {
      const live = actors.filter((id) => {
        const actor = states.get(id)
        return actor?.visible && !e.entityLifecycles?.[scene]?.[id]
      })
      const party = states.get('party').position
      if (live.some((id) => distance(states.get(id).position, party) < 1.5)) continue
      for (const id of live) ticks.get(id).push(e)
    }
  }
  return ticks
}

// The original frame register changes on each chase opcode, including a stationary tick.
// Replay the physical draws against that register, keeping each engine's native clock.
export function islandChaseAnimation(recording, original, clocks, strip) {
  const { report, trace } = recording
  const game = report.engine === 'game'
  const scene = 's015',
    id = original.id
  const actors = trace.events.filter((e) => e.scene === scene && e.id === id && e.kind === 'actor')
  const draws = trace.events.filter(
    (e) => e.scene === scene && e.id === id && e.kind === 'actor-render',
  )
  const worlds = trace.worldRenders.filter((e) => e.scene === scene)
  const submissions = new Map(draws.map((e) => [e.renderId, e]))
  const identities = new Map()
  const checkedDrawOrders = new Set()
  const issues = []
  let issueCount = 0,
    visibleFrames = 0,
    painted,
    paintedOrder,
    actorIndex = 0,
    count = 0
  const record = (world, field, expected, actual) => {
    if (same(expected, actual)) return
    issueCount++
    if (issues.length < 4)
      issues.push({ order: world.order, tick: world.tick, field, expected, actual })
  }
  const initial = actors[0]
  assert(initial && worlds.length && clocks.length > 0 && draws.length)
  record(
    initial,
    'materialized-position',
    original.start,
    continuousGrid(initial.state.position, report.engine),
  )
  record(initial, 'materialized-frame', original.currentFrame, initial.state.frame)
  if (game) {
    const outcomes = new Map(
      trace.causes
        .filter(
          (e) => e.phase === 'auto-step' && e.scene === scene && e.actor === Number(id.slice(1)),
        )
        .map((e) => [e.autoCallId, e]),
    )
    for (const [n, command] of clocks.entries()) {
      const outcome = outcomes.get(command.autoCallId)
      record(
        command,
        'source opcode result',
        (original.currentFrame + n + 1) % strip.length,
        outcome?.after.frame,
      )
      record(command, 'loaded frame count', strip.length, outcome?.after.autoFrames)
    }
  }
  for (const world of worlds) {
    const draw = submissions.get(world.renderId)
    if (draw) {
      painted = draw.state
      paintedOrder = draw.order
    }
    while (actorIndex + 1 < actors.length && actors[actorIndex + 1].order <= world.order)
      actorIndex++
    const state = actors[actorIndex].state
    while (count < clocks.length && clocks[count].order < world.order) count++
    if (!state.visible) continue
    const frame = (original.currentFrame + count) % strip.length
    if (game) record(world, 'native register', frame, state.frame)
    else record(world, 'native gait', original.currentFrame + count, state.frameDebug.gait ?? 0)
    const source = strip[frame]
    const [col, row] = continuousGrid(state.position, report.engine)
    const { camera, canvasSize, transform } = world.view
    const x = 16 * (col - row) - Math.floor(source.width / 2) - camera.x
    const y = 8 * (col + row) + 7 - source.height - camera.y
    if (
      x >= 0 &&
      y >= 0 &&
      x + source.width <= canvasSize[0] / transform[0] &&
      y + source.height <= canvasSize[1] / transform[3]
    )
      record(world, 'fully visible actor drawn', 'drawn', painted?.drawStatus)
    if (painted?.drawStatus !== 'drawn') continue
    visibleFrames++
    record(world, 'drawn-frame', frame, painted.frame)
    record(world, 'foot', state.position, painted.position)
    record(world, 'facing', state.facing, painted.facing)
    record(world, 'sprite', game ? original.sprite : `sprite-${original.sprite}`, painted.assetId)
    record(
      world,
      'RLE dimensions',
      [source.width, source.height],
      painted.geometry?.worldRect.slice(2),
    )
    const prior = identities.get(frame)
    if (prior !== undefined) record(world, 'frame resource', prior, painted.frameResourceId)
    else {
      identities.set(frame, painted.frameResourceId)
      const resource = trace.resources.find((e) => e.order === painted.frameResourceId)
      record(world, 'RLE pixels', true, same(resource?.pixels, Array.from(source.pixels)))
      record(world, 'RLE opacity', true, same(resource?.opaque, Array.from(source.opaque)))
    }
    checkedDrawOrders.add(paintedOrder)
  }
  record(initial, 'drawn phase count', strip.length, identities.size)
  record(initial, 'distinct resource count', strip.length, new Set(identities.values()).size)
  return {
    totalChaseTicks: clocks.length,
    visibleFrames,
    issueCount,
    issues,
    provedDrawOrders: issueCount === 0 ? [...checkedDrawOrders] : [],
  }
}
