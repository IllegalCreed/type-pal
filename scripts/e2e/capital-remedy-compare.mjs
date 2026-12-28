import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { butterflies, gardenCast } from './capital-garden.mjs'
import { medicine } from './capital-medicine.mjs'
import { beat, poses, timedPath, walkPoses } from './capital-motion.mjs'
import { verifyRequestPath } from './capital-return-pages.mjs'
import { descend, estateStairs, stairHold } from './capital-stairs.mjs'
import { wake } from './capital-wake.mjs'
import { aftermath } from './mountain-aftermath.mjs'
import { confirm, objectState, runOrder } from './mountain-dialogue.mjs'
import { cameraAt } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { destination } from './suzhou-city-paths.mjs'
import { inspectCurtain } from './suzhou-curtain.mjs'
import {
  blackoutWindows,
  changeRows,
  compact,
  leader,
  member,
  pixel,
  renderPasses,
} from './suzhou-world-draws.mjs'
import { fieldCast } from './yangzhou-field-cast.mjs'

const plans = {
  108: {
    segments: [[18750, 18948, 's124']],
    lengths: [20, 16, 14, 45],
    scenes: ['s117', 's108', 's122', 's123', 's124'],
    inputs: Array(24).fill(['refuse-medicine', confirm]),
    contacts: [
      ['s117', 'e2152', [124, 114, 0]],
      ['s108', 'e1996', [94, 41, 0]],
      ['s122', 'e2202', [54, 14, 0]],
      ['s123', 'e2204', [49, 28, 0]],
    ],
    runs: [
      ['s117', 2152, 15591],
      ['s108', null, 17192, 'default', 'after-checkpoint'],
      ['s108', 1996, 15595],
      ['s122', null, 18260],
      ['s122', 2202, 15669],
      ['s123', null, 18014],
      ['s123', 2204, 15611],
      ['s124', null, 18750, 'legacy-001'],
    ],
    ports: [15591, 15595, 15611],
    transferLegs: [0, 1, 3],
    musicChanges: [
      ['music-start', 52],
      ['music-stop', 52],
    ],
  },
  109: {
    segments: [
      [18969, 18974, 's124'],
      [18975, 19047, 's125'],
    ],
    lengths: [6, 17, 45, 14, 5],
    scenes: ['s124', 's125', 's123', 's122', 's108'],
    inputs: [
      ['wake-jinyuan', 'ask e2209'],
      ['wake', confirm],
      ...Array(12).fill(['jinyuan', confirm]),
    ],
    contacts: [
      ['s124', 'e2209', [63, 7, 0]],
      ['s125', 'e2213', [71, 18, 0]],
      ['s123', 'e2203', [51, 6, 0]],
      ['s122', 'e2199', [68, 15, 0]],
    ],
    runs: [
      ['s124', 2209, 18969, 'legacy-001'],
      ['s125', null, 18975],
      ['s125', 2213, 15615],
      ['s123', null, 18014],
      ['s123', 2203, 15673],
      ['s122', null, 18260],
      ['s122', 2199, 15599],
      ['s108', null, 17192, 'default', 'after-checkpoint'],
    ],
    heldAfter: [1],
    ports: [15615, 15599],
    transferLegs: [1, 3],
    musicChanges: [['music-start', 52]],
  },
}
function arrival(cfg, rows, scenes, ports) {
  const cut = blackoutWindows(rows)[2]
  const lit = rows.slice(cut.end + 1, cut.to + 2)
  const points = Array.from({ length: 7 }, (_, i) => [792 - i * 4, 700 - i * 2])
  const moves = timedPath(lit, (q) => leader(q).position, points)
  let n = 0
  const cameras = new Map()
  for (const row of lit) {
    if (moves[n + 1] === row) n++
    cameras.set(row.id, cameraAt(points[n]))
  }
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 3)
  const masked = new Set()
  const fades = cuts.map((c, i) => {
    const [ip, feet] = ports[i]
    const from = i === 2 ? 3 : i
    assert.equal(cfg.commands[ip - 1].sceneId, Number(scenes[from + 1].slice(1)) + 1)
    assert.equal(cfg.commands[ip].opcode, 70)
    assert.equal(cfg.commands[ip + 1].opcode, 80)
    return inspectCurtain({
      game: cfg.game,
      rows,
      masked,
      cut: c,
      ip,
      scenes: scenes.slice(from, from + 2),
      departing: cameraAt(feet),
      incoming: cameraAt(destination(cfg.commands[ip].operands)),
      moving: i === 2 ? cameras : undefined,
    })
  })
  const transfer = { masked, fades }
  if (cfg.game) stairHold(rows, transfer.masked, true)
  return transfer
}
function morning(cfg, rows, scenes, ports) {
  const { game, commands } = cfg
  const cuts = blackoutWindows(rows)
  assert.equal(cuts.length, 3)
  assert.equal(commands[18972].sceneId, 126)
  const masked = new Set()
  const fade = inspectCurtain({
    game,
    rows,
    cut: cuts[0],
    ip: 18975,
    masked,
    scenes: ['s124', 's125'],
    departing: cameraAt([896, 560]),
    incoming: cameraAt([864, 576]),
    hold: true,
    firstFullInk: () => {
      const q = rows[cuts[0].to + 1]
      return [q.slots, q.marks]
    },
  })
  const stairs = descend(cfg, rows.slice(cuts[0].to + 1), scenes.slice(1), ports)
  return { masked: new Set([...masked, ...stairs.masked]), fades: [fade, ...stairs.fades] }
}
const seated = (y, fs) => fs.map((f) => [912, y, 0, f])
// L18950 moves Caiyi on odd Game ticks only (object 2208, opcode 17).
// Count the skipped call, each alternating stride and the four instructions
// following arrival. L18954 must put Jinyuan to sleep on that very draw.
function sleepDelay({ story }, room, path, asleep) {
  const tick = (sample) => room.find(({ row }) => row.id === sample.id).pass.tick
  const start = tick(path[0])
  const skip = start % 2
  const calls = story.causes.filter(
    (q) =>
      q.scene === 's124' &&
      q.channel === 'auto' &&
      q.actor === 2207 &&
      q.phase === 'command' &&
      q.ip >= 18950 &&
      q.ip <= 18954,
  )
  assert.deepEqual(
    calls.map((c) => [c.tick, c.ip]),
    Array.from({ length: 11 + skip }, (_, i) => [start + 1 + i, 18950 + Math.max(0, i - 6 - skip)]),
  )
  assert.equal(calls[0].command.opcode, 17)
  assert.deepEqual(calls.at(-1).command.operands, [2210, 0, 0])
  assert.equal(calls.at(-1).command.opcode, 22)
  for (let i = 1; i <= 4; i++) assert.equal(tick(path[i]), start + skip + 2 * i - 1)
  assert.equal(tick(asleep), start + skip + 11)
  return (11 + skip) * 100
}
function refusal(ctx, room, pages, requests) {
  const game = ctx.r.engine === 'game'
  const body = poses(room, game, 'e2210', [
    ...seated(584, [0, ...Array.from({ length: 14 }, (_, i) => i + 2)]),
    ...[581, 577, 573].map((y) => [912, y, 0, 15]),
    ...seated(572, [15, 16, 17, 18, 19, 20, 21, 15, 22]),
  ])
  const husband = poses(room, game, 'e2209', seated(552, [3, 2, 6, 5, 6, 8, 9, 0]))
  beat(body, 2, 6)
  beat(body, 14, 18)
  beat(body, 20, 25, 200)
  const path = poses(room, game, 'e2207', [
    [912, 568, 1, 3],
    ...walkPoses(4, 912, 568, -4, -2, 1),
    [896, 560, 2, 6],
    ...[562, 564, 568, 572, 574, 576].map((y) => [896, y, 2, 6]),
    [896, 576, 1, 3],
    [896, 576, 0, 0],
    ...walkPoses(25, 896, 576, -6, 3, 0),
    [736, 656, 0, 0],
    ...walkPoses(20, 736, 656, 6, 3, 3),
    [864, 720, 3, 9],
  ])
  beat(path, 1, 5, 200)
  beat(path, 6, 11)
  beat(path, 12, path.length - 1)
  const delay = game ? sleepDelay(ctx, room, path, husband.at(-1)) : 1100
  assert(Math.abs(husband.at(-1).atMs - path[0].atMs - delay) < 90)
  const page = (n) => pages[n - 1].frame
  assert.deepEqual(
    requests.map((q) => q.asset),
    [262, 141, 93],
  )
  for (const [i, t] of [body[3], body[20], husband[6]].entries())
    assert(Math.abs(requests[i].atMs - t.atMs) < 190)
  assert(page(1) < body[1].id && body[6].id < page(2) && body[7].id > page(2))
  assert(page(3) < body[13].id && body[13].id < page(4))
  assert(page(19) < body[14].id && body[18].id < page(20) && body[19].id > page(20))
  assert(body[25].id < page(21) && page(21) < body[26].id && body[26].id < page(22))
  assert(page(22) < path[0].id && path.at(-1).id < page(23))
  return {
    spill: body.map((q) => q.id),
    liu: husband.map((q) => q.id),
    exit: path.map((q) => q.id),
  }
}
function departure(ctx, room, pages) {
  const game = ctx.r.engine === 'game'
  const path = poses(room, game, 'e2214', [
    [896, 560, 0, 0],
    [896, 560, 3, 9],
    [896, 560, 0, 0],
    [902, 563, 3, 10],
    [912, 568, 3, 9],
    ...walkPoses(28, 912, 568, -6, 3, 0),
    [736, 656, 0, 0],
    ...walkPoses(20, 736, 656, 6, 3, 3),
    [864, 720, 3, 9],
  ])
  assert(
    pages[9].frame < path[1].id && path[2].id < pages[10].frame && pages[10].frame < path[3].id,
  )
  assert(path[34].id < pages[11].frame && path.at(-1).id < pages[12].frame)
  assert(Math.abs(path[2].atMs - path[1].atMs - 600) < 90)
  beat(path, 3, 34)
  beat(path, 35, path.length - 1)
  return { exit: path.map((q) => q.id) }
}
function camera(rows) {
  const bed = rows.filter((q) => q.lit && q.world.scene === 's124')
  const plan = Array.from({ length: 23 }, (_, i) => [608 + 8 * i, 576 - 6 * i])
  const start = bed.findIndex((q) => q.world.camera[0] === 608)
  const end = bed.findIndex((q) => q.world.camera[0] === 512)
  assert(start > 0 && end > start)
  const pan = changeRows(bed.slice(start, end), (q) => q.world.camera)
  assert.deepEqual(
    pan.map((q) => q.world.camera),
    plan,
  )
  assert(Math.abs(pan[1].atMs - pan[0].atMs - 200) < 90)
  beat(pan, 1, 22)
  const at = new Map(bed.slice(start, end).map((q) => [q.id, q.world.camera]))
  const stop = bed.find(
    (q) =>
      q.world.camera[0] >= 608 &&
      q.cast.some((a) => a.id === 'party' && a.frame === 6 && a.position[0] === 768),
  )
  assert(stop.id > pan[0].id && stop.id <= pan[1].id && pan[1].atMs - stop.atMs < 120)
  return { stop: stop.id, at }
}
function renderedCrew(row) {
  return row.cast
    .filter((a) => member(a.id))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((a) => {
      const lead = a.id === 'party'
      assert.equal(a.asset, lead ? 7 : 2)
      const pose = ['down', 'left', 'up', 'right'][Math.floor(a.frame / 3)]
      return [...a.position, pose]
    })
}
function validate(ctx, source, views, cast, pages) {
  const game = ctx.r.engine === 'game'
  const first = source.spec.fragment === '108'
  const runs = runOrder(
    ctx,
    plans[ctx.r.fragment].runs.filter(([, , ip]) => game || ![18260, 18014].includes(ip)),
  )
  if (!first) {
    const descent = plans[109].runs
      .slice(2)
      .filter(([, owner, ip]) => game || owner !== null || source.commands[ip].op !== 'end')
    verifyRequestPath(ctx, { ...source, stage: plans[109] }, descent, runs.slice(2))
  }
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  assert.equal(sounds.length, first ? 3 : 0)
  const fixed = fieldCast(
    views,
    cast,
    source,
    game,
    new Set([...butterflies, 'e2208', 'e2207', 'e2209', 'e2210', 'e2214']),
  )
  const garden = gardenCast(ctx, source, views, cast)
  const stairs = estateStairs(views[0], first)
  const room = views[0].rooms.find((v) => v[0].pass.scene === (first ? 's124' : 's125'))
  const acts = first ? refusal(ctx, room, pages, requests) : departure(ctx, room, pages)
  const state = []
  for (const [scene, n, initial, start, finish] of [
    ['s124', 2207, 0, 0, 0],
    ['s124', 2209, 0, 1, 0],
    ['s124', 2210, 0, 0, 0],
    ['s125', 2214, 2, 2, 0],
    ['s118', 2169, 0, 2, 0],
    ['s118', 2165, 2, 2, 0],
    ['s118', 2166, 2, 2, 0],
    ['s108', 2005, 0, 0, 2],
  ]) {
    const pair = [JSON.parse(ctx.original), ctx.save].map((w) => objectState(w, scene, n, initial))
    assert.deepEqual(pair, [start, first ? start : finish], `e${n}`)
    state.push([n, ...pair])
  }
  const pose = views.flatMap((v) => v.rooms.map((a) => compact(a, ({ row }) => renderedCrew(row))))
  const kit = aftermath(ctx, true, true)
  return {
    shared: { kit, stairs, state, pose },
    runIds: runs.map((r) => r.runId),
    fixed,
    garden,
    acts,
  }
}
function roomCamera(row) {
  const [x, y] = row.world.camera
  const lead = leader(row)
  if (lead && lead.position[0] === x + 160 && lead.position[1] === y + 112) return true
  const n = (x - 608) / 8
  return (
    row.world.scene === 's124' &&
    Number.isInteger(n) &&
    n > 0 &&
    n <= 22 &&
    y === 576 - 6 * n &&
    (n === 22 ? !lead : lead?.position[0] === 768 && lead.position[1] === 688)
  )
}
export function remedySource(spec) {
  const args = spec === medicine ? { ...spec, cameraOk: roomCamera } : spec
  return sideSource(args, plans[spec.fragment].segments)
}
export function inspectRemedy(ctx, source) {
  const { spec } = source
  const plan = plans[spec.fragment]
  const first = spec.fragment === '108'
  const pan = first ? camera(ctx.rows) : null
  const limit = (n) => ctx.r.pages[n - 1].readyFrame
  const swap = first ? ctx.rows.find((q) => q.cast.some((a) => a.id === 'e2207'))?.id : null
  const key = first ? 'e2207' : 'e2214'
  const end = ctx.rows.findLast((q) => q.cast.some((a) => a.id === key))?.id
  assert(end)
  if (first) assert(swap > limit(22) && swap < end && end < limit(23))
  // Even after passing the bottom of the viewport, the actor must
  // reach the threshold and take exactly one final beat before hiding.
  const review = renderPasses(ctx.story)
  const room = ctx.rows.filter((q) => q.lit && q.world.scene === (first ? 's124' : 's125'))
  const exit = room.find((q) => q.id > end && !review(q).actors.get(key)?.visible)
  assert(exit)
  const last = room.filter((q) => q.id < exit.id && q.id > end)
  assert(last.length)
  const reviewAt = renderPasses(ctx.story)
  const arrive = last.find(
    (q) =>
      pixel(reviewAt(q).actors.get(key).position, ctx.r.engine === 'game').join(',') === '864,720',
  )
  assert(arrive && Math.abs(exit.atMs - arrive.atMs - 100) < 90, 'wrong threshold timing')
  const active = (id, row, _pass, fresh) => {
    if (['e2208', 'e2206', 'e2211'].includes(id)) return false
    if (id === 'e2209') return true
    if (!first && id === 'e2005') return true
    if (id === 'e2210') return first && !fresh && row.id < swap
    if (id === key) return !fresh && (!first || row.id >= swap) && row.id < exit.id
  }
  const changes = new Map()
  if (first) {
    const layer = room.find((q) => q.cast.some((a) => a.id === 'e2210' && a.frame === 4))
    assert(layer)
    const op = source.commands[18775]
    assert.deepEqual([op.opcode, ...op.operands], [126, 2211, 0, 0])
    changes.set(layer, [['e2210', op.operands[1]]])
  }
  const cameraOk = (q) => {
    const p = pan?.at.get(q.id) ?? cameraAt(leader(q).position)
    return q.world.camera.every((n, i) => n === p[i])
  }
  return inspectScene(
    ctx,
    { ...source, spec: { ...spec, cameraOk } },
    {
      ...plan,
      layerChanges: changes,
      active,
      track: spec.track,
      transitions: first ? arrival : morning,
      trackAt: first
        ? (q, i) =>
            q.world.scene === 's117'
              ? 24
              : q.world.scene === 's124' && (i || q.id >= pan.stop)
                ? 0
                : 52
        : (q) => (q.world.scene === 's108' ? 52 : 0),
      lengths: [...plan.lengths, ...(ctx.fresh ? [1] : [])],
      special: (c, _, ...args) => validate(c, source, ...args),
    },
  )
}
export const compareMedicine = async (g, r) =>
  compareSide(g, r, await remedySource(medicine), inspectRemedy)
export const compareWake = async (g, r) =>
  compareSide(g, r, await remedySource(wake), inspectRemedy)
