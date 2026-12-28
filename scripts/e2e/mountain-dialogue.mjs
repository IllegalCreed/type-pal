import assert from 'node:assert/strict'
import { actorRenderPasses } from './native-actor-passes.mjs'
import { inspectStoryDialogue, presses } from './story-dialogue-paint.mjs'
import { asset, witness } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { witness as endpoint } from './suzhou-cave-stage.mjs'
import { checkTyping } from './suzhou-dialogue-ink.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { cycle } from './suzhou-party-clock.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { compact, directions } from './suzhou-world-draws.mjs'
import { verifyWorldCadence } from './world-cadence.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

export const confirm = 'confirm the fully drawn story page'
export const money = (w) => (w.gs ? w.gs.dwCash : w.world.money)
export const objectState = (save, scene, n, initial) =>
  save.gs
    ? save.gs.allEventObjects[n].sState
    : (save.world.script.entityState[scene]?.[`e${n}`] ?? initial)
export const escorts = (w) =>
  w.gs
    ? (w.gs.followers ?? [])
    : (w.world.script.followers ?? []).map((id) => Number(id.split('-')[1]))
export function travel(ctx, amount = 0, extra, yueruFirst = false) {
  const { r, story, fresh, save, original } = ctx
  const start = JSON.parse(original)
  const inventory = stock(start)
  if (extra) {
    const item = inventory.find((t) => t.itemId === extra)
    if (item) item.count++
    else inventory.push({ itemId: extra, count: 1 })
    inventory.sort((a, b) => Number(a.itemId) - Number(b.itemId))
  }
  assert.deepEqual(stock(save), inventory)
  assert.deepEqual([money(save), story.final.money], [money(start) + amount, money(start) + amount])
  if (fresh) assert.equal(fresh.final.money, money(save))
  const roles = yueruFirst ? ['lin-yueru', 'li-xiaoyao'] : ['li-xiaoyao', 'lin-yueru']
  for (const [w, k] of [
    [start, r.before],
    [save, r.after],
  ]) {
    assert.deepEqual(
      w.gs ? w.gs.partyMembers : w.world.party.map((p) => p.id),
      w.gs ? (yueruFirst ? [2, 0] : [0, 2]) : roles,
    )
    if (k) {
      assert.deepEqual(
        [k.money, k.inventory, k.party],
        [money(w), Object.fromEntries(stock(w).map((t) => [t.itemId, t.count])), roles],
      )
      const skills = (
        w.gs
          ? w.gs.PlayerRolesRuntime.rgwMagic
              .map((a) => a[0])
              .filter(Boolean)
              .map(String)
          : w.world.learnedSkills['li-xiaoyao']
      ).toSorted()
      assert.deepEqual(
        [k.skills, k.weapon],
        [
          skills,
          w.gs
            ? String(w.gs.PlayerRolesRuntime.rgwEquipment[3][0])
            : w.world.party[yueruFirst ? 1 : 0].equipment.weapon,
        ],
      )
    }
  }
  return { money: money(save), inventory, roles }
}

export function notice(ctx, group) {
  const { r, story, rows } = ctx
  const [{ text, id, ip }] = group.rows
  assert.equal(group.slot, 'narration')
  assert.equal(group.rows.length, 1)
  const show = rows.filter((q) =>
    q.slots.some((s) => s.slot === 'narration' && s.lines.join('') === text),
  )
  assert(show.length > 1, `missing notice L${ip}`)
  const first = show[0],
    end = rows.find((q) => q.id > show.at(-1).id)
  assert(end)
  const ms = end.atMs - first.atMs
  assert(Math.abs(ms - 1400) < 100, `notice L${ip} ${ms} ms`)
  assert(
    !story.inputs.some((e) => e.type === 'keydown' && e.atMs >= first.atMs && e.atMs < end.atMs),
  )
  for (const [i, q] of show.entries()) {
    assert.equal(q.id, first.id + i)
    const slot = {
      slot: 'narration',
      speaker: null,
      portrait: null,
      portraitLayout: false,
      lines: [text],
      ...(r.engine === 'reforge' && { ids: [id] }),
    }
    assert(q.lit && !q.fading && q.world.scene === group.scene)
    assert.deepEqual(
      [q.slots, q.marks, q.dialogueWait],
      [[slot], [['text', text, 168 - 8 * Array.from(text).length, 50]], null],
    )
  }
  return { ...witness(first), ids: [id], ms, clear: end.id }
}

export function plainPages(
  ctx,
  source,
  frames = ctx.rows,
  groups = source.groups,
  { nextNotice, heldAfter = [] } = {},
) {
  const { r, steps, issue } = ctx
  const keys = presses(r, steps.delivered, confirm)
  assert.deepEqual([keys.length, r.pages.length], [groups.length, groups.length])
  const pages = inspectStoryDialogue(
    frames,
    r.pages,
    groups,
    source.commands,
    keys,
    r.engine,
    source.locale,
    issue,
  )
  assert(
    pages.every((p) => Number.isInteger(p.frame)),
    'world dialogue missing a real draw',
  )
  assert.equal(
    checkTyping(frames, groups, keys, source.commands, r.engine === 'game', heldAfter, nextNotice)
      .length,
    groups.length,
  )
  return pages
}

// Scene-run order is independent of interaction receipts. The two dispatchers
// report a script IP and a flow variant, respectively.
export function runOrder(ctx, planned) {
  const { r, story, fresh } = ctx
  const game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  if (fresh) assert.deepEqual(interactiveRuns(fresh, game), [])
  assert.equal(new Set(runs.map((c) => c.runId)).size, runs.length)
  const actual = runs.map((c) =>
    game
      ? [c.scene, c.actor, c.ip]
      : [c.scene, c.author?.entity ?? null, c.author?.hook ?? c.author?.behavior, c.stage],
  )
  const expected = planned.map(([s, n, ip, behavior = 'default', stage = 'initial']) =>
    game ? [s, n, ip] : [s, n ? `e${n}` : null, behavior, stage],
  )
  assert.deepEqual(actual, expected)
  return runs
}

// A route release can park the last submitted stride. Only the first
// idle world beat, before the next input, may replace it with a stand.
// Keep each native draw, including draws before the first composite.
export function releasedStride(head, report, story, { spec }) {
  const game = report.engine === 'game'
  const {
    previousTrace: prior,
    previousPresentation: film,
    startTick,
    stepFrame,
  } = suzhouEntry(story, game)
  const party = prior?.final.actors.party
  if (!party?.walking) return
  const { scene, facing } = spec.start
  const base = 3 * directions.indexOf(facing)
  const stride = base + cycle[stepFrame]
  const release = prior.inputs.at(-1)
  const first = story.inputs[0]
  assert.deepEqual([prior.final.tick, party.facing], [startTick, facing])
  assert(release.trusted && release.frameParkInput && !release.repeat)
  assert(first.trusted && !first.repeat)
  assert.deepEqual([release.type, first.type, first.key], ['keyup', 'keydown', release.key])
  assert.equal(release.key.toLowerCase(), `arrow${facing}`)
  const ids = ['party', 'party-member-1']
  const last = film.worlds[film.frames.at(-1).world]
  for (const id of ids) {
    const actor = last.cast.find((a) => a.id === id)
    assert.deepEqual([actor.facing, actor.frame], [facing, stride])
  }
  const passes = story.worldRenders.filter((p) => p.order < first.order)
  const visit = passes[0].sceneVisit
  const beats = caveBeats(story, game, []).get(visit) ?? []
  const idle = beats.filter((b) => b.order < first.order)
  for (const [i, beat] of idle.entries()) assert.equal(beat.tick, startTick + i + 1)
  const changes = story.events.filter(
    (e) => e.kind === 'actor' && e.id === 'party' && e.order < first.order,
  )
  assert.equal(changes.length, idle.length ? 2 : 1)
  assert.deepEqual(changes[0].state, party)
  const stop = changes[1]
  if (stop) {
    assert.equal(stop.tick, idle[0].tick)
    assert(stop.order > idle[0].order)
    assert.deepEqual(stop.before, party)
    assert.deepEqual(stop.state, { ...party, walking: false })
  }
  const frame = (p) => (stop && p.order > stop.order ? base : stride)
  const draws = new Map()
  for (const [id, event] of actorRenderPasses(story))
    if (event.id === 'party') draws.set(id, event.state)
  for (const pass of passes) {
    const a = draws.get(pass.renderId)
    assert.deepEqual([pass.scene, pass.sceneVisit, a.position], [scene, visit, party.position])
    assert.deepEqual(
      [a.facing, a.drawStatus, a.frameSource, a.frame],
      [facing, 'drawn', 'drawn', frame(pass)],
    )
  }
  return new Map(
    head.map((row) => {
      const pass = story.worldRenders.findLast((p) => p.atMs <= row.atMs)
      assert(pass.order < first.order)
      return [row.id, new Map(ids.map((id) => [id, frame(pass)]))]
    }),
  )
}

export function formation(
  ctx,
  spec,
  { overlay = new Set(), track = spec.track, party = partyAt } = {},
) {
  const { r, story, fresh, rows, reloaded, steps } = ctx
  for (const t of [story, fresh].filter(Boolean)) {
    if (r.engine === 'reforge') verifyWorldCadence(t)
    assert.deepEqual(
      [t.final.control, t.final.routeReady, t.final.routeDialogue, t.final.scene],
      [true, true, false, spec.end.scene],
    )
  }
  assert.deepEqual(
    steps.walks.map((w) => w.length),
    [...spec.walks.map((w) => w.holds.reduce((n, h) => n + h[1], 0)), ...(fresh ? [1] : [])],
  )
  const views = []
  for (const [i, frames] of [rows, reloaded].entries()) {
    const world = frames.filter((q) => !overlay.has(q))
    if (!world.length) continue
    for (const q of world) {
      if (i) assert.deepEqual([q.slots, q.marks], [[], []])
      if (!q.lit) continue
      if (track)
        assert.equal(asset(q.effects.music), typeof track === 'function' ? track(q, i) : track)
      const [x, y] = q.cast.find((a) => a.id === 'party').position
      assert.deepEqual(q.world.camera, [x - 160, y - 112])
    }
    views.push(
      compact(
        world.filter((q) => q.lit),
        (q) => {
          const list = party(q)
          for (const a of q.cast.filter((a) => a.id.startsWith('follower-'))) {
            assert.equal(a.id, 'follower-0')
            assert.equal(Math.floor(a.frame / 3), directions.indexOf(a.facing))
            const stride = q.cast.find((c) => c.id === 'party').frame % 3
            assert.equal(a.frame % 3, [0, 2, 1][stride], `follower gait at ${q.id}`)
            list.push([...a.position, a.facing, a.asset])
          }
          return [q.world.scene, ...list]
        },
      ),
    )
  }
  return views
}

export function result(ctx, spec, pages, shared, details = {}, extra = []) {
  const { side, rows, r, steps } = ctx
  const witnesses = [
    endpoint(rows[0], r.markers.start, spec.startEvent),
    ...pages.map((p, i) => ({ id: `page-${i}-${p.ids[0]}`, frame: p.frame })),
    ...extra,
    endpoint(rows.at(-1), r.markers.end, spec.endEvent),
  ].sort((a, b) => a.frame - b.frame)
  const lengths = steps.walks.map((w) => w.length)
  return {
    shared: { ...shared, pages: pages.map((p) => p.ids), steps: lengths },
    side: {
      ...side,
      steps: lengths,
      pages,
      battle: { pages: r.battlePages },
      ...details,
      witnesses,
    },
  }
}
