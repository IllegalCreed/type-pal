import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { forestAudio } from './miao-audio.mjs'
import { fruitMenu } from './miao-fruit-menu.mjs'
import { existing, solo } from './miao-home-compare.mjs'
import { arrivals, troop } from './miao-troop.mjs'
import { wildlife } from './miao-wildlife.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { checkProgram } from './shushan-pillar-script.mjs'
import { hasInk } from './story-world-frames.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { checkSlotInk } from './suzhou-dialogue-ink.mjs'
import { changeRows, compact, leader } from './suzhou-world-draws.mjs'
import { reforgeRun } from './yangzhou-command-path.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'
import { askKey } from './yangzhou-visits.mjs'

// L26025 has a 35 * 80/7 ms tail after typing. It never asks for a
// confirm. Retain the first blank slot, every glyph and the first clear.
function cry(ctx, src) {
  const { r, rows, story } = ctx
  const game = r.engine === 'game'
  const g = src.groups.at(-1)
  const [{ ip, id, text }] = g.rows
  assert.deepEqual(
    [ip, id, g.slot, src.commands[ip].text],
    [26025, 'dlg.9232', 'center', `${text}~35`],
  )
  const i = rows.findIndex((q) => q.id > r.pages.at(-1).readyFrame && q.slots[0]?.slot === 'center')
  assert(i > 0 && !hasInk(rows[i - 1]))
  let previous = '',
    full
  const start = rows[i]
  let j = i
  while (rows[j]?.slots.length) {
    const q = rows[j++]
    checkSlotInk(q, [g], game)
    assert(!q.dialogueWait && !q.marks.some((m) => m[0] === 'cursor'))
    const ink = q.slots[0].lines.join('')
    assert(ink.startsWith(previous))
    if (ink === text) full ??= q
    previous = ink
  }
  const stop = rows[j]
  assert(full && stop && !hasInk(stop))
  assert(
    !story.inputs.some((q) => q.type === 'keydown' && q.atMs >= start.atMs && q.atMs < stop.atMs),
  )
  const ms = stop.atMs - full.atMs
  if (game) {
    const before = story.causes.find((q) => q.phase === 'command' && q.ip === ip)
    const after = story.causes.find((q) => q.phase === 'command' && q.ip === ip + 1)
    assert.equal(after.tick - before.tick, 8)
    assert(Math.abs(ms - 600) < 100)
  } else assert(ms >= 380 && ms < 500)
  return {
    manual: [...rows.slice(0, i), ...rows.slice(j)],
    timed: { id, first: start.id, full: full.id, clear: stop.id, ms },
  }
}

function useFruit(ctx, src) {
  const { r, steps } = ctx
  const { spec } = src
  const { first, visits, actor } = spec
  const game = r.engine === 'game'
  const order = visits
    .slice(0, -1)
    .map((v, i) => [
      v.scene,
      v.owner,
      v.first,
      'default',
      ['initial', 'legacy-002', 'legacy-003'][i],
    ])
  if (game) order.push(['s192', null, 39757])
  const v = visits.at(-1)
  order.push([v.scene, v.owner, v.first, first ? 'c8-7e64ec2dc136' : 'c8-ace628880e93', 'main'])
  const runs = runOrder(ctx, order)
  for (const [i, row] of order.entries())
    if (!game)
      reforgeRun(
        ctx.story.causes.filter((q) => q.runId === runs[i].runId),
        src,
        row[0],
        actor,
        row[3],
        row[4],
        undefined,
        [3],
      )
    else if (row[1] !== null) checkProgram(ctx, src, [runs[i]], [row])
  const menu = fruitMenu(ctx, src, runs)
  const key = askKey(r.engine)
  assert.deepEqual(
    [...steps.delivered.keys()]
      .filter((a) => a.phase !== 'terminal-save')
      .map((a) => [a.phase, a.scene, a.key, a.reason]),
    visits.flatMap((q) => [
      ...(q === v
        ? menu.keys.map((k, i) => [
            q.id,
            q.scene,
            k,
            i + 1 === menu.keys.length
              ? `offer banana to ${actor}`
              : 'navigate to 291 in the native use panel',
          ])
        : [[q.id, q.scene, key, `ask ${actor}`]]),
      ...Array(q.pages).fill([q.id, q.scene, key, confirm]),
    ]),
  )
  return { menu, runs }
}

function departure(ctx, src, pages) {
  const { rows } = ctx
  const { actor } = src.spec
  const draw = (q) => q.cast.find((a) => a.id === actor)
  const pose = (q) => {
    const a = draw(q)
    const [[x, y, facing]] = partyAt(q, [2])
    assert.deepEqual([x, y], [704, 1280])
    if (!a) return [null, facing]
    assert.equal(a.facing, 'down')
    return [...a.position, a.frame, facing]
  }
  const first = rows.findIndex((q) => q.id === pages[0].frame)
  assert(first >= 0)
  const answer = rows.findIndex((q, i) => i > first && draw(q)?.frame === 1)
  assert(answer > first)
  const opening = rows.slice(first, answer)
  assert.equal(compact(opening, pose).length, 1)
  assert([0, 6, 7].includes(draw(opening[0]).frame))
  const path = changeRows(rows.slice(answer), pose)
  const exit = [9, 10, 9, 0, 9, 10, 9, 0]
  const expected = [
    ...[1, 0, 1, 0, 1, 0, 2, 9, 0].map((f) => [720, 1272, f, 'up']),
    ...exit.map((f, i) => [
      720 - (i + 1) * 16,
      1272 + (i + 1) * 8,
      f,
      i === 0 ? 'up' : i < 4 ? 'right' : 'down',
    ]),
    [null, 'down'],
  ]
  assert.deepEqual(path.map(pose), expected)
  for (const [i, q] of path.entries()) {
    if (i < 5 || i >= 9) assert(!hasInk(q), `gesture over old dialogue ${q.id}`)
    if (i < 5 || i === 8 || (i >= 9 && i < 17)) {
      const interval = i < 5 ? 200 : i === 8 ? 400 : 100
      assert(Math.abs(path[i + 1].atMs - q.atMs - interval) < 60, `gesture delay ${q.id}`)
    }
  }
  assert(Math.abs(path[17].atMs - path[9].atMs - 800) < 100)
  for (const [i, p] of pages.entries()) {
    const a = draw(rows.find((q) => q.id === p.frame))
    assert.equal(a.frame, [draw(opening[0]).frame, 0, 2, 2, 2][i])
  }
  assert(rows.every((q) => leader(q).asset === 2))
  return { path: expected, frames: path.map((q) => q.id) }
}
function review(ctx, src, views, _actors, pages, { menu }) {
  const prior = JSON.parse(ctx.original)
  const kit = solo(prior)
  assert.deepEqual(ctx.r.before, kit)
  assert.equal(kit.inventory[291], src.spec.first ? 2 : 1)
  if (!--kit.inventory[291]) delete kit.inventory[291]
  assert.deepEqual(ctx.r.after, kit)
  assert.deepEqual(solo(ctx.save), kit)
  assert.deepEqual(heroes(ctx.save, kit.party, [0]), heroes(prior, kit.party, [0]))
  const { emitted } = forestAudio(ctx, src)
  const { path, frames } = (src.spec.first ? departure : troop)(ctx, src, pages)
  const animals = wildlife(ctx, src, views)
  return {
    shared: { kit, path },
    emitted,
    animals,
    frames,
    menu: { cursor: menu.cursor, frame: menu.frame, draw: menu.draw },
  }
}

function inspect(ctx, src) {
  const { spec } = src
  const game = ctx.r.engine === 'game'
  const prior = JSON.parse(ctx.original)
  const hidden = ctx.story.events.filter(
    (e) =>
      e.kind === 'actor' && e.id === spec.actor && e.before && e.before.visible !== e.state.visible,
  )
  assert.deepEqual(
    hidden.map((e) => e.state.visible),
    spec.first ? [false] : [],
  )
  const activeGuest = spec.first ? null : arrivals(ctx.story)
  const { manual, timed } = spec.first ? cry(ctx, src) : { manual: ctx.rows }
  const result = inspectScene(ctx, spec.first ? { ...src, groups: src.groups.slice(0, -1) } : src, {
    lengths: ctx.fresh ? [1] : [],
    ports: [],
    track: spec.track,
    manualPages: manual,
    contacts: spec.visits
      .slice(0, game ? spec.visits.length : -1)
      .map((v) => [v.scene, spec.actor, [...spec.start.position, 0]]),
    interactions: useFruit,
    active: (id, row, pass, i) => {
      if (id === spec.actor) return !spec.first || (!i && pass.order < hidden[0].order)
      const guest = activeGuest?.(id, pass.order)
      if (guest !== undefined) return !i && guest
      const w = i ? ctx.save : prior
      return existing(w, src, id, row)
    },
    special: review,
  })
  if (timed) result.side.timed = timed
  return result
}
export async function compareFruit(spec, game, reforge) {
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  // Consecutive source addresses can belong to separate searches.
  for (const group of source.groups) {
    const owners = spec.visits.filter((v) =>
      group.rows.every((q) => q.ip >= v.first && q.ip <= v.last),
    )
    assert.equal(owners.length, 1)
    group.visit = owners[0].id
  }
  return compareSide(game, reforge, source, inspect)
}
