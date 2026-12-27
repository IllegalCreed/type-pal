import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { destination, quadrant } from './suzhou-city-paths.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { compact, directions, pixel } from './suzhou-world-draws.mjs'
import { eavesAudio } from './yangzhou-eaves.mjs'
import { actorDraws, partyAt } from './yangzhou-field-cast.mjs'
import { rooftopWindow } from './yangzhou-window.mjs'

function night(id) {
  const n = Number(id.slice(1))
  if (n >= 1732 && n <= 1748) return n === 1741
  if (n === 1758 || n === 1759) return false
}

function movement(commands) {
  const path = [[752, 248]],
    poses = []
  for (const ip of [13447, 13448, 13451, 13452]) {
    const { opcode, operands } = commands[ip]
    assert.equal(opcode, ip === 13452 ? 16 : 130)
    const speed = opcode === 16 ? 3 : 8
    const [u, v] = destination(operands)
    let frame = 0
    for (let i = 0; i < 50; i++) {
      const [x, y] = path.at(-1)
      if (x === u && y === v) break
      const dx = u - x,
        dy = v - y
      assert.equal(Math.abs(dx), Math.abs(dy) * 2)
      const d = quadrant(dx, dy)
      const next =
        Math.abs(dy) < speed * 2
          ? [u, v]
          : [x + 2 * speed * Math.sign(dx), y + speed * Math.sign(dy)]
      path.push(next)
      frame = next[0] === u ? 0 : (frame + 1) % 4
      poses.push([ip, ...next, directions[d], frame])
    }
    assert.deepEqual(path.at(-1), [u, v])
  }
  assert.deepEqual(
    [path[17], path[51], path.at(-1), poses.length],
    [[480, 144], [1024, 416], [1136, 360], 69],
  )
  return { path, poses }
}

function animal(ctx, source, room, runs) {
  const { r, recording, steps, story } = ctx,
    game = r.engine === 'game'
  const sounds = recording.events.filter((q) => q.kind === 'sfx-request' && q.asset === 178)
  assert.deepEqual(
    sounds.map((q) => q.asset),
    [178, 178],
  )
  for (const [i, e] of sounds.entries()) {
    const before = steps.walks[2 + i].at(-1),
      after = steps.walks[3 + i][0]
    assert(before.order < runs[i].order && runs[i].order < after.order)
    const leaf = story.causes.find(
      (q) =>
        q.runId === runs[i].runId &&
        q.phase === 'command' &&
        (game ? q.ip === 13441 + i * 4 : q.occurrence.command.command?.asset === 'sound.pal.178'),
    )
    assert(leaf && leaf.atMs <= e.atMs && e.atMs - leaf.atMs < 150)
    const started = recording.events.filter((q) => q.kind === 'sfx-start' && q.cue === e.cue)
    assert.deepEqual(
      started.map((q) => q.asset),
      [178],
    )
  }
  const { path, poses } = movement(source.commands)
  const seen = compact(room, ({ pass }) => pixel(pass.actors.get('e1622').position, game))
  assert.deepEqual(seen, path, 'every step including those outside the camera')
  const pictures = actorDraws(room, 'e1622')
  assert.deepEqual(pictures[0], [752, 248, 'down', 16])
  const frames = []
  let j = 0
  for (const { row, pass } of room) {
    const state = pass.actors.get('e1622'),
      point = pixel(state.position, game)
    if (point[0] !== path[j][0] || point[1] !== path[j][1]) {
      const [, x, y, facing, local] = poses[j++]
      assert.deepEqual([...point, state.facing], [x, y, facing])
      const paint = row.cast.find((a) => a.id === 'e1622')
      if (paint)
        assert.deepEqual(
          [paint.facing, paint.frame],
          [facing, directions.indexOf(facing) * 4 + local],
        )
      frames.push([row.id, row.atMs])
    }
  }
  assert.equal(j, poses.length)
  for (let i = 1; i < frames.length; i++)
    if (i !== 17) {
      const ms = frames[i][1] - frames[i - 1][1]
      assert(Math.abs(ms - 100) < 85, `animal stride ${i} at ${ms}`)
    }
  const turns = []
  for (const [i, index, direction] of [
    [0, 0, 'up'],
    [1, 17, 'right'],
  ]) {
    const frame = directions.indexOf(direction) * 4
    const turn = room.find(({ row }) =>
      row.cast.some(
        (a) =>
          a.id === 'e1622' &&
          a.facing === direction &&
          a.frame === frame &&
          a.position[0] === path[index][0] &&
          a.position[1] === path[index][1],
      ),
    )
    assert(turn, `missing contact turn ${i}`)
    const { row } = turn
    const start = frames[index][1]
    assert(row.atMs <= sounds[i].atMs && sounds[i].atMs < start)
    assert(Math.abs(start - row.atMs - 200) < 85, 'contact turn must precede movement by two ticks')
    turns.push(row.id)
  }
  const landed = (i) => story.events.find((e) => e.order === steps.walks[i][0].order).atMs
  assert(landed(3) > frames[16][1] && landed(4) > frames.at(-1)[1])
  return { pictures, frames, turns }
}
function world(ctx) {
  const { r, save, original } = ctx
  const old = JSON.parse(original)
  assert.deepEqual(r.before, r.after)
  assert.deepEqual(r.before.party, ['lin-yueru', 'li-xiaoyao'])
  assert.deepEqual(stock(save), stock(old))
  if (save.gs) {
    const { gs } = save
    const cat = gs.allEventObjects[1622]
    assert.deepEqual(
      [
        gs.partyMembers,
        gs.wNumScene,
        gs.party,
        gs.nightPalette,
        gs.wNumMusic,
        gs.wNumBattleMusic,
        gs.wNumBattleField,
      ],
      [[2, 0], 88, { x: 336, y: 1688, facing: 'left' }, true, 36, 38, 31],
    )
    assert.deepEqual(
      [cat.sState, cat.x, cat.y, cat.facing, cat.triggerMode, cat.scriptedFrame, cat.autoCursor.ip],
      [2, 1136, 360, 'down', 0, 16, 13455],
    )
    assert.deepEqual(gs.PlayerRolesRuntime, old.gs.PlayerRolesRuntime)
    for (const n of [1755, 1756]) assert.equal(gs.allEventObjects[n].sState, 1)
  } else {
    const script = save.world.script
    assert.deepEqual(save.world.party, old.world.party)
    assert.equal(save.world.ambience, 'night')
    assert.deepEqual(script.entityPos.s085.e1622, { col: 58, row: -13, height: 0 })
    const cat = script.behaviors.entities.s085.e1622
    assert.deepEqual(
      [cat.triggerActivation, cat.auto.cursor.behavior, cat.auto.cursor.at.kind],
      [{ kind: 'disabled' }, 'legacy-002', 'completed'],
    )
    for (const id of ['e1755', 'e1756']) assert.equal(script.entityState.s093[id], 1)
  }
}

function crossings(ctx, source, views) {
  const { r, story, steps } = ctx,
    game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((q) => (game ? [q.actor, q.ip] : [q.author?.entity, q.stage])),
    game
      ? [
          [1755, 13365],
          [1724, 12990],
          [null, 13868],
          [1622, 13439],
          [1622, 13443],
          [1619, 13147],
          [1788, 13131],
        ]
      : [
          ['e1755', 'initial'],
          ['e1724', 'initial'],
          [undefined, 'initial'],
          ['e1622', 'initial'],
          ['e1622', 'legacy-002'],
          ['e1619', 'initial'],
          ['e1788', 'initial'],
        ],
  )
  const ask = [...steps.delivered].find(([a]) => a.reason === 'open e1755')[1]
  assert(
    steps.walks[0].at(-1).order < ask.order &&
      ask.order < runs[0].order &&
      runs[0].order < steps.walks[1][0].order,
  )
  const [lobby, eaves] = views[0].rooms
  const doors = ['e1755', 'e1756'].map((id) => actorDraws(lobby, id))
  assert.deepEqual(doors, [
    [
      [736, 480, 'down', 0],
      [736, 480, 'down', 1],
    ],
    [
      [752, 488, 'down', 0],
      [752, 488, 'down', 1],
    ],
  ])
  const party = views.flatMap((v) =>
    v.rooms.map((room) => compact(room, ({ row }) => partyAt(row, [7, 2]))),
  )
  assert.deepEqual(party[0][0], [
    [752, 504, 'right'],
    [800, 528, 'left'],
  ])
  const { pictures, frames, turns } = animal(ctx, source, eaves, runs.slice(3, 5))
  const { emitted } = eavesAudio(ctx, source)
  assert(emitted.some((q) => q.id === 'e1623'))
  world(ctx)
  return { shared: { party, doors, pictures }, pictures, animalFrames: frames, turns, emitted }
}

export async function compareWindow(game, reforge) {
  const source = await sideSource(rooftopWindow, [])
  return compareSide(game, reforge, source, (ctx, src) =>
    inspectScene(ctx, src, {
      inputs: [['open-window', 'open e1755']],
      lengths: [4, 2, 18, 20, 4, 10, ...(ctx.fresh ? [1] : [])],
      contacts: [
        ['s093', 'e1755', [53, 8, 0]],
        ['s093', 'e1724', [53, 6, 0]],
        ['s085', 'e1622', [41, -10, 0]],
        ['s085', 'e1622', [26, -5, 0]],
        ['s085', 'e1619', [22, -5, 0]],
        ['s098', 'e1788', [43, 17, 0]],
      ],
      lighting: [Object.keys(rooftopWindow.maps).map((s) => [s, 'night']), [['s087', 'night']]],
      track: 36,
      ports: [12990, 13147, 13131],
      transferLegs: [1, 4, 5],
      active: night,
      special: crossings,
    }),
  )
}
