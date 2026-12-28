import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { quay } from './capital-quay.mjs'
import { fixedRoutePlan } from './fixed-route-plan.mjs'
import { aftermath } from './mountain-aftermath.mjs'
import { runOrder } from './mountain-dialogue.mjs'
import { foot } from './story-world-frames.mjs'
import { bindBattleSounds } from './suzhou-battle-contract.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { changeRows, compact, leader } from './suzhou-world-draws.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'

function transitions(config, rows, scenes, ports) {
  const change = rows.findIndex((q) => q.world?.scene === 's111')
  assert(change > 0)
  const gate = caveTransfers(config, rows.slice(0, change), scenes.slice(0, 2), ports.slice(0, 1))
  const last = rows[change - 1]
  if (config.game && last.effects.held) {
    const before = rows[change - 2]
    assert(
      before.lit &&
        !last.black &&
        last.effects.paletteFade == null &&
        last.atMs - before.atMs < 120,
    )
    assert.deepEqual(
      [last.pixels, last.world, last.slots, last.marks],
      [before.pixels, before.world, [], []],
    )
    gate.masked.add(last)
  }
  return gate
}
export function checkApproach(ctx, source, views, sources) {
  const { commands, definitions, spec } = source
  const game = ctx.r.engine === 'game'
  const [gate, road] = views[0].rooms
  const [, run] = interactiveRuns(ctx.story, game)
  const body = definitions.s112.entities.find((a) => a.id === 'e2089').behaviors.trigger.default
    .flow.stages[0].body
  const actions = body.flatMap((q) =>
    q.kind === 'repeat' ? Array(q.count).fill(q.body).flat() : [q],
  )
  const ops = ctx.story.causes.filter((c) => c.phase === 'command' && c.runId === run.runId)
  if (game)
    assert.deepEqual(
      compact(ops, (c) => c.ip),
      Array.from({ length: 14 }, (_, i) => 36445 + i),
    )
  else
    assert.deepEqual(
      ops.map((c) => (c.occurrence.command.command ?? c.occurrence.command).kind),
      ['setPartyFacing', 'repeat', ...Array(6).fill(['nudgeParty', 'wait']).flat()],
    )
  assert.deepEqual(actions.shift(), { kind: 'setPartyFacing', facing: 'up' })
  const path = [foot([146, 70]), ...fixedRoutePlan('game', spec.walks[1]).steps.map((s) => s.to)]
  const moves = changeRows(road, (v) => leader(v.row).position)
  const first = path.length
  for (let i = 0; i < 6; i++) {
    const ip = 36446 + i * 2
    const [dx, dy, dz] = commands[ip].operands.map((n) => (n << 16) >> 16)
    assert.deepEqual(
      [commands[ip].opcode, dz, commands[ip + 1].opcode, commands[ip + 1].operands[0]],
      [110, 0, 9, 0],
    )
    assert.deepEqual(actions.splice(0, 2), [
      { kind: 'nudgeParty', dx, dy },
      { kind: 'wait', ms: 100 },
    ])
    const [x, y] = path.at(-1)
    path.push([x + dx, y + dy])
    const { row } = moves[first + i]
    assert.equal(leader(row).facing, 'up')
    assert(Math.abs(row.atMs - moves[first].row.atMs - i * 100) < 90, 'L36445 stair rhythm')
  }
  assert.equal(actions.length, 0)
  assert.deepEqual(
    moves.slice(0, path.length).map((v) => leader(v.row).position),
    path,
  )
  const actor = sources.get('s112').get('e2109')
  assert.equal(actor.autoLabel, 'L_20902')
  const frames = new Set(
    commands
      .slice(20902, 20923)
      .filter((c) => c.opcode === 20)
      .map((c) => c.operands[0]),
  )
  const casts = actorDraws(road, 'e2109')
  for (const [x, y, facing, frame] of casts) {
    assert.deepEqual([x, y, facing], [actor.x, actor.y, 'down'])
    assert(frames.has(frame), 'unknown performer pose')
  }
  assert(casts.length)
  return [
    compact(gate, ({ row }) => partyAt(row, [7, 2])),
    compact(road, ({ row }) => partyAt(row, [7, 2])),
  ]
}

function atDock(ctx, source, views, sources) {
  runOrder(ctx, [
    ['s107', 1991, 15499],
    ['s112', 2089, 36445],
    ['s112', 2086, 15697],
  ])
  const state = aftermath(ctx, true, true)
  const sound = bindBattleSounds(ctx.recording.events)
  assert.deepEqual([sound.requests, sound.sounds], [[], []])
  const path = checkApproach(ctx, source, views, sources)
  fieldCast(views, sources, source, ctx.r.engine === 'game', new Set(['e2109', 'e2072']))
  const [, , dock] = views[0].rooms
  const road = views[0].rooms[1]
  const crossing = road.at(-1).row
  const arrival = dock[0].row
  assert.deepEqual(
    [crossing.world.camera, arrival.world.camera],
    [
      [224, 1232],
      [224, 1232],
    ],
  )
  assert.deepEqual(leader(arrival).position, foot([96, 72]))
  assert.deepEqual(partyAt(crossing, [7, 2]), partyAt(arrival, [7, 2]))
  const boat = views.flatMap((v) => v.rooms.map((q) => actorDraws(q, 'e2072')))
  for (const poses of boat)
    for (const [x, y, facing, frame] of poses) {
      assert.deepEqual([x, y, facing], [1296, 968, 'down'])
      assert([0, 1].includes(frame))
    }
  path.push(compact(dock, ({ row }) => partyAt(row, [7, 2])))
  return { shared: { state, path }, boat }
}

export async function compareQuay(game, reforge) {
  return compareSide(game, reforge, await sideSource(quay, []), (ctx, source) =>
    inspectScene(ctx, source, {
      inputs: [],
      lengths: [1, 2, 72, 63, ...(ctx.fresh ? [1] : [])],
      contacts: [
        ['s107', 'e1991', [83, 21, 0]],
        ['s112', 'e2089', [146, 68, 0]],
        ['s112', 'e2086', [96, 72, 0]],
      ],
      track: 12,
      chapterEntry: true,
      ports: [15499],
      transferLegs: [0],
      transitions,
      active: () => undefined,
      special: atDock,
    }),
  )
}
