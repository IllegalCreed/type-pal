import assert from 'node:assert/strict'
import { isDeepStrictEqual as equal } from 'node:util'
import { streetFormation } from './suzhou-city-cover.mjs'
import { ambientPose } from './suzhou-city-patrol.mjs'
import { cycle, freeClock, restoredStride, settle } from './suzhou-party-clock.mjs'
import { compact, directions, escort, leader, pixel } from './suzhou-world-draws.mjs'

const grid = (p) => pixel(p, false)
const keyFor = (f) => `Arrow${f[0].toUpperCase()}${f.slice(1)}`
const rear = (row) => row.cast.find((a) => a.id === escort)
const aim = (p) => (p ? [...p.position, p.facing] : null)
const starts = {
  '028-guard': [[640, 464, 'down'], null],
  '027-blade': [[896, 1024, 'right'], null],
  '028-morning': [[1216, 784, 'left'], null],
}
// The original checkpoint saves the trail. Reforge seeds the member behind
// the leader. Check every exceptional position against the same predecessor
// proof as 026-revival and 028, through the step where the two trails merge.
function predecessorTrail(fragment, game) {
  if (fragment === '027-blade') return [game ? [856, 1004, 'right'] : [880, 1016, 'right']]
  if (fragment === '028-morning')
    return [
      game ? [1264, 808, 'left'] : [1232, 792, 'left'],
      game ? [1248, 800, 'left'] : [1232, 792, 'left'],
      [1200, 776, 'left'],
    ]
  return []
}
const cityStart = [
  [448, 1296, 'up'],
  [432, 1304, 'up'],
]
const delta = (d) => [d < 2 ? -16 : 16, d === 0 || d === 3 ? 8 : -8]
const change = (a, b) => [b[0] - a[0], b[1] - a[1]]
const signed = (n) => (n > 32767 ? n - 65536 : n)
function scriptPlan(ctx) {
  const { report, commands } = ctx
  const sequence =
    report.fragment === '028-guard'
      ? [35682, 6961]
      : ['027-porter', '027-chest'].includes(report.fragment)
        ? [35655]
        : []
  const plan = []
  for (const start of sequence) {
    let facing = 'right',
      index = 0
    for (let i = start; commands[i].op !== 'end'; i++) {
      const c = commands[i]
      if (c.opcode === 21) facing = directions[c.operands[0]]
      if (c.opcode === 110) {
        assert.equal(commands[i + 1].opcode, 9, 'missing step hold')
        plan.push({ start, index: index++, facing, vector: c.operands.slice(0, 2).map(signed) })
      }
    }
    assert.equal(index, start === 6961 ? 2 : 12)
  }
  return plan
}

export function cityMotion(ctx, views, frames, visits) {
  const { report, game, story } = ctx
  const manual = game ? 'commit:tickSceneInput' : 'commit:player.input'
  const scripted = game ? 'commit:applyRawOpcode' : 'commit:nudgeParty'
  const planned = report.route.legs
    .filter((l) => l.context === 'story')
    .flatMap((l) => l.replay.steps)
  const events = story.events.filter(
    (e) =>
      e.kind === 'actor' &&
      e.id === 'party' &&
      e.before &&
      !equal(e.before.position, e.state.position),
  )
  const actual = events.filter((e) => e.source === manual)
  assert.deepEqual(
    actual.map((e) => e.order),
    planned.map((s) => s.order),
    'input movement receipts',
  )
  const forced = scriptPlan(ctx)
  const arrival = predecessorTrail(report.fragment, game)
  const gait = [],
    motion = []
  const clock = freeClock(story, game)
  const detours = []
  let phase = game ? story.gameRestores[0].payload.gs.walkingFrame.stepFrame : 0
  let shift = 0,
    player = 0
  const at = new Map(frames.map((v) => [v.row, v.pass]))
  const walking = new Map(frames.map((v) => [v.row, v.walking]))
  for (const [n, rows] of views.entries()) {
    const first = rows[0],
      initial = at.get(first),
      scene = initial.scene
    const opening = [aim(leader(first)), aim(rear(first))]
    if (!n) {
      const [head, other] = starts[report.fragment] ?? cityStart
      assert.deepEqual(opening, [head, arrival[0] ?? other], 'opening crew')
    } else {
      const gate = events.find(
        (e) =>
          e.scene === scene &&
          e.order > at.get(views[n - 1].at(-1)).order &&
          e.order <= initial.order,
      )
      const prior = views[n - 1].at(-1)
      const foot = gate ? pixel(gate.state.position, game) : leader(prior).position
      assert.deepEqual(leader(first).position, foot, `wrong initial camera in ${scene}`)
      assert.equal(leader(first).facing, leader(prior).facing, `wrong entry facing in ${scene}`)
      if (rear(first)) {
        const back = delta(directions.indexOf(leader(first).facing))
        const target = gate ? foot.map((p, i) => p - back[i]) : rear(prior).position
        assert.deepEqual(rear(first).position, target, `wrong follower entry in ${scene}`)
      }
    }
    assert.equal(leader(first).frame % 3, 0, `walking on entry ${scene}`)
    const moves = events.filter(
      (e) => e.sceneVisit === initial.sceneVisit && e.order > initial.order,
    )
    const { ticks, free } = clock(scene, initial.sceneVisit)
    const positions = [leader(first).position],
      feet = [0]
    let previous, scriptStart
    for (const m of moves) {
      const from = pixel(m.before.position, game),
        to = pixel(m.state.position, game)
      assert.deepEqual(from, positions.at(-1), `discontinuous party in ${scene}`)
      positions.push(to)
      const v = rows.find((row) => at.get(row).order > m.order)
      assert(v, `missing landing in ${scene}`)
      const hero = leader(v)
      const key = `${scene} move ${m.tick} frame ${v.id}`
      assert.deepEqual([hero.position, hero.facing], [to, m.state.facing], key)
      assert.equal(m.tick, at.get(v).tick, `movement receipt ${key}`)
      if (m.source === manual) {
        const step = planned[player++]
        assert(ticks.has(m.tick), `unbound movement ${key}`)
        assert.deepEqual(
          [step.key, step.from, step.to],
          [keyFor(hero.facing), m.before.position, m.state.position],
          key,
        )
        assert.deepEqual(change(from, to), delta(directions.indexOf(hero.facing)), key)
        for (const tick of free)
          if (tick > (previous?.tick ?? -1) && tick < m.tick) phase = settle(phase)
        if (!game)
          for (const talk of visits)
            if (talk.start > (previous?.order ?? initial.order) && talk.start < m.order)
              phase = settle(phase)
      } else {
        const action = forced[shift++]
        assert(
          action && m.source === scripted && scene === 's025',
          `unexpected authored movement ${key}`,
        )
        assert.deepEqual([change(from, to), hero.facing], [action.vector, action.facing], key)
        assert(!v.slots.length && !v.marks.length, `dialogue on scripted movement ${key}`)
        if (!action.index) scriptStart = v.atMs
        assert(Math.abs(v.atMs - scriptStart - action.index * 100) < 50, `scripted cadence ${key}`)
      }
      phase = (phase + 1) % 4
      assert.equal(hero.frame % 3, cycle[phase], `stride ${key}`)
      feet.push(cycle[phase])
      gait.push(hero.frame)
      previous = m
    }
    assert.deepEqual(
      compact(rows, (r) => leader(r).position),
      positions,
      `camera path in ${scene}`,
    )
    let index = 0
    const track = []
    const street = scene === 's023' ? streetFormation(report.hashes, ctx.scenes.s023, story) : null
    let landing
    for (const row of rows) {
      if (!equal(positions[index], leader(row).position)) index++
      const expected = walking.get(row) ? feet[index] : 0
      const other = aim(rear(row))
      const start = !n && arrival[index]
      if (start) assert.deepEqual(other, start, `wrong opening formation at ${row.id}`)
      if (street && index >= 3 && other && landing?.index !== index) {
        const intended = street.placement(row, positions[index - 2], positions[index - 1], other)
        landing = { index, intended, physical: other.slice(0, 2) }
      }
      if (landing)
        assert.deepEqual(other.slice(0, 2), landing.physical, `unstable rear at ${row.id}`)
      const proof = landing ? [...landing.intended.slice(0, 2), other[2]] : other
      track.push([aim(leader(row)), start ? ['checkpoint', index, other[2]] : proof])
      assert.equal(leader(row).frame % 3, expected, `sustained stride ${scene} at ${row.id}`)
      if (rear(row)) assert.equal(expected, rear(row).frame % 3, `split gait at ${row.id}`)
    }
    if (street) detours.push(...street.offsets)
    motion.push([scene, compact(track, (row) => row)])
  }
  assert.equal(player, planned.length, 'missing controlled step')
  assert.equal(shift, forced.length, 'missing authored step')
  return { motion, gait, arrival, detours }
}

export function nativePoseFrame(state, actor, game) {
  const local = state.frame ?? 0
  if (!game) return local
  const n = actor.nSpriteFrames
  return directions.indexOf(state.facing) * n + (n === 3 ? cycle[local % 4] : local)
}

// The one-step restore has logical updates and native submissions but no
// separate presentation recorder. Bind every NPC span to its committed pose,
// including the last update after the player moves. PAL culls at +11 before
// drawing at +7, so use the candidate edge for this native stream.
function restoreSpans(fresh, source, game, scene, views) {
  const latest = new Map(),
    next = new Map()
  const passes = new Map(views.map((v) => [v.renderId, v]))
  for (const e of fresh.events) {
    const { state: s, id } = e
    if (e.scene !== scene || !source.has(id)) continue
    if (e.kind === 'actor') latest.set(id, s)
    if (e.kind !== 'actor-render') continue
    const key = `restored ${id} at ${e.renderId}`
    assert.equal(e.renderId, next.get(id) ?? views[0].renderId, `missing ${key}`)
    next.set(id, e.throughRenderId + 1)
    const committed = latest.get(id)
    assert.equal(s.visible, committed?.visible, `restored visibility ${id}`)
    if (!s.visible) continue
    assert.deepEqual([s.position, s.facing], [committed.position, committed.facing], key)
    const o = source.get(id)
    if (s.frame != null || !game)
      assert.equal(s.frame ?? s.viewportCull?.frame, nativePoseFrame(committed, o, game), key)
    const [x, y] = pixel(s.position, game),
      [l, t, w, h] = s.geometry.worldRect
    assert.deepEqual([l + Math.floor(w / 2), t + h], [x, y + 7], key)
    for (let i = e.renderId; i <= e.throughRenderId; i++) {
      const { x: cx, y: cy } = passes.get(i).view.camera
      assert.equal(
        s.drawStatus === 'drawn',
        l + w > cx && l < cx + 320 && t + 4 < cy + 200 && t + h + 4 > cy,
        key,
      )
    }
  }
  for (const id of source.keys())
    assert.equal(next.get(id), views.at(-1).renderId + 1, `truncated restored ${id}`)
}

export function cityRestore({ report, fresh, game }, sources, hidden) {
  const { scene, position, facing } = report.checkpointWorld
  const steps = report.route.legs
    .filter((l) => l.context === 'terminal-restore')
    .flatMap((l) => l.replay.steps)
  assert.equal(steps.length, 1, 'one resume step')
  const [step] = steps
  const start = grid(position),
    target = pixel(step.to, game)
  assert.deepEqual(start, pixel(step.from, game), 'wrong restore origin')
  const views = fresh.worldRenders.filter((r) => r.scene === scene)
  const drawn = fresh.events.filter((e) => e.scene === scene && e.kind === 'actor-render')
  const party = drawn.filter((e) => e.id === 'party')
  assert.deepEqual(
    compact(views, (v) => [v.view.camera.x + 160, v.view.camera.y + 112]),
    [start, target],
    'restored camera',
  )
  assert.deepEqual(
    compact(party, (e) => pixel(e.state.position, game)),
    [start, target],
    'restored position',
  )
  assert.equal(party[0].state.facing, facing, 'restored facing')
  const movement = fresh.events.find((e) => e.order === step.order)
  const after = party.find((e) => e.order > step.order)
  assert.equal(after.tick, movement.tick, 'restored movement submission')
  const { lift, save } = restoredStride(fresh, game, movement)
  const dir = directions.indexOf(after.state.facing)
  assert.deepEqual(
    [step.key, change(start, target), after.state.frame],
    [keyFor(after.state.facing), delta(dir), 3 * dir + lift],
    'restored gait',
  )
  for (const [id, o] of sources.get(scene)) {
    const first = drawn.find((e) => e.id === id)
    const state = game ? save.allEventObjects[o.id] : save.sceneRuntime[scene]?.entities?.[id]
    const alive = game
      ? state.sState > 0
      : (save.world.script.entityState[scene]?.[id] ?? o.sState) > 0
    assert.equal(first?.state.visible, alive, `restored visibility ${id}`)
    if (hidden.has(id)) assert(!alive, `returned hidden actor ${id}`)
    if (!alive) continue
    const cell = game ? null : save.world.script.entityPos[scene]?.[id]
    const point = game
      ? [state.x, state.y]
      : cell
        ? grid([cell.col, cell.row, cell.height])
        : [o.x, o.y]
    assert.deepEqual(pixel(first.state.position, game), point, `restored foot ${id}`)
    const face = state?.facing ?? directions[o.direction]
    assert.equal(first.state.facing, face, `restored facing ${id}`)
    const restored = first.state.frame ?? first.state.viewportCull?.frame
    if (restored == null) {
      assert(game && first.state.drawStatus === 'not-drawn', `missing fresh frame ${id}`)
      continue
    }
    const action = game
      ? null
      : save.sceneRuntime[scene]?.actions?.find((a) => a.entity === id)?.base
    let local = game
      ? state.scriptedFrame
      : (state?.motion?.gait?.phase ?? state?.motion?.explicitAnimation ?? state?.fixedFrame)
    // The checkpoint stores absolute gait advances. A four-pose directional
    // strip uses their sequential residue, unlike the three-pose walk.
    if (!game && state?.motion?.gait && o.nSpriteFrames === 4) local %= 4
    if (action) local = ambientPose(id, action.stepIndex)
    local ??= o.currentFrameNum
    const expected =
      directions.indexOf(face) * o.nSpriteFrames +
      (o.nSpriteFrames === 3 ? cycle[local % 4] : local)
    assert.equal(restored, expected, `wrong fresh frame ${id}`)
  }
  restoreSpans(fresh, sources.get(scene), game, scene, views)
  return [scene, start, target, after.state.facing]
}
