import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { sideSource } from './baihe-side-evidence.mjs'
import { readTowerMingSources } from './boss-entrances/tower-ming-presentation.mjs'
import { repoRoot } from './browser-journey.mjs'
import { friendPages } from './shushan-ming-pages.mjs'
import { pillarFilm } from './shushan-pillar-film.mjs'
import { ming, outlet } from './shushan-pillars.mjs'
import { cameraAt, sprite } from './story-world-frames.mjs'

// These intervals are in execution order. In particular, no unrelated
// cliff or hallway lines are selected by scanning the whole map range.
const cave = [
  [24784, 24839, 's144'],
  [24998, 25036, 's150'],
  [24908, 24975, 's151'],
  [27740, 27764, 's173'],
  [27775, 27937, 's174'],
  [28624, 28638, 's193'],
  [28663, 28702, 's194'],
  [28717, 28736, 's195'],
  [28739, 28764, 's196'],
  [28765, 28777, 's197'],
  [28778, 28835, 's198'],
  [28840, 28852, 's199'],
  [27938, 27949, 's174'],
  [27955, 28013, 's177'],
]
const data = async (name) =>
  JSON.parse(await readFile(resolve(repoRoot, `data/extracted/data/${name}.json`), 'utf8'))
const suffix = { 'dlg.9828': '157df70c', 'dlg.9832': 'a4e078f7', 'dlg.9882': '16970e49' }
export function timedGroup(group, commands, variants) {
  for (const row of group.rows) if (variants[row.id]) row.id += `.v-${variants[row.id]}`
  const pause = commands[group.rows.at(-1).ip].text.match(/~(\d+)/u)
  group.pause =
    group.slot === 'narration' ? 1400 : pause ? Math.floor((Number(pause[1]) * 80) / 7) : 0
  return group
}
const moves = [
  ...Array.from({ length: 24 }, (_, i) => [1428 + 4 * i, 292 - 4 * i]),
  ...Array.from({ length: 56 }, (_, i) => [1520, 198 - 2 * i]),
]
export function mingCamera(row) {
  const who = sprite(row)
  const { camera, scene } = row.world
  return (
    (who && same(cameraAt(who.position), camera)) ||
    (scene === 's145' &&
      [...moves, [1504, 64], [1536, 144], [1424, 296]].some((p) => same(camera, p)))
  )
}

export async function pillarSource(spec) {
  const emperor = spec === ming
  const segments = emperor
    ? [[24148, 24615, 's153']]
    : spec === outlet
      ? [[24769, 24782, 's144']]
      : spec.last
        ? cave
        : []
  const src = await sideSource(
    {
      ...spec,
      ...(emperor && { cameraOk: mingCamera }),
      ...(spec.last && { verifyFilm: pillarFilm }),
    },
    segments,
  )
  const { commands, scenes, groups } = src
  const owner = scenes[spec.start.scene].eventObjects.find((e) => `e${e.id}` === spec.actor)
  const start = emperor ? 23933 : (spec.dragon?.entry ?? 24766)
  assert.equal(owner.triggerLabel, `L_${start}`)
  assert.equal(owner.sState, spec.dragon ? 2 : 1)
  assert.equal(owner.triggerMode >= 4, emperor)
  src.battleGroups = []
  if (spec.dragon || emperor) {
    const [objects, teams, enemies] = await Promise.all(
      ['enemy-objects', 'enemy-teams', 'enemies'].map(data),
    )
    const fight = spec.dragon ?? { entry: 24108, team: 188, foe: 519, hp: 12000, exp: 4985 }
    const { entry, team, foe, hp, exp } = fight
    const battle = commands[entry]
    assert.deepEqual([battle.opcode, ...battle.operands], [7, team, 41075, emperor ? 0 : 41073])
    const slots = teams[team].enemyObjectIndexes
    const pos = emperor ? 1 : 0
    assert.deepEqual([slots[pos], slots.filter((n) => n && n !== 65535)], [foe, [foe]])
    const object = objects.find((o) => o.objectIndex === foe)
    const stats = enemies[object.enemyId]
    const authored = src.enemies.find((e) => e.id === `enemy-${foe}`)
    const roster = src.teams.find((t) => t.id === `team-${team}`).slots
    assert.equal(roster[pos], authored.id)
    assert.deepEqual(roster.filter(Boolean), [authored.id])
    for (const s of [stats, authored.stats])
      assert.deepEqual([s.health, s.exp, s.cash], [hp, exp, emperor ? 3000 : 0])
    src.fight = {
      team,
      foe,
      hp,
      exp,
      pos,
      entry,
      field: 32,
      music: emperor ? 45 : 42,
      cash: stats.cash,
    }
    if (emperor) {
      const expected = readTowerMingSources(commands, object)
      assert.deepEqual(expected.reward, [{ itemId: '230', count: 1 }])
      groups.unshift(...expected.worldPages)
      src.battleGroups = expected.battlePages
      const after = src.battleGroups.findIndex((g) => g.rows[0].ip === 42386)
      assert.equal(after, 13)
      const friends = friendPages(
        commands,
        await data('player-roles'),
        await data('object-players'),
      )
      src.battleGroups.splice(after + 1, 0, ...friends.death)
      src.battleGroups.splice(-1, 0, ...friends.dying)
    } else {
      assert.deepEqual(
        [object.scriptOnTurnStart, object.scriptOnReady, object.scriptOnBattleEnd],
        [spec.last ? 42394 : 0, 0, 0],
      )
      assert.equal(commands[42394].op, 'end')
      assert.equal(commands[41073].opcode, 0x4b)
      const behavior = src.definitions.s144.entities.find((e) => e.id === spec.actor).behaviors
        .trigger.default
      const [launch, hit, guard, hide, music, erase, wait, line, release] =
        behavior.flow.stages[0].body
      const target = { scene: 's144', entity: spec.actor }
      const gone = { kind: 'setEntityState', state: 0, target }
      const clear = { kind: 'clearDialog' }
      const redraw = { kind: 'wait', ms: 60 }
      assert.deepEqual([launch.enemyTeamId, launch.onFlee[0].ticks], [`team-${team}`, 15])
      assert.deepEqual(
        [entry + 1, 24811, 24814, 24841, 24842].map((ip) => [
          commands[ip].opcode,
          ...commands[ip].operands,
        ]),
        [
          [0x49, 65535, 1, 0],
          [0x49, 65535, 0, 0],
          [5, 0, 0, 0],
          [5, 0, 0, 0],
          [0x49, 65535, 0, 0],
        ],
      )
      assert.deepEqual(hit, { ...gone, state: 1 })
      assert.equal(guard.kind, 'branch')
      assert.equal(guard.cond.kind, 'any')
      assert.deepEqual(
        guard.cond.of,
        scenes.s144.eventObjects
          .filter((e) => e !== owner)
          .map((e) => ({
            kind: 'not',
            cond: { kind: 'entityState', target: { scene: 's144', entity: `e${e.id}` }, is: 0 },
          })),
      )
      assert.deepEqual(guard.then, [
        clear,
        redraw,
        gone,
        { kind: 'playSound', asset: 'sound.pal.262' },
        { kind: 'ditherScreen', ms: 2160 },
        { kind: 'finishStep', next: { kind: 'stay' } },
      ])
      assert.deepEqual(
        [hide, music.kind, erase, wait, line.cue.rows[0].text, release],
        [gone, 'stopMusic', clear, redraw, 'dlg.9192', clear],
      )
    }
  }
  for (const group of [...groups, ...src.battleGroups]) timedGroup(group, commands, suffix)
  assert.deepEqual(
    [
      groups.length,
      groups.filter((g) => !g.pause).length,
      src.battleGroups.length,
      src.battleGroups.filter((g) => !g.pause).length,
    ],
    [
      emperor ? 99 : spec === outlet ? 1 : spec.last ? 77 : 0,
      spec.pages,
      emperor ? 27 : 0,
      spec.battlePages,
    ],
  )
  return src
}
