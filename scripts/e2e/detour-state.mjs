import assert from 'node:assert/strict'
import { continuousGrid } from './continuous-route.mjs'
import { objectState } from './mountain-dialogue.mjs'
import { formation, switches } from './shushan-tower.mjs'
import { compact, foot, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { battles } from './tower-fights.mjs'

const entity = (save, s, n) => save.world.script.behaviors.entities[s]?.[`e${n}`]
const native = (save, n) => save.gs.allEventObjects[n]
const frame = (save, s, n, initial) =>
  save.gs
    ? native(save, n).scriptedFrame
    : (save.sceneRuntime[s]?.entities?.[`e${n}`]?.fixedFrame ?? initial)

function active(save, s, n, label, ip = label, stage = 'initial', behavior = 'default') {
  if (save.gs) {
    const q = native(save, n)
    assert.deepEqual(
      [q.triggerLabel, q.triggerResume?.ip ?? label],
      [`L_${label}`, ip],
      `e${n} script`,
    )
  } else {
    const t = entity(save, s, n)?.trigger
    if (behavior !== 'default' || t?.selection)
      assert.deepEqual(t.selection, { kind: 'use', value: behavior })
    if (stage !== 'initial' || t?.cursor) assert.deepEqual(t.cursor.at, { kind: 'stage', stage })
  }
}
function completed(save, s, ip) {
  if (save.gs) assert.equal(save.gs.sceneOnEnterIp[Number(s.slice(1)) + 1], ip)
  else assert.equal(save.world.script.behaviors.scenes[s].onEnter.cursor.at.kind, 'completed')
}

function travel(ctx, src, battle) {
  const { r } = ctx,
    { spec } = src
  const kit = structuredClone(r.before)
  assert.deepEqual(kit.party, formation)
  let search = 0,
    fight = 0
  for (const [i, leg] of spec.walks.entries()) {
    for (const enemy of r.encounters.filter((q) => q.leg === leg.id)) {
      const receipt = battle.native[fight++]
      assert.equal(receipt.actor, enemy.id)
      kit.money += battles[Number(enemy.id.slice(1))].row[5]
      for (const [role, magic] of receipt.learned) if (role === formation[0]) kit.skills.push(magic)
      kit.skills.sort()
    }
    for (const v of spec.visits.filter((t) => t.leg === i)) {
      const entry = r.searches[search++]
      assert.deepEqual([entry.id, entry.owner, entry.before], [v.id, v.owner, kit])
      if (v.item) kit.inventory[v.item] = (kit.inventory[v.item] ?? 0) + 1
      assert.deepEqual(entry.after, kit)
    }
  }
  assert.deepEqual([r.searches.length, r.encounters.length, r.after], [search, fight, kit])
}

export function chests(ctx, src, prior, dialogue, spans) {
  const { save, rows, reloaded, recording } = ctx
  const opened = []
  const sounds = bindBattleSounds(recording.events)
  for (const [i, v] of src.spec.visits.entries()) {
    if (v.remove || (!v.item && !v.money)) continue
    const { scene, owner: n, first } = v,
      id = `e${n}`
    const raw = src.scenes[scene].eventObjects.find((e) => e.id === n)
    assert.deepEqual(
      [raw.spriteNum, raw.sState, raw.triggerMode, raw.triggerLabel],
      [10, 2, 1, `L_${first}`],
    )
    active(prior, scene, n, first)
    active(save, scene, n, first, 36509, 'legacy-002')
    for (const snapshot of [prior, save]) assert.equal(objectState(snapshot, scene, n, 2), 2)
    // The disk defines both plain and decorated unopened chests. Each
    // must keep its own closed art until the native opening command.
    const closed = raw.currentFrameNum
    assert(closed === 0 || closed === 2)
    assert.deepEqual([frame(prior, scene, n, 0), frame(save, scene, n, 0)], [closed, 1])
    const { origin, at } = dialogue.searches[i],
      next = dialogue.searches[i + 1]
    const note = dialogue.timed.find((a) => a.owner === n)
    const p = spans.receipts[i]
    const cue = sounds.requests.filter(
      (q) => q.asset === 78 && q.atMs >= p.start && q.atMs < next.at,
    )
    assert.equal(cue.length, 1)
    const tone = sounds.sounds.find((q) => q.cue === cue[0].cue)
    assert(cue[0].atMs <= note.atMs && tone.atMs < next.at)
    const pose = (q) => {
      const a = sprite(q, id)
      if (!a) return undefined
      assert.deepEqual([a.position, a.asset], [[raw.x, raw.y], 10])
      return a.frame
    }
    const seen = rows.filter((q) => q.world?.scene === scene && !q.effects.battle && sprite(q, id))
    assert.deepEqual(compact(seen.map(pose)), [closed, 1])
    const raised = seen.find((q) => pose(q) === 1)
    assert(raised.atMs >= at && raised.id <= note.frame)
    const check = (key, value) =>
      assert.equal(pose(rows.find((q) => q.id === key)), value, `${id} pose at ${key}`)
    check(origin, closed)
    check(note.frame, 1)
    check(next.origin, 1)
    check(dialogue.pages[opened.length].frame, 1)
    for (const q of reloaded) if (sprite(q, id)) assert.equal(pose(q), 1)
    opened.push({
      id,
      ...(v.money ? { money: v.money } : { item: v.item }),
      first: raised.id,
      opened: note.frame,
      repeat: next.origin,
      sound: tone.cue,
    })
  }
  return opened
}

function plate(snapshot, n, on) {
  const { planks, blocks } = switches[n]
  assert.equal(frame(snapshot, 's156', n, 0), Number(on))
  if (snapshot.gs) assert.equal(native(snapshot, n).triggerMode, on ? 0 : 4)
  else assert.equal(entity(snapshot, 's156', n)?.triggerActivation?.kind === 'disabled', on)
  for (const k of blocks) assert.equal(objectState(snapshot, 's156', k, 2), on ? 0 : 2)
  for (const k of planks) {
    assert.equal(frame(snapshot, 's156', k, 4), on ? 0 : 4)
    if (on) {
      if (snapshot.gs) assert.equal(native(snapshot, k).autoCursor.ip, 36517)
      else assert.equal(entity(snapshot, 's156', k).auto.cursor.at.kind, 'completed')
    }
  }
}

export function bridgeState(ctx, src) {
  const { spec } = src
  const id = spec.repeatedPlate
  const alternate = spec.fragment === '144-north' || spec.fragment === '144-cross'
  if (!id && !alternate) return
  const { r, steps, rows, save } = ctx
  const prior = JSON.parse(ctx.original)
  const walk = steps.walks
    .slice(0, spec.walks.length)
    .flat()
    .map((q) => foot(continuousGrid(q.to, r.engine)))
  const visits = (n) => {
    const o = src.scenes.s156.eventObjects.find((e) => e.id === n)
    return walk.flatMap(([x, y], k) => (x === o.x && y === o.y ? [k + 1] : []))
  }
  const states = []
  if (alternate) {
    for (const f of [prior, save]) {
      plate(f, 2533, true)
      plate(f, 2526, false)
      plate(f, 2540, f === save || spec.fragment === '144-cross')
    }
    for (const n of [2526, 2524, 2525]) assert.deepEqual(visits(n), [])
    const north = spec.fragment === '144-north'
    assert.deepEqual(visits(2540), north ? [346] : [])
    assert.equal(walk.length, north ? 346 : 347)
    for (const [step, k] of switches[north ? 2533 : 2540].next) assert.deepEqual(visits(k), [step])
    states.push('west-closed')
  } else {
    for (const f of [prior, save]) plate(f, id, true)
    assert.deepEqual(visits(id), [2])
    assert(rows.some((q) => sprite(q, `e${id}`)?.frame === 1))
    for (const q of rows) if (sprite(q, `e${id}`)) assert.equal(sprite(q, `e${id}`).frame, 1)
    states.push(id)
  }
  return states
}

export function detourState(ctx, src, battle, dialogue, spans) {
  const { spec } = src
  const prior = JSON.parse(ctx.original),
    last = ctx.save
  travel(ctx, src, battle)
  const opened = chests(ctx, src, prior, dialogue, spans)
  const same = (fn) => {
    fn(prior)
    fn(last)
  }
  const gate = (save, open) => {
    assert.equal(frame(save, 's148', 2428, 0), open ? 6 : 0)
    for (const n of [2429, 2430, 2431]) assert.equal(objectState(save, 's148', n, 2), open ? 0 : 2)
    active(
      save,
      's148',
      2429,
      open ? 23297 : 23294,
      undefined,
      'initial',
      open ? 'legacy-001' : 'default',
    )
  }
  const asked = (f) => {
    active(f, 's154', 2493, 23827, undefined, 'initial', 'legacy-001')
    active(f, 's154', 2495, 23694, 23783, 'legacy-002')
    for (const n of [2493, 2494, 2495]) assert.equal(objectState(f, 's154', n, 2), 2)
  }
  switch (spec.fragment) {
    case '125-return':
    case '125-orb':
    case '126-orb':
    case '127-orb':
      same((f) => {
        active(f, 's158', 2645, 22647, 22651, 'after-checkpoint', 'legacy-001')
        completed(f, 's158', 23278)
        assert.equal(objectState(f, 's158', 2648, 0), 2)
      })
      break
    case '132-pass':
      same((f) => {
        active(f, 's147', 2407, 23340)
        for (const n of [2408, 2409, 2410]) assert.equal(objectState(f, 's147', n, 0), 0)
      })
      break
    case '133-remains':
      same((f) => {
        active(f, 's147', 2407, 23340, 23499, 'legacy-002')
        assert.equal(objectState(f, 's147', 2410, 0), 1)
        assert.equal(frame(f, 's147', 2407, 0), 1)
      })
      assert(ctx.r.after.inventory[186] > 0 && ctx.r.after.inventory[216] > 0)
      break
    case '135-sealed':
    case '135-passage':
    case '136-decline':
      same((f) => {
        gate(f, false)
        active(f, 's148', 2433, 23512)
        assert.deepEqual([frame(f, 's148', 2433, 0), objectState(f, 's148', 2432, 0)], [0, 0])
      })
      if (spec.fragment === '135-passage') completed(last, 's154', 23510)
      break
    case '137-empty':
      same((f) => {
        active(f, 's148', 2433, 23512, 23620, 'legacy-002')
        assert.equal(frame(f, 's148', 2433, 0), 1)
        active(f, 's148', 2429, 23297, undefined, 'initial', 'legacy-001')
      })
      break
    case '139-return':
      same((f) => {
        gate(f, true)
        completed(f, 's154', 23510)
      })
      break
    case '139-reading':
      active(prior, 's154', 2493, 23808)
      active(last, 's154', 2493, 23808, 23824, 'legacy-003')
      same((f) => {
        active(f, 's154', 2495, 23694)
        for (const n of [2493, 2494, 2495]) assert.equal(objectState(f, 's154', n, 2), 2)
        assert.equal(frame(f, 's154', 2493, 0), 0)
      })
      break
    case '139-enquire':
      active(prior, 's154', 2493, 23808, 23824, 'legacy-003')
      active(prior, 's154', 2495, 23694)
      asked(last)
      break
    case '140-stumped':
      same(asked)
      break
    case '141-book':
      same((f) => {
        for (const n of [2493, 2494]) assert.equal(objectState(f, 's154', n, 2), 0)
        active(f, 's154', 2495, 23786, undefined, 'initial', 'legacy-001')
      })
      break
    case '148-return':
      same((f) => {
        active(f, 's145', 2397, 22595)
        active(f, 's168', 2804, 22603)
      })
      assert.equal(ctx.r.after.inventory[290], 1)
      break
  }
  return { opened, plates: bridgeState(ctx, src) }
}

// Resumed branches execute the corresponding story proof in addition to
// checking the changed predecessor. No scene or inventory is edited here.
export function resumeState(ctx, src) {
  const prior = JSON.parse(ctx.original),
    last = ctx.save
  const { before, after } = ctx.r
  switch (src.spec.fragment) {
    case '136-reconsider':
      active(prior, 's148', 2433, 23512)
      active(prior, 's148', 2429, 23294)
      active(last, 's148', 2433, 23512, 23620, 'legacy-002')
      assert.deepEqual([frame(prior, 's148', 2433, 0), frame(last, 's148', 2433, 0)], [0, 1])
      for (const f of [prior, last])
        for (const n of [2429, 2430, 2431]) assert.equal(objectState(f, 's148', n, 2), 2)
      return 'released-after-refusals'
    case '139-recruit':
      active(prior, 's154', 2493, 23827, undefined, 'initial', 'legacy-001')
      active(prior, 's154', 2495, 23694, 23783, 'legacy-002')
      assert.deepEqual([before.inventory[290] ?? 0, after.inventory[290]], [0, 1])
      return 'received-book-after-dismissals'
    case '139-answer':
      assert.deepEqual([before.inventory[290], after.inventory[290]], [1, 1])
      for (const f of [prior, last]) {
        for (const n of [2493, 2494]) assert.equal(objectState(f, 's154', n, 2), 0)
        assert.equal(objectState(f, 's154', 2495, 2), f === prior ? 2 : 0)
      }
      return 'answered-with-book'
    case '144-cross':
    case '144-north':
      return bridgeState(ctx, src)
    default:
      assert.fail(`unsupported resumed branch ${src.spec.fragment}`)
  }
}
