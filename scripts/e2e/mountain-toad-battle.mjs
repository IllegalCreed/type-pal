import assert from 'node:assert/strict'
import { passageSource } from './baihe-passage-compare.mjs'
import { scenarios } from './boss-entrances/scenarios.mjs'
import { rewardObserver, winRewardBattle } from './story-reward-battle.mjs'

export const goldenToad = scenarios['golden-toad']
export const toadRoster = [
  [500, 2000],
  [465, 3800],
]
export const toadRoles = ['li-xiaoyao', 'lin-yueru']
export const toadFiles = [101, 68].map((n) => `data/extracted/data/battle-sprite/enemy/${n}.rle`)

// L42642–42675 are move selection only. L42828–42831 is a guaranteed
// death script. The same native victory path must run that script once.
export function admitToad(s) {
  const { raw, commands, definitions, enemies } = s
  const { scene, owner, team, disk } = goldenToad
  assert.deepEqual(
    [scene, owner, team, disk.entry, disk.battle],
    ['s103', 'e1908', 36, 21515, 21549],
  )
  assert.deepEqual([commands[21549].opcode, commands[21549].operands], [7, [36, 41075, 0]])
  assert.deepEqual([commands[21550].opcode, commands[21550].operands], [67, [82, 0, 0]])
  assert.deepEqual(raw.teams[36].enemyObjectIndexes, [500, 465, 65535, 65535, 65535])
  assert.deepEqual(s.teams.find((t) => t.id === 'team-36').slots, ['enemy-500', 'enemy-465'])
  const cave = definitions.s103
  assert.deepEqual([cave.battleFieldId, cave.battleMusic], [36, 'music.pal.045'])
  const body = cave.entities.find((e) => e.id === owner).behaviors.trigger['legacy-001'].flow
    .stages[0].body
  const enter = body.at(-2)
  assert.deepEqual(
    [enter.kind, enter.enemyTeamId, enter.boss, body.at(-1)],
    ['startBattle', 'team-36', true, { kind: 'playMusic', asset: 'music.pal.082' }],
  )
  assert.deepEqual(body.at(-3), {
    kind: 'setMultiEntityState',
    state: 2,
    targets: Array.from({ length: 8 }, (_, i) => ({ scene, entity: `e${1910 + i}` })),
  })
  for (const [i, [id, hp]] of toadRoster.entries()) {
    const row = raw.objects.find((t) => t.objectIndex === id)
    const def = raw.enemies.find((t) => t.id === row.enemyId)
    const rf = enemies.find((t) => t.id === `enemy-${id}`)
    const expected = i ? [3800, 0, 720] : [2000, 3400, 760]
    assert.deepEqual(
      [row.enemyId, row.scriptOnTurnStart, row.scriptOnReady, row.scriptOnBattleEnd],
      i ? [68, 0, 0, 42828] : [101, 0, 42642, 0],
    )
    assert.deepEqual([def.health, def.cash, def.exp], expected)
    assert.deepEqual([rf.stats.health, rf.stats.cash, rf.stats.exp], expected)
    assert.deepEqual(
      [hp, def.idleFrames, def.deathSound, rf.yPosOffset],
      [expected[0], 1, i ? 181 : 269, i ? 14 : 0],
    )
    if (!i) {
      assert.equal(rf.onDefeated, undefined)
      assert.deepEqual(Object.keys(rf.ai.hooks), ['ready'])
      for (const state of Object.values(rf.ai.hooks.ready.states))
        assert(state.body.every((a) => a.kind === 'setFallback'))
    } else {
      assert.equal(rf.ai.hooks, undefined)
      assert.deepEqual(
        rf.onDefeated.map((a) => a.kind),
        ['giveItem', 'dialog'],
      )
      assert.deepEqual(
        [rf.onDefeated[0].itemId, rf.onDefeated[1].cue.rows],
        ['152', [{ text: 'dlg.13349' }]],
      )
    }
  }
  for (const op of commands.slice(42642, 42676)) assert(op.op === 'end' || op.opcode === 103)
  assert.equal(commands[42675].resetTo, 42642)
  assert.deepEqual(
    commands.slice(42828, 42832).map((q) => q.op),
    ['giveItem', 'setDialogStyleNarration', 'showDialog', 'end'],
  )
  assert.deepEqual([commands[42828].itemId, commands[42830].messageIndex], [152, 13349])
  assert.equal(s.groups.length, 7)
}
export async function toadSource(spec) {
  const source = await passageSource(
    ['s103'],
    [{ scene: 's103', first: 21515, last: 21548, initialSlot: 'top' }],
  )
  admitToad(source)
  return { ...source, spec }
}

const encounter = {
  party: toadRoles,
  roster: toadRoster,
  contact: ['s103', 'e1908', [85, 28, 0]],
  entry: 21515,
  team: 36,
  field: 36,
  music: 45,
  won: 21550,
  hooks: [
    [42642, 0, 0],
    [0, 0, 42828],
  ],
}
export const toadObserver = (engine) => rewardObserver(engine, encounter)
export const winToad = (ctx) => winRewardBattle(ctx, encounter)
