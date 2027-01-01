import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { standingInputFinding } from './standing-input-comparison.mjs'
import { asset, cameraAt } from './story-world-frames.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { changeRows, compact, renderPasses } from './suzhou-world-draws.mjs'
import { eavesAudio } from './yangzhou-eaves.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'
import { caseHandoff, mansionDay } from './yangzhou-mansion-compare.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'
import { pursuit } from './yangzhou-pursuit.mjs'
import { pursuitCamera, pursuitMotion } from './yangzhou-pursuit-motion.mjs'

// L14025 is a redraw with a 60 ms hold after fade-in. The next 100 ms
// world tick may carry the title, or it may already be on the first full
// paint. Bind both paints to the actual dispatch, before checking dialogue.
export function streetOpening(story, rows) {
  const first = rows.findIndex((q) => q.world?.scene === 's084' && q.lit && !q.fading)
  assert(first > 0 && rows[first - 1].effects.paletteFade === 'in')
  const calls = story.causes.filter((q) => q.phase === 'command' && q.ip >= 14025 && q.ip <= 14027)
  assert.deepEqual(
    calls.map((q) => q.ip),
    [14025, 14026, 14027],
  )
  const [redraw, style, title] = calls
  assert.deepEqual(
    [redraw.command.opcode, redraw.command.operands, style.command.arg0, title.command.text],
    [5, [0, 0, 0], 2, '李逍遥∶'],
  )
  assert.deepEqual([style.runId, title.runId, style.tick], [redraw.runId, redraw.runId, title.tick])
  const ink = [
    [{ slot: 'top', speaker: '李逍遥∶', portrait: 2, lines: [], portraitLayout: true }],
    [
      ['portrait', 2, 9, 10, 78, 91],
      ['title', '李逍遥∶', 80, 8],
    ],
  ]
  const pass = renderPasses(story)
  const full = pass(rows[first])
  assert.equal(full.tick - redraw.tick, 7)
  const delay = title.tick - full.tick
  assert(delay === 0 || delay === 1)
  if (delay) {
    assert(full.order < style.order)
    assert.deepEqual([rows[first].slots, rows[first].marks], [[], []])
  }
  const shown = rows[first + delay]
  const submitted = delay ? pass(shown) : full
  assert(submitted.order > title.order)
  assert.deepEqual(
    [submitted.tick, shown.world.scene, shown.world.camera, shown.slots, shown.marks],
    [title.tick, 's084', [928, 352], ...ink],
  )
  return delay ? [[], []] : ink
}
function climb(story, config, rows, scenes, ports) {
  const i = rows.findIndex((q) => q.world?.scene === 's086')
  assert(i > 0)
  const firstFullInk = (ip) => {
    assert.equal(ip, 13100)
    return config.game ? streetOpening(story, rows) : [[], []]
  }
  const { masked, fades } = caveTransfers(
    { ...config, firstFullInk },
    rows.slice(0, i),
    scenes.slice(0, -1),
    ports,
  )
  const last = rows[i - 1],
    next = rows[i]
  assert.equal(config.commands[12944].sceneId, 87)
  if (config.game && last.effects.held) {
    const q = rows[i - 2]
    assert(q.lit && !last.black && last.effects.paletteFade == null && last.atMs - q.atMs < 135)
    assert.deepEqual([last.world, last.pixels], [q.world, q.pixels])
    masked.add(last)
  }
  for (const row of [last, next]) {
    assert.deepEqual(row.world.camera, cameraAt([1536, 640]))
    assert.deepEqual(partyAt(row, [2]), [[1536, 640, 'left']])
  }
  assert(next.lit && !next.fading && next.atMs - last.atMs < 180)
  return { masked, fades }
}
export function scored(ctx, tracks) {
  // L15363 starts 81 directly. A separate stop is required only for
  // an authored silent interval (such as the pause on the roof).
  const expected = tracks
    .slice(1)
    .map((n, i) => (n ? ['music-start', n] : ['music-stop', tracks[i]]))
  const events = ctx.recording.events
    .filter((q) => q.kind.startsWith('music-'))
    .slice(-expected.length)
  const frames = changeRows(ctx.rows, (q) => asset(q.effects.music) ?? 0)
  assert.deepEqual(
    frames.map((q) => asset(q.effects.music) ?? 0),
    tracks,
  )
  assert.equal(events.length, expected.length)
  for (const [i, q] of frames.slice(1).entries())
    assert(Math.abs(q.atMs - events[i].atMs) < 110, `music shift ${q.id}`)
  return {
    track: tracks[0],
    musicChanges: expected,
    trackAt: (q, i) => (i ? tracks.at(-1) : tracks[frames.filter((t) => t.id <= q.id).length - 1]),
  }
}
function observe(ctx, source, views, actors, pages) {
  const { story, r } = ctx,
    game = r.engine === 'game'
  const start = r.route.legs.find((q) => q.phase === 'catch-up-with-yueru')
  assert.equal(standingInputFinding(start, story.inputs, r.standingInputs?.[start.phase], 2), null)
  const calls = interactiveRuns(story, game)
  assert.deepEqual(
    calls.map((c) => (game ? c.ip : c.author?.entity)),
    game ? [13099, 14024, 12943, 13868, 14223] : ['e1648', undefined, 'e1579', undefined, 'e1631'],
  )
  const kit = caseHandoff(
    ctx,
    ['li-xiaoyao'],
    ['lin-yueru', 'li-xiaoyao'],
    [
      ['s084', 1609, 1],
      ['s084', 1614, 0],
      ['s086', 1631, 0],
      ['s086', 1632, 0],
      ['s086', 1633, 0],
      ['s089', 1649, 2],
      ...Array.from({ length: 9 }, (_, i) => ['s089', 1650 + i, 0]),
    ],
  )
  const { shared, ...details } = pursuitMotion(ctx, source, views, actors, pages)
  const { emitted } = eavesAudio(ctx, source)
  const team = views[0].rooms
    .slice(0, 2)
    .map((room) => compact(room, ({ row }) => partyAt(row, [2])))
  if (ctx.fresh) team.push(compact(views[1].rooms[0], ({ row }) => partyAt(row, [7, 2])))
  return { shared: { kit, team, ...shared }, ...details, emitted }
}
export function inspectPursuit(ctx, source) {
  return inspectScene(ctx, source, {
    inputs: source.spec.visits.flatMap((v) =>
      Array(v.pages).fill([v.id, 'confirm the fully drawn story page']),
    ),
    lengths: [15, 56, 92, ...(ctx.fresh ? [1] : [])],
    contacts: [
      ['s089', 'e1648', [102, 53, 0]],
      ['s084', 'e1579', [94, -6, 0]],
      ['s086', 'e1631', [26, -4, 0]],
    ],
    ...scored(ctx, [54, 0, 11]),
    ports: [13099],
    transitions: (...args) => climb(ctx.story, ...args),
    active: changesFor(
      ctx,
      { e1631: [true, false], e1632: [false, true, false], e1633: [false, true, false] },
      (id) => (id === 'e1614' ? true : mansionDay(id)),
    ),
    special: observe,
  })
}
export async function comparePursuit(game, reforge) {
  const spec = { ...pursuit, cameraOk: pursuitCamera }
  return compareSide(
    game,
    reforge,
    await sideSource(
      spec,
      spec.visits.map((v) => [v.first, v.last, v.scene]),
    ),
    inspectPursuit,
  )
}
