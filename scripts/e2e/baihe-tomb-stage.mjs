import assert from 'node:assert/strict'
import { restoredReveal } from './baihe-passage-draws.mjs'
import { asset, foot, hasInk, sprite } from './story-world-frames.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage, caveTransfers, exposure } from './suzhou-cave-stage.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'

export function stairsFrom(spec, commands) {
  const stairs = []
  for (const [i, [, ip]] of spec.gates.entries()) {
    if (commands[ip].opcode !== 4) continue
    const [label] = commands[ip].operands
    assert([36411, 12515].includes(label))
    const down = label === 36411,
      dir = down ? 0 : 2
    assert.deepEqual(commands[ip + 1].op, 'loadScene')
    const { scene, completion } = spec.route[i]
    const path = []
    let [a, b] = foot(spec.route[i].start)
    for (const [key, n] of spec.route[i].holds) {
      const sign = ['ArrowLeft', 'ArrowDown'].includes(key) ? -1 : 1
      a += sign * 16 * n
      b += (['ArrowUp', 'ArrowLeft'].includes(key) ? -1 : 1) * 8 * n
    }
    for (let j = 0; j < 4; j++) {
      const op = commands[label + 1 + 2 * j]
      const step = j % 2 ? 6 : 10,
        layer = down ? 0 : j + 1
      assert.deepEqual(
        [op.opcode, op.operands, commands[label + 2 + 2 * j].opcode],
        [110, down ? [65536 - step, step, layer] : [step, 65536 - step, layer], 9],
      )
      a += down ? -step : step
      b += down ? step : -step
      path.push({ pos: [a, b], dir, label, layer })
    }
    stairs.push({ i, ip: ip + 2, scene, path, arrival: completion.position })
  }
  return stairs
}
export function tombStage(ctx, source, spec) {
  const { r, recording, story, rows, fresh, reloaded } = ctx,
    game = r.engine === 'game'
  const stairs = stairsFrom(spec, source.commands)
  const visits = [...stairs.map((q) => q.scene), spec.terminal.scene]
  const ports = stairs.map((s) => [s.ip, s.path.at(-1).pos])
  const partyLayer = (row) =>
    stairs
      .find(
        (s) =>
          s.scene === row.world.scene &&
          s.path.some((p) => p.pos.join() === sprite(row).position.join()),
      )
      ?.path.find((p) => p.pos.join() === sprite(row).position.join())?.layer ?? 0
  const config = { ...source, game, report: r, story, partyLayer }
  const sources = sceneActors(source.scenes)
  const { fights, hidden } = caveBattles(config, rows, recording.events, sources)
  const field = rows.filter((q) => q.lit || !hidden.has(q))
  const cuts = windows(
    field,
    visits.map((s) => [s, 'day']),
  )
  const { fades, masked } = caveTransfers(config, field, visits, ports)
  for (const q of field) {
    exposure(q, game)
    assert(!hasInk(q))
    if (!masked.has(q) && !hidden.has(q))
      assert(q.lit && !q.fading && !q.backdropBlack, `blackout ${q.id}`)
    if (q.lit && !q.fading) assert.equal(asset(q.effects.music), 78)
  }
  const prior = suzhouEntry(story, game).payload
  const before = new Map(fights.map((f) => [f.id, f.before]))
  const starts = new Map()
  for (const [s, cast] of sources)
    for (const [id, a] of cast) {
      const live = game
        ? prior.gs.allEventObjects[a.id].sState > 0
        : prior.world.entityLifecycles[s]?.[id]?.phase !== 'despawned' &&
          (prior.world.script.entityState[s]?.[id] ?? a.sState) > 0
      starts.set(id, live)
    }
  const alive = (id, row) => starts.get(id) && row.id <= (before.get(id) ?? Infinity)
  const reset = (id) => starts.get(id) && !before.has(id)
  const parts = cuts.map((_, i) =>
    rows.filter(
      (f) =>
        f.painted &&
        !f.effects.battle &&
        f.world?.scene === visits[i] &&
        f.id > (cuts[i - 1]?.at(-1).id ?? -1) &&
        f.id < (cuts[i + 1]?.[0].id ?? Infinity),
    ),
  )
  const stage = caveStage(
    game
      ? config
      : {
          ...config,
          restoredReveal(t, pass) {
            return restoredReveal(t, pass, { ...spec.start, frame: 1 })
          },
        },
    story,
    parts,
    sources,
    alive,
  )
  const rooms = stage.rooms.map((a) => a.filter((q) => q.row.lit))
  const restored = fresh
    ? caveStage(config, fresh, windows(reloaded, [['s065', 'day']]), sources, reset).rooms
    : []
  for (const q of reloaded) {
    assert(q.lit && !q.fading && !q.backdropBlack)
    if (!spec.readback) assert(!hasInk(q))
    exposure(q, game)
    // The fresh dialogue uses auditWake's render-order check at the stopMusic boundary.
    if (!spec.readback) assert.equal(asset(q.effects.music), 78)
  }
  return { stairs, fades, rooms, restored, config, sources, alive, reset, fights }
}
