import assert from 'node:assert/strict'
import { beePostWin, honeycombText } from './battle-world-bee-scenario.mjs'

const event = (raw, kind) => raw.events.filter((row) => row.kind === kind)
// Original role 4 plus one legal level at minimum rolls, then seed 6.
export const baseBefore = [172, 224, 112, 162, 152]
export const baseAfter = [177, 228, 115, 164, 154]
// Weapon 187, helm/body/cloak 202/209/231, accessory 251. battle.c:1184–1212 draws effective stats.
const equipmentBonus = [98, 0, 60, 98, 116]
const fromStatSnapshot = ({ attack, magicAttack, defense, speed, luck }) => [
  attack,
  magicAttack,
  defense,
  speed,
  luck,
]

export function readPermanentStats(payload, engine) {
  if (engine === 'reforge') return fromStatSnapshot(payload.world.party[0])
  const { PlayerRolesRuntime: runtime } = payload.gs
  const { role } = beePostWin.before
  return [
    runtime.rgwAttackStrength[role],
    runtime.rgwMagicStrength[role],
    runtime.rgwDefense[role],
    runtime.rgwDexterity[role],
    runtime.rgwFleeRate[role],
  ]
}

export function rewardScrollBoundary(engine, story) {
  let first
  let clear
  let second
  if (engine === 'game') {
    const frames = story.native.frames
    const notices = frames.filter(({ dialog }) => dialog?.text === honeycombText)
    assert.deepEqual(
      notices.map(({ renderer, loot }) => [renderer, loot]),
      [
        ['battle', 1],
        ['battle', 2],
      ],
    )
    first = notices[0]
    second = notices[1]
    clear = frames.find(({ draw }) => draw === second.draw - 1)
    assert(clear && clear.order > first.order, 'Game must draw a separate reward-clear frame')
    assert.deepEqual([clear.renderer, clear.loot, clear.dialog], ['battle', 2, null])
  } else {
    const notices = event(story, 'notice')
    assert.deepEqual(
      notices.map(({ slot, surface, loot, text }) => [slot, surface, loot, text]),
      [0, 1].map((slot) => [slot, 'battle', slot + 1, honeycombText]),
    )
    first = notices[0]
    second = notices[1]
    assert.notEqual(first.id, second.id)
    const frames = event(story, 'reward-frame')
    const between = frames.filter(({ order }) => order > first.order && order < second.order)
    clear = between.find(({ changed }) => changed === 0)
    assert(clear, 'Reforge must paint the unoccluded battle between identical reward scrolls')
    assert(between[0].changed > 0)
    assert(
      between.every(({ order, changed }) => (order < clear.order ? changed > 0 : changed === 0)),
    )
    assert(frames.find(({ order }) => order > second.order)?.changed > 0)
  }
  const blankMs = second.atMs - clear.atMs
  assert(
    blankMs >= 24 && blankMs <= 90,
    'identical rewards must be separated by about one battle beat',
  )
  const firstVisibleMs = clear.atMs - first.atMs
  assert(
    firstVisibleMs >= 1320 && firstVisibleMs <= 1500,
    'the first scroll keeps its full display time',
  )
  return {
    firstDraw: first.order,
    clearDraw: clear.order,
    secondDraw: second.order,
    firstAtMs: first.atMs,
    clearAtMs: clear.atMs,
    secondAtMs: second.atMs,
    firstVisibleMs,
    blankMs,
  }
}

export function inspectWinProgression(story, engine) {
  const game = engine === 'game'
  const frames = game ? story.native.frames : event(story, 'settlement')
  const observed = frames
    .map((row) => (game ? row.battle?.settlement?.screen : row.screen))
    .filter(Boolean)
  const screens = observed.filter(({ kind }, index) => kind !== observed[index - 1]?.kind)
  assert.deepEqual(
    screens.map(({ kind }) => kind),
    ['exp-cash', 'level-up', 'learn-magic'],
  )
  const [reward, growth, magic] = screens
  const { before, after, growthRolls, skill } = beePostWin
  assert.deepEqual(game ? [reward.expGained, reward.cashGained] : [reward.exp, reward.cash], [4, 4])
  assert.equal(before.exp + 4 - beePostWin.threshold, after.exp)
  const observedGrowth = game
    ? [
        [
          growth.data.level.old,
          growth.data.hp.old,
          growth.data.hp.oldMax,
          growth.data.mp.old,
          growth.data.mp.oldMax,
        ],
        [
          growth.data.level.cur,
          growth.data.hp.cur,
          growth.data.hp.curMax,
          growth.data.mp.cur,
          growth.data.mp.curMax,
        ],
      ]
    : [growth.report.before, growth.report.after].map(({ level, hp, maxHP, mp, maxMP }) => [
        level,
        hp,
        maxHP,
        mp,
        maxMP,
      ])
  assert.deepEqual(
    observedGrowth,
    [before, after].map(({ level, hp, maxHP, mp, maxMP }) => [level, hp, maxHP, mp, maxMP]),
  )
  const effective = game
    ? ['old', 'cur'].map((time) =>
        ['attack', 'magic', 'defense', 'dexterity', 'flee'].map(
          (field) => growth.data[field][time],
        ),
      )
    : [growth.report.before, growth.report.after].map(fromStatSnapshot)
  assert.deepEqual(
    effective,
    [baseBefore, baseAfter].map((stats) => stats.map((value, i) => value + equipmentBonus[i])),
    'native level-up screen must show the equipped stats before and after growth',
  )
  assert.equal(game ? magic.data.magicName : magic.magicName, skill.label)
  if (game) {
    assert.deepEqual(
      [magic.data.roleId, magic.data.name, String(magic.data.magicId)],
      [before.role, '阿奴', skill.id],
      'Game must show the awarded spell for the victorious role',
    )
  } else {
    const awards = event(story, 'victory-skills')
    assert.deepEqual(
      awards.map(({ learned }) => learned),
      [[{ characterId: before.id, skillId: skill.id }]],
      'Reforge must award the spell exactly once to the victorious character',
    )
    assert(awards[0].order < frames[0].order, 'spell award must precede settlement screens')
    assert.deepEqual(
      [growth.report.characterId, growth.name, magic.name],
      [before.id, '阿奴', '阿奴'],
      'the level and spell screens must identify the same character',
    )
  }
  const bounds = [7, 5, 1, 1, 1, 1]
  const rng = game ? story.native.rng : event(story, 'draw')
  assert.equal(rng.length, 14)
  const roll = rng.slice(6, 12).map((draw, index) => {
    if (game) {
      assert.deepEqual([draw.kind, draw.args], ['rangeInclusive', [0, bounds[index]]])
      return draw.value
    }
    assert.equal(draw.source, 'growth')
    return Math.floor(draw.sample * (bounds[index] + 1))
  })
  assert.deepEqual(roll, growthRolls)
  const drops = rng.slice(12).map((draw) => {
    if (game) {
      assert.deepEqual([draw.kind, draw.args], ['rangeInclusive', [1, 100]])
      return draw.value
    }
    assert.equal(draw.source, 'drop')
    return Math.floor(draw.sample * 100) + 1
  })
  assert.deepEqual(drops, beePostWin.rolls)
  const hide = game
    ? frames.find(({ npc }) => npc?.state === -1)?.npc.vanishTime
    : event(story, 'hidden')[0]?.state.remainingTicks
  assert.equal(hide, 800, 'actual victory must start the native 800-tick hide')
  return { screens, effective, roll, drops, hide }
}
