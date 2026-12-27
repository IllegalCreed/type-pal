import assert from 'node:assert/strict'
import { compareSide, inspectScene, sideSource } from './baihe-side-evidence.mjs'
import { executable } from './script-execution-contract.mjs'
import { asset, cameraAt, foot, hasInk, sprite } from './story-world-frames.mjs'
import { stock } from './suzhou-battle-contract.mjs'
import { caveTransfers } from './suzhou-cave-stage.mjs'
import { interactiveRuns } from './suzhou-fixed-walk.mjs'
import { script } from './suzhou-tournament-stage.mjs'
import { changeRows, compact } from './suzhou-world-draws.mjs'
import { eavesAudio } from './yangzhou-eaves.mjs'
import { actorDraws, fieldCast, partyAt } from './yangzhou-field-cast.mjs'
import { changesFor } from './yangzhou-night-compare.mjs'
import { pickup } from './yangzhou-pickup.mjs'

const caller = 'pick up e1630'
const party = ['li-xiaoyao', 'lin-yueru']

function receipt(ctx, source) {
  const { r, story, steps, recording } = ctx,
    game = r.engine === 'game'
  const runs = interactiveRuns(story, game)
  assert.deepEqual(
    runs.map((q) => (game ? [q.actor, q.ip] : [q.author?.entity, q.stage])),
    game
      ? [
          [1630, 14041],
          [1625, 12940],
          [1573, 12974],
          [1547, 12982],
        ]
      : [
          ['e1630', 'initial'],
          ['e1625', 'initial'],
          ['e1573', 'initial'],
          ['e1547', 'initial'],
        ],
  )
  const edge = [...steps.delivered].find(([a]) => a.reason === caller)[1]
  const trigger = recording.events.find((q) => q.kind === 'scene-route-trigger')
  const [run] = runs
  assert(steps.walks[0].at(-1).order < edge.order && edge.order < run.order)
  const events = story.causes.filter((c) => c.runId === run.runId && c.phase === 'command')
  assert(edge.atMs <= trigger.atMs && trigger.atMs <= events[0].atMs)
  const { commands, scenes, definitions } = source
  const bag = scenes.s086.eventObjects.find((q) => q.id === 1630)
  assert.deepEqual([bag.triggerLabel, bag.triggerMode, bag.spriteNum], ['L_14041', 1, 380])
  assert.deepEqual(
    [commands[14045].op, commands[14045].itemId, commands[14045].count],
    ['giveItem', 271, 0],
  )
  const grant = events[4]
  assert(grant.order < steps.walks[1][0].order)
  if (game) {
    assert.deepEqual(
      events.map((q) => q.ip),
      [14041, 14042, 14043, 14044, 14045, 14046],
    )
    for (const q of events)
      assert.deepEqual([q.actor, q.channel, q.command], [1630, 'trigger', commands[q.ip]])
  } else {
    const e = definitions.s086.entities.find((a) => a.id === 'e1630')
    assert.deepEqual(e.pages.find((q) => q.id === e.initialPage).triggerActivation, {
      on: 'interact',
      range: 1,
    })
    assert.deepEqual([run.author.channel, run.author.behavior], ['trigger', 'default'])
    const body = e.behaviors.trigger.default.flow.stages[0].body
    assert.deepEqual(
      body.map((q) => q.kind),
      ['setEntityState', 'clearDialog', 'wait', 'dialog', 'giveItem'],
    )
    assert.deepEqual(
      [body[0].target, body[0].state, body[2].ms, body[3].cue.autoAdvance, body[4].itemId],
      [{ scene: 's086', entity: 'e1630' }, 0, 100, 1400, '271'],
    )
    assert.deepEqual(
      events.map((q) => [q.occurrence.path, q.occurrence.command]),
      body.map((cmd, i) => [['initial', i], executable(cmd)]),
    )
  }
  return { edge, grant, hide: events[0], show: events[3] }
}

function notices(ctx, source) {
  const { rows, r } = ctx
  const { edge, grant, hide, show } = receipt(ctx, source)
  const { text, messageIndex } = source.commands[14044]
  const id = `dlg.${messageIndex}`
  assert.deepEqual([text, messageIndex], ['拾起布包', 4694])
  const first = rows.find((q) => hasInk(q)),
    end = rows.find((q) => q.id > first.id && !hasInk(q))
  const prior = rows.findLast((q) => q.atMs <= edge.atMs)
  const bag = sprite(prior, 'e1630')
  assert.deepEqual([bag.asset, bag.frame, ...bag.position], [380, 0, 1312, 272])
  const hidden = rows.find((q) => q.id > prior.id && !sprite(q, 'e1630'))
  assert(hide.atMs <= hidden.atMs && hidden.atMs < show.atMs && show.atMs <= first.atMs)
  assert(Math.abs(first.atMs - hidden.atMs - 100) < 75, 'L14042 redrawing the empty roof')
  assert(rows.find((q) => q.id === end.id - 1).atMs <= grant.atMs && grant.atMs <= end.atMs)
  const ms = end.atMs - first.atMs
  assert(Math.abs(ms - 1400) < 100, `bundle notice duration ${ms}`)
  const slot = {
    slot: 'narration',
    speaker: null,
    portrait: null,
    portraitLayout: false,
    lines: [text],
    ...(r.engine === 'reforge' && { ids: [id] }),
  }
  for (const q of rows) {
    assert.equal(q.dialogueWait, null)
    if (q.id >= prior.id && q.id <= end.id) {
      assert.deepEqual(q.world.camera, cameraAt(foot([58, -23])))
      assert.deepEqual(partyAt(q), [
        [1296, 280, 'up'],
        [1248, 304, 'up'],
      ])
    }
    if (q.id >= first.id && q.id < end.id)
      assert.deepEqual([q.slots, q.marks], [[slot], [['text', text, 136, 50]]])
    else assert.deepEqual([q.slots, q.marks], [[], []])
  }
  return [
    {
      ids: [id],
      frame: first.id,
      atMs: first.atMs,
      ms,
      cleared: end.id,
      hidden: hidden.id,
      grant: grant.order,
    },
  ]
}
function active(id) {
  const n = Number(id.slice(1))
  if (n === 1607 || n === 1608) return true
  if (n >= 1732 && n <= 1748) return [1740, 1745, 1746].includes(n)
  if (n === 1758 || n === 1759) return false
}
export function crossing(config, rows, scenes, ports, assets) {
  const start = rows.findIndex((q) => q.world?.scene === 's084')
  assert(start > 0)
  const last = rows[start - 1],
    next = rows[start]
  const { masked, fades } = caveTransfers(config, rows.slice(start), scenes.slice(1), ports)
  // L12941 switches to the street after the final script step. The Game
  // loader can keep that exact image for one tick without darkening it.
  if (config.game && last.effects.held) {
    const previous = rows[start - 2]
    assert(
      previous.lit &&
        !last.black &&
        last.effects.paletteFade == null &&
        last.atMs - previous.atMs < 135,
    )
    assert.deepEqual([last.world, last.pixels], [previous.world, previous.pixels])
    masked.add(last)
  }
  assert(next.lit && !next.fading && next.atMs - last.atMs < 180)
  assert.deepEqual(
    [last.world.camera, next.world.camera],
    [cameraAt([1616, 712]), cameraAt([1616, 712])],
  )
  assert.deepEqual(partyAt(last, assets), partyAt(next, assets))
  return { masked, fades }
}

// Both stair scripts continue the last real walking cycle. At the
// landing the neutral pose is shared by phases zero and two, so read the
// incoming stride rather than inferring a particular foot from rest.
export function stairGait(room, steps, facing) {
  const prior = room.findLast(
    ({ row }) => row.id < steps[0].id && sprite(row, 'party')?.frame % 3 > 0,
  )
  assert(prior, 'missing incoming stair stride')
  const last = sprite(prior.row, 'party').frame % 3
  const base = ['down', 'left', 'up', 'right'].indexOf(facing) * 3
  for (const [i, row] of steps.entries()) {
    const phase = [0, 3 - last, 0, last][i % 4]
    for (const id of i ? ['party', 'party-member-1'] : ['party']) {
      const draw = sprite(row, id)
      assert.deepEqual(
        [draw?.facing, draw?.frame],
        [facing, base + phase],
        `${id} stair step ${i} at ${row.id}`,
      )
    }
  }
  return 3 - last
}

export function stepsDown(source, rooms, assets) {
  const op = script(source.commands)
  assert.equal(source.commands[12940].opcode, 4)
  assert.deepEqual(
    [source.commands[12940].operands, op(35691, 21), source.commands[12941].sceneId],
    [[35691, 0, 0], [3, 0, 0], 85],
  )
  const expected = [
    [
      [1552, 648, 'right'],
      [1520, 632, 'down'],
    ],
  ]
  let x = 1552,
    y = 648
  for (let i = 0; i < 8; i++) {
    const [dx, dy] = op(35692 + i * 2, 110)
    assert.equal(op(35693 + i * 2, 9)[0], 0)
    const follower = i === 0 ? [1520, 632] : i === 1 ? [1536, 640] : [x + dx - 32, y + dy - 24]
    x += dx
    y += dy
    expected.push([
      [x, y, 'right'],
      [...follower, 'right'],
    ])
  }
  const desc = changeRows(
    rooms[0].map((q) => q.row),
    (q) => partyAt(q, assets),
  ).slice(-9)
  const firstFoot = stairGait(rooms[0], desc, 'right')
  const walk = desc.map((q) => partyAt(q, assets))
  assert.deepEqual(walk, expected)
  for (const [i, q] of desc.entries())
    if (i) {
      const ms = q.atMs - desc[i - 1].atMs
      assert(Math.abs(ms - (i === 1 ? 200 : 100)) < 80, `descending step ${i} at ${ms}`)
    }
  const restart = rooms[1][0].row
  assert.deepEqual(partyAt(restart, assets), walk.at(-1))
  return { frames: desc.map((q) => q.id), street: restart.id, firstFoot }
}

function handoff(ctx) {
  const { r, save } = ctx,
    old = JSON.parse(ctx.original)
  const original = stock(old)
  assert(!original.some((a) => a.itemId === '271'))
  const expected = [...original, { itemId: '271', count: 1 }].sort(
    (a, b) => Number(a.itemId) - Number(b.itemId),
  )
  assert.deepEqual(stock(save), expected)
  const check = (world, kit) => {
    const w = world.gs ?? world.world
    assert.deepEqual(
      kit.inventory,
      Object.fromEntries(stock(world).map((a) => [a.itemId, a.count])),
    )
    assert.deepEqual([kit.money, kit.party], [w.dwCash ?? w.money, party])
  }
  check(old, r.before)
  check(save, r.after)
  assert.deepEqual(r.picked, { ...r.before, inventory: { ...r.before.inventory, 271: 1 } })
  assert.deepEqual(r.after, r.picked)
  if (save.gs) {
    const { gs } = save
    assert.deepEqual(
      [gs.partyMembers, gs.wNumScene, gs.party, gs.wNumMusic, gs.nightPalette],
      [[0, 2], 94, { x: 816, y: 904, facing: 'up' }, 54, false],
    )
    assert.deepEqual([old.gs.allEventObjects[1630].sState, gs.allEventObjects[1630].sState], [2, 0])
    assert.deepEqual(gs.PlayerRolesRuntime, old.gs.PlayerRolesRuntime)
  } else {
    assert.deepEqual(save.world.party, old.world.party)
    assert.deepEqual(
      [
        save.world.party.map((v) => v.id),
        asset(save.world.audio.currentMusic),
        save.world.ambience,
      ],
      [party, 54, 'day'],
    )
    assert.deepEqual(
      [old.world.script.entityState.s086.e1630, save.world.script.entityState.s086.e1630],
      [2, 0],
    )
  }
  return { ...r.after }
}
function picked(ctx, source, views, actors) {
  const { rooms } = views[0],
    game = ctx.r.engine === 'game'
  const { emitted, ambient } = eavesAudio(ctx, source)
  const all = ctx.recording.events.filter((e) => e.kind === 'sfx-request')
  assert(all.every((e) => ambient.has(e.cue)))
  const descent = stepsDown(source, rooms)
  for (const id of ['e1585', 'e1588', 'e1605', 'e1606'])
    assert.deepEqual(
      actorDraws(rooms[1], id),
      [],
      `${id} patrol must remain outside the street view`,
    )
  const team = views.flatMap((v) => v.rooms.map((room) => compact(room, ({ row }) => partyAt(row))))
  const moving = fieldCast(
    [{ rooms: rooms.slice(0, 3) }],
    actors,
    source,
    game,
    new Set(['e1585', 'e1588', 'e1605', 'e1606']),
  )
  const opened = actorDraws(rooms[3], 'e1740')
  assert.deepEqual(opened, [[784, 856, 'right', 3]])
  assert.deepEqual(actorDraws(rooms[3], 'e1741'), [])
  assert.deepEqual(actorDraws(rooms[0], 'e1630'), [[1312, 272, 'down', 0]])
  assert.deepEqual(actorDraws(rooms[1], 'e1607'), [[704, 464, 'left', 1]])
  assert.deepEqual(actorDraws(rooms[1], 'e1608'), [[672, 448, 'right', 9]])
  return { shared: { team, kit: handoff(ctx) }, emitted, moving, descent, opened }
}
function switchToStreet(ctx, source) {
  const { story } = ctx
  const game = ctx.r.engine === 'game'
  const arrival = interactiveRuns(story, game)[1]
  const calls = story.causes.filter((q) => q.phase === 'command' && q.runId === arrival.runId)
  if (game) {
    const ips = [12940, ...Array.from({ length: 18 }, (_, i) => 35691 + i), 12941, 12942]
    assert.deepEqual(
      calls.map((q) => q.ip),
      ips,
    )
    for (const q of calls) assert.deepEqual(q.command, source.commands[q.ip])
  } else {
    const body = source.definitions.s086.entities.find((q) => q.id === 'e1625').behaviors.trigger
      .default.flow.stages[0].body
    const [direction, repeat, load] = body
    assert.deepEqual([repeat.kind, repeat.count], ['repeat', 4])
    assert.deepEqual(load, {
      kind: 'loadScene',
      scene: 's084',
      pos: 'current',
      transition: {
        kind: 'source',
        outMs: 0,
        inMs: 0,
        color: 'black',
        evidenceId: 'pal-load-scene-12941',
      },
    })
    const plan = [
      direction,
      repeat,
      ...Array.from({ length: repeat.count }, () => repeat.body).flat(),
      load,
    ]
    assert.deepEqual(
      calls.map((q) => q.occurrence.command),
      plan.map(executable),
    )
  }
}
function comparePickupSide(ctx, source) {
  switchToStreet(ctx, source)
  return inspectScene(ctx, source, {
    inputs: [['find-bundle', caller]],
    lengths: [11, 46, 89, 67, ...(ctx.fresh ? [1] : [])],
    contacts: [
      ['s086', 'e1630', [58, -23, 0]],
      ['s086', 'e1625', [89, -8, 0]],
      ['s084', 'e1573', [29, 17, 0]],
      ['s082', 'e1547', [57, 9, 0]],
    ],
    track: 54,
    ports: [12974, 12982],
    transferLegs: [2, 3],
    transitions: crossing,
    active: changesFor(ctx, { e1630: [true, false] }, active),
    timedNotices: notices,
    special: picked,
  })
}
export async function comparePickup(game, reforge) {
  const source = await sideSource(pickup, [[14041, 14046, 's086']])
  return compareSide(game, reforge, source, comparePickupSide)
}
