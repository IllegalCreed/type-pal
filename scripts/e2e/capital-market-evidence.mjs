import assert from 'node:assert/strict'
import { actingRun } from './capital-acting.mjs'
import { stride } from './capital-patrol.mjs'
import { capitalResidents } from './capital-residents.mjs'
import { forestHealing } from './mountain-aftermath.mjs'
import { money, runOrder } from './mountain-dialogue.mjs'
import { bindBattleSounds, stock } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { compact, directions, leader, pixel } from './suzhou-world-draws.mjs'
import { reforgeRun } from './yangzhou-command-path.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'

export const range = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i)
export const streetReturn = {
  scene: 's100',
  owner: null,
  first: 17886,
  last: 17887,
  stage: 'legacy-002',
}
export const door = (scene, owner, first, col, row) => ({
  scene,
  owner,
  first,
  last: first + 3,
  at: { position: [col, row] },
})
export const contacts = (plan) =>
  plan.filter((v) => v.owner).map((v) => [v.scene, `e${v.owner}`, [...v.at.position, 0]])
const leaf = (c) => c.occurrence.command.command ?? c.occurrence.command
export function marketCalls(ctx, source, plan) {
  const { story, r, recording } = ctx
  const game = r.engine === 'game'
  const calls = runOrder(
    ctx,
    plan.map((v) => [v.scene, v.owner, v.first, v.behavior, v.stage]),
  )
  const arrivals = recording.events.filter((e) => e.kind === 'scene-route-trigger')
  const sounds = bindBattleSounds(recording.events)
  assert.deepEqual([sounds.requests, sounds.sounds], [[], []])
  assert(ctx.fresh, 'independent city detour must prove a fresh reload')
  let next = 0
  return calls.map((call, i) => {
    const v = plan[i]
    const { scene, owner, first, last, stage = 'initial', behavior = 'default' } = v
    const chain = story.causes.filter((c) => c.runId === call.runId)
    const issued = chain.filter((c) => c.phase === 'command')
    const at = owner ? arrivals[next++].atMs : call.atMs
    assert(at <= issued[0].atMs)
    const result = { run: call.runId, owner, at }
    if (game) {
      for (const c of issued)
        assert.deepEqual([c.actor, c.channel, c.command], [owner, 'trigger', source.commands[c.ip]])
      const ips = compact(issued, (c) => c.ip)
      assert.deepEqual(ips, v.ips ?? range(first, last), `L${first}`)
      Object.assign(result, { ips, ended: issued.at(-1).atMs })
    } else if (owner) {
      Object.assign(
        result,
        reforgeRun(chain, source, scene, `e${owner}`, behavior, stage, v.answer, v.counts),
      )
    } else {
      const hook = source.definitions[scene].hooks.onEnter.variants[behavior].flow.stages.find(
        (s) => s.id === stage,
      )
      actingRun(chain, hook, stage, undefined, story)
      result.ended = chain.find((c) => c.phase === 'run-ended').atMs
    }
    if (v.menu) {
      const menu = issued.find((c) => (game ? c.ip === v.menu : leaf(c).kind === 'openShop'))
      if (!game) assert.deepEqual(leaf(menu), { kind: 'openShop', mode: v.mode, shop: v.shop })
      result.opened = menu.atMs
    }
    if (v.choice)
      result.prompt = issued.find((c) =>
        game ? c.ip === v.choice : leaf(c).kind === 'confirm',
      ).atMs
    assert(!calls[i + 1] || result.ended <= calls[i + 1].atMs)
    return result
  })
}
export function marketState(ctx) {
  const { r, save, story, fresh, original } = ctx
  const native = (w, kit) => {
    const ids = ['lin-yueru', 'li-xiaoyao']
    const team = heroes(w, ids, [2, 0]).toReversed()
    const [li] = team
    assert.deepEqual(kit, {
      party: ids,
      money: money(w),
      skills: li.known.toSorted(),
      weapon: li.equipment.weapon,
      inventory: Object.fromEntries(stock(w).map(({ itemId, count }) => [itemId, count])),
    })
    return team
  }
  const team = native(JSON.parse(original), r.before)
  assert.deepEqual(native(save, r.after), team)
  assert.equal(story.final.money, r.after.money)
  if (fresh) assert.equal(fresh.final.money, r.after.money)
  return { team: forestHealing(team, r.engine), kit: r.after }
}

const departed = ['e1805', 'e1806', 'e1807']
export const streetActors = ['e1800', 'e1801', 'e1802', 'e1803', 'e1804', 'e1831', 'e1832', 'e1833']
export const streetActive = (id) => (departed.includes(id) ? false : undefined)
export function checkStreet(room, sources, game) {
  const audit = {}
  for (const [i, id] of departed.entries()) {
    const actor = sources.get('s100').get(id)
    const distance = [80, 96, 112][i]
    for (const { pass } of room) {
      const a = pass.actors.get(id)
      assert.deepEqual(
        [...pixel(a.position, game), a.facing],
        [actor.x - distance, actor.y - distance / 2, 'left'],
        id,
      )
    }
    assert.deepEqual(actorDraws(room, id), [])
  }
  for (const id of streetActors) {
    const actor = sources.get('s100').get(id)
    const path = compact(room, ({ pass }) => {
      const a = pass.actors.get(id)
      return [...pixel(a.position, game), a.facing]
    })
    const poses = actorDraws(room, id)
    if (id === 'e1831') {
      // L20275..86 includes a random wait. Every actual step must stay on the bank.
      for (const [i, [x, y]] of path.entries()) {
        assert.equal(x - 2 * y, -608)
        assert(x >= 352 && x <= 480)
        if (i) assert([0, 2, 4, 6, 8, 10].includes(Math.abs(path[i - 1][0] - x)))
      }
      for (const [x, y, d, frame] of poses) {
        assert.equal(x - 2 * y, -608)
        assert.equal(Math.floor(frame / 3), directions.indexOf(d))
      }
      audit[id] = path
    } else {
      const dir = id === 'e1833' ? 'left' : 'down'
      assert.deepEqual(path, [[actor.x, actor.y, dir]], id)
      for (const [x, y, d, f] of poses) {
        assert.deepEqual([x, y, d], path[0])
        if (id === 'e1833') assert.equal(f, actor.nSpriteFrames)
        else assert([0, 1].includes(f))
      }
      audit[id] = poses.length
    }
  }
  return audit
}

// L15685/90 call movement scripts before the palette starts to fade.
export function tavernTransfers(options, rows, scenes, ports) {
  const stairs = new Map([
    [15687, [800, 464]],
    [15692, [672, 1344]],
  ])
  return caveTransfers(
    options,
    rows,
    scenes,
    ports.map(([ip, feet]) => [ip, stairs.get(ip) ?? feet]),
  )
}
export function stairs(room, up) {
  const [x, y] = up ? [704, 560] : [704, 1312]
  const sign = up ? 1 : -1
  const moves = room.filter(
    ({ row }, i) => !i || leader(row).position[0] !== leader(room[i - 1].row).position[0],
  )
  const last = moves.slice(-(up ? 13 : 5))
  let delta = 0
  for (const [i, { row }] of last.entries()) {
    if (i) delta += (i % 2 ? 10 : 6) * sign
    assert.deepEqual(leader(row).position, [x + delta, y - delta], `stair ${i}`)
    if (i > 1) assert(Math.abs(row.atMs - last[i - 1].row.atMs - 100) < 90, `stair cadence ${i}`)
  }
  return last.map(({ row }) => leader(row).position)
}
export function marketField(ctx, source, views, sources, tavern) {
  const game = ctx.r.engine === 'game'
  const turning = tavern ? 'e2228' : 'e2245'
  const extras = new Set([...streetActors, ...departed, 'e2223', turning, 'e2242'])
  const audit = fieldCast(views, sources, source, game, extras)
  const service = capitalResidents(
    ctx,
    source,
    views.map(({ rooms }) => ({ rooms: rooms.filter((room) => room[0].pass.scene === 's127') })),
    sources,
  )
  assert(service.length && service.every((q) => q.id === 'e2223' && q.steps > 0))
  audit.push({ service })
  const city = [],
    steps = [],
    faces = []
  const path = views.map(({ rooms }, j) =>
    rooms.map((room, k) => {
      const scene = room[0].row.world.scene
      if (scene === 's100') city.push(checkStreet(room, sources, game))
      if (!j && (k === 1 || (!tavern && k === 2))) steps.push(stairs(room, k === 1))
      if (scene === 's127') audit.push({ waiter: waiter(room, game, source.commands) })
      if (scene === 's128') {
        const actor = sources.get(scene).get('e2242')
        for (const { pass } of room)
          assert.deepEqual(pixel(pass.actors.get('e2242').position, game), [actor.x, actor.y])
        for (const [, , d, f] of actorDraws(room, 'e2242'))
          assert(d === 'down' && [0, 1, 2, 3].includes(f))
      }
      if (scene === (tavern ? 's127' : 's128')) {
        const actor = sources.get(scene).get(turning)
        const show = actorDraws(room, turning)
        for (const [x, y, d, f] of show)
          assert.deepEqual([x, y, f], [actor.x, actor.y, directions.indexOf(d)])
        const poses = compact(room, ({ pass }) => {
          const q = pass.actors.get(turning)
          assert.deepEqual(pixel(q.position, game), [actor.x, actor.y])
          return q.facing
        })
        assert.deepEqual(poses, tavern ? ['down', 'right'] : ['right', 'left'])
        faces.push(poses)
      }
      return compact(room, ({ row }) => partyAt(row, [7, 2]))
    }),
  )
  return { audit, city, path, steps, faces }
}
// L16213 deliberately takes a non-isometric last step. PAL_NPCWalkTo
// snaps both coordinates when either remaining distance falls below 2*speed.
export function waiter(room, game, commands) {
  const route = []
  let x = 1008,
    y = 536
  for (const ip of [16202, 16203, 16207, 16209, 16210, 16213, 16214, 16215]) {
    const {
      opcode,
      operands: [i, j, h],
    } = commands[ip]
    assert([16, 17].includes(opcode))
    const tx = i * 32 + h * 16,
      ty = j * 16 + h * 8,
      speed = opcode === 17 ? 2 : 3
    while (x !== tx || y !== ty) {
      const {
        pos: [nx, ny],
        dir,
      } = stride([x, y], { ip, to: [tx, ty], speed }, game)
      route.push([x, y, nx, ny, directions[dir]])
      x = nx
      y = ny
    }
  }
  assert.deepEqual([x, y], [1008, 536])
  const points = compact(room, ({ pass }) => {
    const a = pass.actors.get('e2223')
    return [...pixel(a.position, game), a.facing]
  })
  let positions = route.flatMap(([x, y], i) =>
    x === points[0][0] && y === points[0][1] ? [i] : [],
  )
  assert(positions.length > 0)
  let distance = 0
  for (let i = 1; i < points.length; i++) {
    const [x, y, d] = points[i]
    if (x === points[i - 1][0] && y === points[i - 1][1]) {
      assert((x === 960 && y === 688 && d === 'left') || (x === 848 && y === 552 && d === 'up'))
      continue
    }
    positions = positions.flatMap((n) => {
      const [, , a, b, face] = route[n]
      return x === a && y === b && face === d ? [(n + 1) % route.length] : []
    })
    assert(positions.length, `waiter ${points[i - 1]} -> ${points[i]}`)
    distance++
  }
  assert(distance > 0)
  for (const [, , d, f] of actorDraws(room, 'e2223'))
    assert.equal(Math.floor(f / 3), directions.indexOf(d))
  return distance
}
