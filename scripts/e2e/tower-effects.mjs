import assert from 'node:assert/strict'
import { beat, timedPath } from './capital-motion.mjs'
import { checkPresentationEffects } from './presentation-contract.mjs'
import { cameraAt, foot, hasInk } from './story-world-frames.mjs'
import { checkInteractiveWaits } from './suzhou-dialogue-ink.mjs'

// The engine keeps displaying the outgoing black frame while the incoming
// scene is being prepared. Verify the hidden displacement at the completed
// camera command and require an unbroken blackout until the second step.
function preparedStep({ story, rows }, pan, first) {
  const operations = story.causes.filter((q) => q.scene === 's164' && q.phase === 'command')
  const [arrival, snap, hold, move] = operations
  const cmd = (q) => q.occurrence.command.command
  assert.deepEqual(
    [arrival, snap, hold].map((q) => q.occurrence.path),
    [0, 1, 2].map((i) => ['initial', 'entry', 'prepare', i]),
  )
  assert.deepEqual(cmd(arrival), { kind: 'teleportParty', pos: { col: 152, row: 86, height: 0 } })
  const { to } = cmd(snap)
  assert.equal(cmd(snap).kind, 'cameraSnap')
  assert.equal(to.height, 0)
  assert.deepEqual(cameraAt(foot([to.col, to.row])), first)
  assert.deepEqual(cmd(hold), { kind: 'wait', ms: 100 })
  assert.deepEqual(operations.slice(3, 8).map(cmd), [
    { kind: 'cameraPan', dx: 0, dy: -16, frames: 99, startImmediately: true },
    { kind: 'wait', ms: 100 },
    { kind: 'cameraPan', dx: 0, dy: -8, frames: 20, startImmediately: true },
    { kind: 'wait', ms: 100 },
    { kind: 'cameraPan', dx: 0, dy: 4, frames: 40, startImmediately: true },
  ])
  const causes = story.causes.filter((q) => q.phase === 'clock' || q.runId === snap.runId)
  const completed = causes.filter(
    (q) => q.phase === 'leaf-completed' && q.order > snap.order && q.order < hold.order,
  )
  assert.deepEqual(completed.map(cmd), [cmd(snap)])
  assert.equal(checkInteractiveWaits({ causes }, [[hold, [1, 1, 1, 1, 1]]]), 5)
  assert(move.atMs >= hold.atMs && move.atMs <= pan[0].atMs)
  const held = rows.filter((q) => q.atMs >= hold.atMs && q.id < pan[0].id)
  assert(held.length && held.every((q) => q.black && q.effects.held && !hasInk(q)))
  assert(Math.abs(pan[0].atMs - hold.atMs - 100) < 90)
}

// The opening step is under black. At first light L22667 has already
// moved twice. A stationary reveal followed by all 160 steps is still wrong.
export function flightCameras(ctx) {
  const { rows, r } = ctx
  const pan = rows.filter((q) => q.world?.scene === 's164')
  const expected = []
  let y = 1792
  for (const [dy, n] of [
    [-16, 100],
    [-8, 20],
    [4, 40],
  ]) {
    for (let i = 0; i < n; i++) {
      y += dy
      expected.push([896, y])
    }
  }
  const first = pan.find((q) => q.lit)
  assert(first?.fading && pan[0].black)
  assert.deepEqual(first.world.camera, expected[1], 'tower camera at first light')
  const preparing = r.engine === 'reforge'
  if (preparing) preparedStep(ctx, pan, expected[0])
  const moves = timedPath(pan, (q) => q.world.camera, preparing ? expected.slice(1) : expected)
  // L22670 relocates the invisible flight sprite. L22672 clears the
  // scene one beat before the party reappears under the dissolve.
  const last = moves.at(-1)
  const waiting = pan.find((q) => q.id > last.id && q.cast.length)
  const landing = pan.find((q) => q.effects.dither != null)
  assert(waiting && landing && waiting.id < landing.id)
  beat([last, waiting, landing], 0, 2)
  for (const q of pan.filter((q) => q.id >= waiting.id && q.id < landing.id)) {
    assert.deepEqual(
      q.cast.map((a) => [a.id, a.asset, a.position, a.facing, a.frame]),
      [['party', 232, [1056, 304], 'down', 0]],
    )
  }
  const active = moves.filter((q) => q.fading && q.lit)
  assert(active.length >= 5 && active.length <= 7)
  for (const q of pan) {
    assert(!hasInk(q) && !q.effects.battle)
    if (q.world.camera[1] <= 1696 && q.id < moves.at(-1).id) assert.equal(q.cast.length, 0)
  }
  return new Map(pan.map((q) => [q.id, q.world.camera]))
}

// Recorder causes are emitted on phase *changes*. A 30 or 40 ms phase
// can span several refreshes. Bind every refresh to a distinct world pass
// and the deadline for its current step, including the untagged target.
export function towerRefreshes({ story, rows }, layers, durations) {
  assert.equal(checkPresentationEffects(story).status, 'proved')
  const draws = story.causes.filter(
    (c) => c.phase === 'presentation-draw' && c.presentation.step != null,
  )
  const groups = Array.from(Map.groupBy(draws, (c) => c.effectId).values())
  assert.equal(groups.length, layers.length)
  const index = new Map(rows.map((r) => [r.id, r]))
  const passes = new Map(story.worldRenders.map((e) => [e.causalFrame.frameId, e]))
  return groups.map((group, i) => {
    const first = group[0],
      base = first.clock.frameId,
      origin = first.presentation.startedAt
    const layer = layers[i],
      start = layer[0],
      last = layer.at(-1)
    const target = index.get(last.id + 1)
    const ms = durations[i]
    assert(target && target.effects.dither === null)
    assert.equal(target.pixels, last.backdrop, 'dissolve did not reach its target')
    assert.equal(target.pixels, target.backdrop)
    let count = 0
    for (const [n, q] of [...layer, target].entries()) {
      const prev = index.get(q.id - 1),
        pass = passes.get(base + n)
      const step = q.effects.dither ?? 72
      assert(q.painted && q.lit && !q.fading && !hasInk(q))
      assert.equal(q.id, start.id + n)
      assert.equal(q.world.scene, start.world.scene)
      assert.deepEqual(q.world.camera, start.world.camera)
      assert(pass && pass.atMs > prev.atMs && pass.atMs <= q.atMs)
      assert.equal(pass.renderId, passes.get(base).renderId + n)
      assert.equal(pass.scene, q.world.scene)
      assert.deepEqual([pass.view.camera.x, pass.view.camera.y], q.world.camera)
      assert(
        q.atMs >= origin + (ms * step) / 72 &&
          (step === 72 || pass.atMs < origin + (ms * (step + 1)) / 72),
        'dissolve step outside deadline',
      )
      if (n && step === prev.effects.dither) {
        assert.deepEqual([q.pixels, q.backdrop, q.cast], [prev.pixels, prev.backdrop, prev.cast])
        continue
      }
      const draw = group[count++]
      assert(draw && draw.atMs >= pass.atMs && draw.atMs <= q.atMs)
      assert.deepEqual(
        [draw.clock.frameId, draw.scene, draw.presentation.step, draw.presentation.ms],
        [base + n, q.world.scene, step, ms],
      )
    }
    assert.equal(count, group.length)
    return target
  })
}

const effects = {
  128: [22662, 22677],
  129: [23625, 23692],
  133: [23365, 23397, 23404, 23496],
  138: [23298, 23335],
  142: [23806],
}

export function towerDissolves(ctx, { spec, commands }) {
  const ips = effects[spec.main ?? spec.fragment] ?? []
  const game = ctx.r.engine === 'game'
  const groups = []
  for (const row of ctx.rows) {
    if (row.effects.battle || row.effects.dither == null) continue
    const prior = groups.at(-1)?.at(-1)
    if (!prior || prior.id + 1 !== row.id || row.effects.dither < prior.effects.dither)
      groups.push([])
    groups.at(-1).push(row)
  }
  assert.equal(groups.length, ips.length, 'world dissolve count')
  const durations = ips.map((ip) => {
    assert.equal(commands[ip].opcode, 115)
    return 720 * (1 + commands[ip].operands[0])
  })
  if (!ips.length) return []
  const ends = game ? groups.map((g) => g.at(-1)) : towerRefreshes(ctx, groups, durations)
  return groups.map((frames, i) => {
    const first = frames[0]
    const end = ends[i]
    const ip = ips[i]
    assert.equal(first.effects.dither, 0)
    if (game) assert(end.effects.dither >= 69 && end.effects.dither <= 72)
    for (const q of frames) {
      assert(q.lit && !hasInk(q) && !q.fading && q.world.scene === first.world.scene)
      if (game) assert.equal(q.effects.caller, ip)
    }
    const elapsed = end.atMs - first.atMs
    assert(Math.abs(elapsed - durations[i]) < 110, `dissolve L${ip} took ${elapsed}ms`)
    return { ip, first: first.id, last: end.id, elapsed }
  })
}
