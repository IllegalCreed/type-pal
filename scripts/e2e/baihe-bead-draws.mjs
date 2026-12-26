import assert from 'node:assert/strict'
import { cemeteryAmbience, restoredReveal } from './baihe-passage-draws.mjs'
import { inspectStoryDialogue } from './story-dialogue-paint.mjs'
import { asset, hasInk, sprite } from './story-world-frames.mjs'
import { caveBattles } from './suzhou-cave-returns.mjs'
import { caveStage, caveTransfers, explicitDissolves, exposure } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { sceneActors, windows } from './suzhou-world-draws.mjs'

const visits = ['s064', 's060', 's064', 's060']
const ports = [
  [11866, [544, 288]],
  [11873, [1408, 1488]],
  [11866, [544, 288]],
]
function ink(ctx, source) {
  const { r, rows, steps } = ctx
  const { commands, locale, groups } = source
  const issues = []
  assert.deepEqual(
    groups.map((q) => q.rows.map((z) => z.id)),
    [['dlg.4345', 'dlg.4346']],
  )
  const pages = inspectStoryDialogue(
    rows,
    r.pages,
    groups,
    commands,
    [steps.key],
    r.engine,
    locale,
    (kind, f) => issues.push([kind, f?.id]),
  )
  assert.deepEqual(issues, [])
  assert.equal(pages.length, 1)
  assert.equal(r.pages[0].sampledFrame, pages[0].frame)
  checkTyping(rows, groups, [steps.key], commands, r.engine === 'game', [])
  const lines = groups[0].rows.map((q) => q.text)
  assert.equal(r.pages[0].text, lines.join('\n'))
  const prompt = rows.find((q) => q.id === pages[0].frame)
  assert.deepEqual(
    prompt.marks,
    lines.map((line, i) => ['text', line, 80, 40 + 18 * i]),
  )
  assert.equal(prompt.dialogueWait, 'center')
  const first = rows.find((q) => q.atMs > steps.key.atMs)
  assert(!hasInk(first) && first.atMs < steps.menu[0][1].atMs)
  for (const row of rows.filter((q) => q.slots.length)) {
    assert.deepEqual(
      [row.world.scene, sprite(row).position, sprite(row).frame],
      ['s064', [608, 240], 0],
    )
    assert(!row.marks.some((q) => q[0] === 'cursor'))
  }
  return pages
}
function dissolve(ctx) {
  const { r, rows } = ctx
  const screen = rows.filter((q) => q.effects.dither != null)
  const head = screen[0],
    tail = r.engine === 'game' ? screen.at(-1) : explicitDissolves(ctx, [screen], 720)[0]
  assert(
    head && head.id + screen.length - 1 === screen.at(-1).id && head.atMs > r.jadeBead.swapped.atMs,
  )
  assert.equal(head.effects.dither, 0)
  if (r.engine === 'game') assert(tail.effects.dither >= 69 && tail.effects.dither <= 72)
  assert(Math.abs(tail.atMs - head.atMs - 720) < 85)
  for (const [n, f] of screen.entries()) {
    assert(f.lit && !f.fading && !f.backdropBlack && !hasInk(f))
    assert.deepEqual(
      [f.world.scene, sprite(f).position, sprite(f, 'e1220')],
      ['s064', [576, 256], undefined],
    )
    if (n) assert(f.effects.dither >= screen[n - 1].effects.dither)
    if (r.engine === 'game') assert.equal(f.effects.caller, 11988)
  }
  return { first: head.id, last: tail.id, elapsed: tail.atMs - head.atMs }
}
function stairLayer(commands) {
  const layers = new Map()
  let [x, y] = [1376, 1520]
  for (let i = 0; i < 4; i++) {
    const op = commands[12516 + 2 * i]
    const step = i % 2 ? 6 : 10
    assert.deepEqual([op.opcode, op.operands], [110, [step, 65536 - step, i + 1]])
    x += step
    y -= step
    layers.set([x, y].join(','), op.operands[2])
  }
  return (row) =>
    row.world.scene === 's060' ? (layers.get(sprite(row).position.join(',')) ?? 0) : 0
}
export function beadStage(ctx, source) {
  const { r, recording, story, rows, fresh, reloaded } = ctx
  const game = r.engine === 'game'
  const pages = ink(ctx, source)
  const vanish = dissolve(ctx)
  const config = { ...source, game, report: r, story, partyLayer: stairLayer(source.commands) }
  const sources = sceneActors(source.scenes)
  const { fights, hidden } = caveBattles(config, rows, recording.events, sources)
  const field = rows.filter((q) => q.lit || !hidden.has(q))
  const cuts = windows(
    field,
    visits.map((s) => [s, 'day']),
  )
  const { fades, masked } = caveTransfers(config, field, visits, ports)
  for (const q of field) {
    if (q.effects.dither === null) exposure(q, game)
    if (!masked.has(q) && !hidden.has(q))
      assert(q.lit && !q.fading && !q.backdropBlack, `blackout ${q.id}`)
    if (q.lit && !q.fading) assert.equal(asset(q.effects.music), q.world.scene === 's064' ? 60 : 78)
  }
  const alive = (id, row) =>
    id === 'e1220' ? row.id < vanish.first : id === 'e1222' ? row.id <= fights[0].before : undefined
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
    game ? config : { ...config, restoredReveal },
    story,
    parts,
    sources,
    alive,
  )
  const rooms = stage.rooms.map((a) => a.filter((q) => q.row.lit))
  const restored = fresh
    ? caveStage(config, fresh, windows(reloaded, [['s060', 'day']]), sources, alive).rooms
    : []
  for (const q of reloaded) {
    assert(q.lit && !q.fading && !q.backdropBlack && !hasInk(q))
    exposure(q, game)
    assert.equal(asset(q.effects.music), 78)
  }
  const { ambient, heard } = cemeteryAmbience(
    story,
    recording.events,
    game,
    fights,
    (id) => rows[id - rows[0].id].atMs,
  )
  return { pages, vanish, fades, heard, ambient, rooms, restored, config, sources, alive, fights }
}
