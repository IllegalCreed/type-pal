import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { lore } from './miao-cavern.mjs'
import { checkHolds, holdPlan } from './miao-holds.mjs'
import { existing, travelKit } from './miao-home-compare.mjs'
import { partyOrigins } from './miao-pans.mjs'
import { touchStride } from './miao-touch-stride.mjs'
import { confirm, objectState, runOrder } from './mountain-dialogue.mjs'
import { actorStage, checkProgram } from './shushan-pillar-script.mjs'
import { verifyStoryPartyMotion } from './story-motion-contract.mjs'
import { foot, sprite } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { heroes } from './suzhou-cave-gains.mjs'
import { compact, directions } from './suzhou-world-draws.mjs'
import { partyAt } from './yangzhou-field-cast.mjs'

const scene = 's184'
const script = [scene, 3013, 26640]
const anchors = [
  26642, 26663, 26668, 26673, 26679, 26685, 26690, 26695, 26697, 26701, 26705, 26709, 26713, 26715,
  26719, 26726, 26730, 26735, 26740, 26744, 26749, 26753, 26755, 26759, 26764, 26767, 26774, 26780,
]
export function lorePlan(source) {
  const { commands, groups } = source
  const { body } = actorStage(source, script)
  const waits = holdPlan(source, script, 26784)
  const turns = []
  const moves = []
  for (let ip = script[2]; ip <= 26784; ip++) {
    const { opcode, operands } = commands[ip]
    if (opcode === 21) turns.push([ip, ...operands])
    if (opcode === 123) {
      const [x, y, half] = operands
      moves.push([x + y + half, y - x])
    }
  }
  assert.deepEqual(
    groups.map((g) => g.rows[0].ip),
    anchors,
  )
  assert.deepEqual(moves, [
    [94, 52],
    [94, 45],
    [88, 45],
    [88, 41],
  ])
  assert.deepEqual(
    body.filter((c) => c.kind === 'moveParty').map((c) => [c.to.col, c.to.row, c.speed]),
    moves.map((p) => [...p, 'run']),
  )
  assert.deepEqual(
    body
      .filter((c) => c.kind === 'setPartyFacing')
      .map((c) => [directions.indexOf(c.facing), c.gesture ?? 0, c.member ?? 0]),
    turns.map((q) => q.slice(1)),
  )
  assert.deepEqual(body.at(-1), { kind: 'setParty', members: ['li-xiaoyao', 'anu'] })
  return { moves, waits, turns }
}

function approach(rooms, commands, game) {
  // Adjacent 0x7b runs consume their common corner in one update.
  // The last stride of a run followed by a wait is fully visible.
  const feet = [foot([99, 52]), foot([98, 52])]
  let x = 98,
    y = 52
  for (const ip of [26643, 26644, 26645, 26655]) {
    const [a, b, h] = commands[ip].operands
    const col = a + b + h,
      row = b - a
    for (let i = 0; x !== col || y !== row; i++) {
      assert(i < 8)
      x += Math.sign(col - x)
      y += Math.sign(row - y)
      if (x !== col || y !== row || commands[ip + 1].opcode !== 123) feet.push(foot([x, y]))
    }
  }
  feet.push(foot([88, 42]))
  assert.deepEqual(
    compact(rooms, ({ row }) => sprite(row).position),
    feet,
  )
  const at = (v, [x, y]) => sprite(v.row).position.join() === foot([x, y]).join()
  const scanning = rooms.filter((v) => at(v, [88, 45]))
  assert.deepEqual(
    compact(scanning, ({ row }) => {
      const [anu, li] = partyAt(row, [5, 2])
      assert.deepEqual(li, [...foot([91, 45]), 'left'])
      return anu[2]
    }),
    ['left', 'right', 'up', 'left', 'up'],
  )
  const atChest = rooms.filter((v) => at(v, [88, 41]))
  const poses = compact(atChest, ({ row }) => {
    const anu = sprite(row),
      li = sprite(row, 'party-member-1')
    assert.deepEqual([anu.position, li.position], [foot([88, 41]), foot([88, 44])])
    assert.equal(li.facing, directions[Math.floor(li.frame / 3)])
    return [anu.asset, li.asset, anu.facing, anu.frame, li.frame]
  })
  // L26776 points only the follower up. Game also writes its logical
  // direction register. Both engines leave the leader's picture down.
  assert.deepEqual(poses, [
    [5, 2, 'up', 6, 6],
    [5, 2, 'down', 0, 6],
    [5, 2, 'left', 3, 6],
    [5, 2, 'down', 0, 6],
    [5, 2, 'down', 0, 0],
    [5, 2, game ? 'up' : 'down', 0, 6],
    [2, 5, game ? 'up' : 'down', 0, 6],
  ])
  return compact(rooms, ({ row }) =>
    ['party', 'party-member-1'].map((id) => {
      const a = sprite(row, id)
      const direction = directions[Math.floor(a.frame / 3)]
      if (!game || id !== 'party' || !at({ row }, [88, 41])) assert.equal(a.facing, direction)
      return [a.asset, ...a.position, direction]
    }),
  )
}

function review(ctx, source, views, actors, pages) {
  const [run] = runOrder(ctx, [script])
  checkProgram(ctx, source, [run], [script])
  if (ctx.r.engine === 'reforge') {
    const moves = verifyStoryPartyMotion(partyOrigins(ctx.story))
    assert.deepEqual(
      moves.map((m) => m.commits.length),
      [4, 7, 6, 4],
    )
  }
  const waits = checkHolds(ctx, run, lorePlan(source).waits)
  const prior = JSON.parse(ctx.original)
  const before = travelKit(prior, [4, 0]),
    after = travelKit(ctx.save, [0, 4])
  assert.deepEqual([ctx.r.before, ctx.r.after], [before, after])
  assert.deepEqual(after, { ...before, party: ['li-xiaoyao', 'anu'] })
  assert.deepEqual(
    heroes(ctx.save, after.party, [0, 4]),
    heroes(prior, before.party, [4, 0]).reverse(),
  )
  const frame = (f, n) =>
    f.gs
      ? f.gs.allEventObjects[n].scriptedFrame
      : (f.sceneRuntime[scene]?.entities?.[`e${n}`]?.fixedFrame ?? 0)
  assert.deepEqual(
    [prior, ctx.save].map((f) => [
      objectState(f, scene, 3013, 1),
      objectState(f, scene, 3012, 2),
      frame(f, 3012),
    ]),
    [
      [1, 2, 0],
      [0, 2, 1],
    ],
  )
  const opened = compact(
    ctx.rows.filter((r) => sprite(r, 'e3012')),
    (r) => sprite(r, 'e3012').frame,
  )
  assert.deepEqual(opened, [0, 1])
  const { requests, sounds } = bindBattleSounds(ctx.recording.events)
  for (const list of [requests, sounds])
    assert.deepEqual(
      list.map((q) => q.asset),
      [78],
    )
  const reveal = ctx.rows.find((r) => sprite(r, 'e3012')?.frame === 1)
  const hold = waits.find((q) => q.ip === 26658)
  assert.equal(reveal.id, hold.first)
  assert(
    reveal.atMs < requests[0].atMs &&
      requests[0].atMs <= sounds[0].atMs &&
      sounds[0].atMs < pages[1].atMs,
  )
  for (const view of views)
    for (const { row } of view.rooms[0]) {
      for (const a of row.cast) {
        if (!a.id.startsWith('e')) continue
        const raw = actors.get(scene).get(a.id)
        assert(!raw.autoLabel)
        assert.deepEqual([a.asset, a.position, a.facing], [raw.spriteNum, [raw.x, raw.y], 'down'])
        if (a.id !== 'e3012') assert.equal(a.frame, frame(prior, raw.id))
      }
    }
  const { mapped, landings } = touchStride(
    ctx.story,
    !!ctx.save.gs,
    views[0].rooms[0],
    [4, 7, 6, 4],
  )
  const path = approach(views[0].rooms[0], source.commands, !!ctx.save.gs)
  const poses = pages.map((p, i) => {
    const row = ctx.rows.find((q) => q.id === p.frame)
    if (i === 0) assert.deepEqual(sprite(row).position, foot([98, 52]))
    else {
      assert.deepEqual(sprite(row).position, foot([88, 41]))
      assert.equal(sprite(row, 'e3012').frame, 1)
      assert.deepEqual(
        [sprite(row).frame, sprite(row, 'party-member-1').frame],
        [i <= 2 ? 6 : i === 4 ? 3 : 0, i === 26 ? 0 : 6],
      )
    }
    return ['party', 'party-member-1'].map((id) => [
      sprite(row, id).asset,
      ...sprite(row, id).position,
      mapped.get(row) ? [sprite(row, id).facing, 'raised'] : sprite(row, id).frame,
    ])
  })
  const restore = ctx.fresh ? compact(ctx.reloaded, (row) => partyAt(row, [2, 5])) : []
  return { shared: { path, poses, restore, after }, waits, landings }
}

export async function compareLore(game, reforge) {
  const src = await sideSource(lore, [[26640, 26784, scene]])
  return compareSide(game, reforge, src, (ctx, source) => {
    const prior = JSON.parse(ctx.original)
    assert.deepEqual(
      ctx.r.pages.map((p) => [p.id, p.scene]),
      anchors.map(() => ['missing-pearl', scene]),
    )
    return inspectScene(ctx, source, {
      inputs: anchors.map(() => ['missing-pearl', confirm]),
      lengths: [1, 1, ...(ctx.fresh ? [1] : [])],
      contacts: [[scene, 'e3013', [98, 52, 0]]],
      track: 36,
      ports: [],
      active: (id, row) => existing(prior, source, id, row),
      special: review,
    })
  })
}
