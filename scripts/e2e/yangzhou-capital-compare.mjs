import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { aftermath } from './mountain-aftermath.mjs'
import { confirm, runOrder } from './mountain-dialogue.mjs'
import { foot } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { changeRows, compact, leader } from './suzhou-world-draws.mjs'
import { capital, cow } from './yangzhou-capital.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'

const move = (leg) => fixedRoutePlan('game', leg).steps.map((s) => s.to)
const signed = (n) => (n > 32767 ? n - 65536 : n)
export function originalStairs(source) {
  const { commands, definitions, scenes } = source
  const entity = (id) => definitions.s107.entities.find((e) => e.id === `e${id}`)
  const body = (id) => entity(id).behaviors.trigger.default.flow.stages[0].body
  const gate = scenes.s107.eventObjects.find((e) => e.id === 1991)
  const threshold = (gate.triggerMode - 4) * 32 + 16
  const distance = ([x, y]) => Math.abs(x - gate.x) + 2 * Math.abs(y - gate.y)
  const entrance = entity(1991)
  assert.deepEqual(
    [gate.triggerLabel, threshold, entrance.pages[0].triggerActivation],
    ['L_15499', 48, { on: 'touch', range: 1 }],
  )
  assert.deepEqual(
    [commands[15499].sceneId, body(1991)[0].scene, body(1991)[0].transition.evidenceId],
    [113, 's112', 'pal-load-scene-15499'],
  )
  assert.deepEqual([gate.x, gate.y], foot([entrance.pos.col, entrance.pos.row]))
  const branch = source.spec === cow
  const walk = source.spec.walks
  const approach = branch ? [...move(walk[1]), ...move(walk[2])] : move(walk[1])
  const path = [...approach]
  const stairs = []
  for (const down of branch ? [false, true] : [false]) {
    const positions = [path.at(-1)]
    const start = down ? 36433 : 36421
    const facing = down ? 'down' : 'up'
    assert.deepEqual(positions[0], foot(down ? [83, 32] : [85, 37]))
    assert.deepEqual([commands[start].opcode, commands[start].operands], [21, [down ? 0 : 2, 0, 0]])
    const ops = body(down ? 1993 : 1992).flatMap((op) =>
      op.kind === 'repeat' ? Array(op.count).fill(op.body).flat() : [op],
    )
    assert.deepEqual(ops.shift(), { kind: 'setPartyFacing', facing })
    const offset = path.length + 1
    for (let ip = start + 1; ip < start + 11; ip += 2) {
      const [dx, dy, layer] = commands[ip].operands.map(signed)
      assert.deepEqual(
        [commands[ip].opcode, layer, commands[ip + 1].opcode, commands[ip + 1].operands[0]],
        [110, 0, 9, 0],
      )
      assert.deepEqual(ops.splice(0, 2), [
        { kind: 'nudgeParty', dx, dy },
        { kind: 'wait', ms: 100 },
      ])
      const [x, y] = positions.at(-1)
      positions.push([x + dx, y + dy])
    }
    assert.equal(ops.length, 0)
    assert.deepEqual(positions.at(-1), foot(down ? [85, 38] : [83, 31]))
    stairs.push({ start, facing, positions, offset })
    path.push(...positions.slice(1))
    if (!down) path.push(...move(walk.at(-1)))
  }
  const [x, y] = capital.end.position
  assert.deepEqual(path.at(-1), foot(source.spec.end.position))
  assert(path.every((p) => distance(p) >= threshold))
  assert.deepEqual([distance(foot([x, y])), distance(foot([x, y - 1]))], [64, 32])
  assert(move(source.spec.freshStep).every((p) => distance(p) >= threshold))
  return { path, stairs }
}
function post(ctx, source, views) {
  const { spec, commands } = source
  const atCow = spec === cow
  const runs = runOrder(ctx, [
    ['s109', 2035, 21154],
    ['s107', null, 21176],
    ...(atCow ? [['s107', 1994, 15807]] : []),
    ['s107', 1992, 36421],
    ...(atCow ? [['s107', 1993, 36433]] : []),
  ])
  const state = aftermath(ctx, true, true)
  const audio = bindBattleSounds(ctx.recording.events)
  for (const layer of [audio.requests, audio.sounds])
    assert.deepEqual(
      layer.map((e) => e.asset),
      atCow ? [177] : [],
    )
  const paths = views.flatMap((v) =>
    v.rooms.map((room) => compact(room, ({ row }) => partyAt(row, [7, 2]))),
  )
  const visible = paths[1]
  const route = compact(visible, (p) => p[0].slice(0, 2))
  const first = foot(spec.walks[1].start)
  const road = views[0].rooms[1]
  if (atCow) {
    assert.deepEqual([commands[15807].opcode, commands[15807].operands], [71, [177, 0, 0]])
    assert.deepEqual(actorDraws(road, 'e1994'), [[1232, 1416, 'down', 0]])
  }
  const { stairs, path } = originalStairs(source)
  assert.deepEqual(route, [first, ...path])
  const { story, r } = ctx
  if (!atCow) {
    const stop = road.find(({ row }) => row.id === r.markers.end.frameId)
    assert(stop, 'missing last capital road paint')
    for (const [id, pos] of [
      ['party', [83, 22]],
      ['party-member-1', [83, 25]],
    ]) {
      assert.deepEqual(actorDraws([stop], id), [[...foot(pos), 'up', 6]], `s107 standing ${id}`)
    }
  }
  const changes = changeRows(road, ({ row }) => leader(row).position)
  for (const [index, { start, facing, positions, offset }] of stairs.entries()) {
    const stair = story.causes.filter((c) => c.runId === runs[(atCow ? 3 : 2) + index].runId)
    if (r.engine === 'game')
      assert.deepEqual(
        compact(
          stair.filter((c) => c.phase === 'command'),
          (c) => c.ip,
        ),
        Array.from({ length: 12 }, (_, i) => start + i),
      )
    else
      assert.deepEqual(
        stair
          .filter((c) => c.phase === 'command')
          .map((c) => (c.occurrence.command.command ?? c.occurrence.command).kind),
        ['setPartyFacing', 'repeat', ...Array(5).fill(['nudgeParty', 'wait']).flat()],
      )
    // Each raw wait consumes a world tick. Anchor at the first
    // nudge so a turn at the entrance cannot hide a rushed climb.
    const steps = changes.slice(offset, offset + 5)
    assert.equal(steps.length, 5)
    for (const [i, { row }] of steps.entries()) {
      assert.deepEqual([leader(row).position, leader(row).facing], [positions[i + 1], facing])
      assert(Math.abs(row.atMs - steps[0].row.atMs - i * 100) < 90, `L${start} step ${i + 1}`)
    }
  }
  return { shared: { state, paths } }
}
async function compare(spec, g, r) {
  const source = await sideSource(
    spec,
    spec.visits.map((v) => [v.first, v.last, v.scene]),
  )
  const atCow = spec === cow
  return compareSide(g, r, source, (ctx, src) =>
    inspectScene(ctx, src, {
      inputs: atCow
        ? [
            ['face-cow', 'ask e1994'],
            ['cow', confirm],
          ]
        : [],
      lengths: [35, ...(atCow ? [41, 102, 1] : [135, 9]), ...(ctx.fresh ? [1] : [])],
      contacts: [
        ['s109', 'e2035', [74, 54, 0]],
        ...(atCow ? [['s107', 'e1994', [127, 51, 0]]] : []),
        ['s107', 'e1992', [85, 37, 0]],
        ...(atCow ? [['s107', 'e1993', [83, 32, 0]]] : []),
      ],
      track: 36,
      musicChanges: [['music-start', 12]],
      trackAt: (q) => (q.world.scene === 's107' ? 12 : 36),
      ports: [21154],
      transferLegs: [0],
      active: (id) => (['e2039', 'e2040'].includes(id) ? false : undefined),
      special: post,
    }),
  )
}
export const compareCapital = (g, r) => compare(capital, g, r)
export const compareCow = (g, r) => compare(cow, g, r)
