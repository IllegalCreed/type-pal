import assert from 'node:assert/strict'
import { isDeepStrictEqual as same } from 'node:util'
import { compareSide, sideSource } from './baihe-side-evidence.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { hiddenTicks } from './miao-dali-revive.mjs'
import { inspectMarch } from './miao-march-compare.mjs'
import { panCamera } from './miao-pans.mjs'
import { foot } from './story-world-frames.mjs'
import { caveGround, pursuitFoot } from './suzhou-cave-ground.mjs'
import { caveBeats } from './suzhou-cave-party.mjs'
import { quadrant } from './suzhou-city-paths.mjs'
import { suzhouEntry } from './suzhou-stage-entry.mjs'
import { directions, pixel } from './suzhou-world-draws.mjs'

const distance = ([x, y], [u, v]) => Math.abs(x - u) + 2 * Math.abs(y - v)

function initial(src, save, n) {
  const scene = src.spec.start.scene
  const id = `e${n}`
  const original = src.scenes[scene].eventObjects.find((a) => a.id === n)
  const entity = src.definitions[scene].entities.find((a) => a.id === id)
  const ip = Number(original.autoLabel.slice(2))
  const air = ip === 41090
  const moves = air ? 1 : ip === 41114 ? 2 : 4
  assert(air || ip === 41105 || ip === 41114)
  assert.deepEqual(
    [original.triggerMode, entity.collide, hiddenTicks(save, scene, n)],
    [5, true, null],
  )
  const chase = entity.hostile.chase
  assert.deepEqual(chase, {
    range: 8,
    speed: 4,
    ...(air ? { floating: true } : { cadence: { moveTicks: moves, restTicks: 4 } }),
  })
  for (let i = 0; i < moves; i++) {
    const command = src.commands[ip + i]
    assert.deepEqual([command.opcode, command.operands], [76, [8, air ? 4 : 0, Number(air)]])
  }
  if (air) assert.deepEqual(src.commands[ip + 1], { op: 'goto', to: `L_${ip}`, frameDelay: 0 })
  else {
    const [stand, a, b, reset] = src.commands.slice(ip + moves, ip + moves + 4)
    assert.deepEqual([stand.opcode, stand.operands], [15, [65535, 0, 0]])
    for (const hold of [a, b]) assert.deepEqual([hold.op, hold.advance], ['end', true])
    assert.deepEqual([reset.op, reset.resetTo, reset.idleFrames], ['end', ip, 0])
  }
  const actor = save.gs?.allEventObjects[n]
  const point = save.world?.script.entityPos[scene]?.[id]
  const start = actor
    ? [actor.x, actor.y]
    : point
      ? foot([point.col, point.row])
      : [original.x, original.y]
  const phase = actor
    ? (actor.autoCursor?.ip ?? ip) - ip
    : (save.sceneRuntime[scene]?.entities[id]?.motion?.gait?.phase ?? 0)
  assert(Number.isSafeInteger(phase) && phase >= 0 && (!actor || phase < (air ? 2 : moves + 4)))
  return { n, id, ip, start, phase, chase }
}

// Probe both native tie directions before consulting any movement log. The
// set of legal feet may branch, but the *first* contact step may not.
function advance(from, player, game, command, wall, chase) {
  if (command.kind !== 'move') return [{ to: from }]
  const dx = player[0] - from[0],
    dy = player[1] - from[1]
  if ((Math.abs(dx) || Number(game)) + 2 * (Math.abs(dy) || Number(game)) >= chase.range * 32)
    return [{ to: from }]
  const options = []
  for (const x of game && !dx ? [-1, 1] : [dx]) {
    for (const y of game && !dy ? [-1, 1] : [dy]) {
      const dir = quadrant(x, y)
      options.push({ to: pursuitFoot(wall, game, from, dir, chase), facing: directions[dir] })
    }
  }
  return options
}

function forecast(src, actor, game, route, idle, wall) {
  const { id, ip, phase, start, chase } = actor
  const beats = []
  let feet = [start]
  for (let i = -idle; i < route.length; i++) {
    const move = route[Math.max(i, 0)]
    const player = move.from,
      next = i < 0 ? player : move.to
    const cycle = chase.cadence
    const slot = cycle ? (phase + idle + i) % (cycle.moveTicks + cycle.restTicks) : 0
    const command = { slot, kind: src.commands[ip + slot].opcode === 76 ? 'move' : 'rest' }
    const candidates = new Map(),
      edges = []
    for (const from of feet) {
      assert(distance(player, from) >= 48, `${id} already in contact`)
      for (const { to, facing } of advance(from, player, game, command, wall, chase)) {
        assert(
          game
            ? distance(next, to) >= 16
            : Math.min(distance(next, from), distance(next, to)) >= 32,
          `${id} contested landing ${i + 1}`,
        )
        edges.push({ from, to, facing })
        candidates.set(to.join(), to)
      }
    }
    beats.push({ ip: ip + command.slot, edges })
    feet = [...candidates.values()]
    if (!feet.some((p) => distance(next, p) < 48)) continue
    assert(i >= 0 && feet.every((p) => distance(next, p) < 48), `${id} ambiguous contact`)
    return { ...actor, beats, step: i + 1, position: continuousGrid(next, 'game') }
  }
  assert.fail(`${id} never reached`)
}

// Source the start pose from the committed save or live handoff, and count
// only eligible field clocks preceding input. No observed encounter or
// pursuer landing participates in the prediction.
export function lavaPlan(ctx, src, owners) {
  const { story, steps, r } = ctx
  const game = r.engine === 'game'
  const { spec } = src
  assert.equal(spec.walks.length, 1)
  assert(Array.isArray(owners), `${spec.fragment} missing patrol owners`)
  const scene = spec.start.scene
  const room = src.scenes[scene]
  const wall = caveGround(
    { ...room, eventObjects: room.eventObjects.filter((a) => !a.autoLabel) },
    src.terrain,
  )
  const save = suzhouEntry(story, game).payload
  const route = fixedRoutePlan('game', spec.walks[0]).steps
  const first = story.events.find((q) => q.order === steps.walks[0][0].order)
  assert.deepEqual([first.scene, first.id, first.kind], [scene, 'party', 'actor'])
  const clocks = caveBeats(story, game, []).get(first.sceneVisit)
  assert(clocks?.some((q) => q.tick === first.tick))
  const idle = clocks.filter((q) => q.tick < first.tick)
  const paths = owners.map((n) =>
    forecast(src, initial(src, save, n), game, route, idle.length, wall),
  )
  for (const [i, a] of paths.entries())
    assert(a.step > (paths[i - 1]?.step ?? 0), 'nonsequential contact')
  return { idle, paths, contacts: paths.map((a) => [a.n, a.step]) }
}

function checkPath(ctx, src, plan, actor, row) {
  const { story, steps, r } = ctx
  const game = r.engine === 'game'
  const { id, n, beats, step, position, start, phase } = actor
  const states = story.events.filter((q) => q.id === id && q.kind === 'actor')
  const moves = new Map(story.events.map((q) => [q.order, q]))
  const clocks = [...plan.idle, ...steps.walks[0].slice(0, step).map((a) => moves.get(a.order))]
  const commits = story.events.filter(
    (q) =>
      q.id === id &&
      q.kind === 'actor' &&
      q.before &&
      q.source === (game ? 'commit:monsterChasePlayer' : 'commit:meta.entity.pos') &&
      !same(q.before.position, q.state.position),
  )
  const native = game ? story.causes.filter((c) => c.phase === 'auto-step' && c.actor === n) : []
  if (game) assert.equal(native.length, beats.length, `${id} native clock`)
  let current = start
  let count = 0
  for (const [i, { ip, edges }] of beats.entries()) {
    const { tick } = clocks[i]
    const changed = commits[count]?.tick === tick ? commits[count++] : null
    const point = changed ? pixel(changed.state.position, game) : current
    // Reforge writes the motion point before committing its direction.
    // Inspect the complete state at player input, before a contact turn.
    const until = i < plan.idle.length ? clocks[i + 1].order : clocks[i].order
    const facing = game
      ? native[i].after.facing
      : states.findLast((q) => q.order < until)?.state.facing
    assert(
      edges.some(
        (e) => same(e.from, current) && same(e.to, point) && (!e.facing || e.facing === facing),
      ),
      `${id} unexpected chase at ${tick}`,
    )
    if (changed)
      assert.deepEqual(
        [pixel(changed.before.position, game), changed.state.visible],
        [current, true],
      )
    if (game) {
      const q = native[i]
      assert.deepEqual(
        [q.tick, q.occurrence.ip, q.occurrence.command, q.before.position, q.after.position],
        [tick, ip, src.commands[ip], current, point],
        `${id} auto clock`,
      )
    }
    current = point
  }
  assert.equal(count, commits.length)
  assert.deepEqual(row.cast.find((a) => a.id === id)?.position, current, `${id} contact drawing`)
  return { id, step, position, start, phase, enemy: current, moves: count }
}

// Preserve exact native steps and landings after checking both independently.
// The pair compares the complete physical walk, encounter order, party,
// enemy teams, stage, music and rewards, even when the two clocks differ.
export function verifyLava(ctx, src, plan, result) {
  const { shared, side } = result
  assert.deepEqual(shared.contacts, plan.contacts)
  const before = ctx.rows.flatMap((q, i) =>
    q.effects.battle && !ctx.rows[i - 1]?.effects.battle ? [ctx.rows[i - 1]] : [],
  )
  assert.equal(before.length, plan.paths.length)
  assert.equal(shared.encounters.length, plan.paths.length)
  const receipts = plan.paths.map((a, i) => checkPath(ctx, src, plan, a, before[i]))
  side.patrols = { idle: plan.idle.length, receipts }
  const leg = src.spec.walks[0].id
  shared.contacts = plan.contacts.map(([n]) => [n, leg])
  shared.encounters = shared.encounters.map(({ position, ...encounter }, i) => {
    assert.deepEqual([encounter.id, position], [receipts[i].id, receipts[i].position])
    return { ...encounter, leg }
  })
  return result
}

export async function comparePursuit(spec, game, reforge, owners) {
  const src = await sideSource(spec, [])
  const source = { ...src, spec: { ...spec, cameraOk: panCamera(src) } }
  return compareSide(game, reforge, source, (ctx, s) => {
    const plan = lavaPlan(ctx, s, owners)
    const result = inspectMarch(ctx, { ...s, contacts: { [spec.fragment]: plan.contacts } })
    return verifyLava(ctx, s, plan, result)
  })
}
