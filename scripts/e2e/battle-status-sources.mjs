import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { battleFoundationInputSources } from './battle-foundation-sources.mjs'
import { rawSoundPath, soundAsset } from './battle-scenario-audio.mjs'
import { buildBattleTrial } from './battle-trial-setup.mjs'

const raw = 'data/extracted/data/'
const pal = 'projects/pal/content/'
const dataFiles = [
  `${raw}enemy-teams.json`,
  `${raw}enemy-objects.json`,
  `${raw}enemies.json`,
  `${raw}items.json`,
  `${raw}object-magics.json`,
  `${raw}level-up-magic.json`,
  'data/extracted/events/all.json',
  `${pal}enemy-teams.json`,
  `${pal}enemies.json`,
  `${pal}items.json`,
  `${pal}skills.json`,
  `${raw}magic.json`,
]
export const battleStatusSources = [
  ...dataFiles,
  `${pal}battle-sprites.json`,
  'reference/sdlpal/battle.c',
  'reference/sdlpal/fight.c',
  'reference/sdlpal/global.c',
  'reference/sdlpal/script.c',
  'reference/sdlpal/uibattle.c',
]

function checkStatusScripts({
  all,
  rawSpells,
  levelUpMagic,
  rawItems,
  objects,
  rawMagic,
  rawEnemies,
  palEnemies,
}) {
  const raw = (index, opcode, operands) => {
    const entry = all[index]
    assert.deepEqual(
      [entry.op, entry.opcode, entry.operands],
      ['raw', opcode, operands],
      `PAL script ${index}`,
    )
  }
  for (const [spell, entry] of [
    [295, 43028],
    [311, 43034],
    [390, 43138],
    [393, 43140],
  ])
    assert.equal(rawSpells.find(({ id }) => id === spell).scriptOnSuccess, entry)
  raw(24103, 0x55, [295, 2, 0])
  raw(23221, 0x55, [390, 1, 0])
  assert(levelUpMagic.some(([entry]) => entry.level === 8 && entry.magic === 311))
  raw(43028, 0x31, [5, 0, 0])
  raw(43029, 0x30, [17, 100, 0])
  raw(43030, 0x30, [20, 100, 0])
  assert.equal(all[43031].op, 'end')
  raw(43034, 0x2d, [5, 7, 0])
  raw(43138, 0x2d, [8, 5, 0])
  raw(43140, 0x2d, [7, 9, 0])
  assert.equal(rawItems.find(({ id }) => id === 95).scriptOnUse, 43024)
  assert.equal(rawItems.find(({ id }) => id === 152).scriptOnUse, 39522)
  raw(43024, 0x22, [0, 1, 0])
  raw(39522, 0x2d, [4, 9, 0])
  raw(39854, 0x2d, [3, 3, 0])
  raw(39391, 0x2d, [2, 3, 0])
  raw(39392, 0x1b, [0, 65535, 0])
  assert.equal(rawItems.find(({ id }) => id === 187).scriptOnEquip, 39697)
  raw(39697, 0x18, [14, 187, 0])
  raw(39698, 0x17, [14, 17, 98])
  raw(39699, 0x17, [14, 20, 98])
  raw(39702, 0x1a, [4, 1, 0])
  raw(39703, 0x2d, [8, 32760, 0])
  raw(41027, 0x06, [12, 0, 0])
  assert.deepEqual(
    [all[41028].op, all[41028].itemId, all[41030].text],
    ['giveItem', 115, '获得一个蜂巢'],
  )
  assert.equal(objects.find(({ objectIndex }) => objectIndex === 403).scriptOnBattleEnd, 41027)
  // WIN95 sources for the two native special-action cases.
  const wind = rawSpells.find(({ id }) => id === 315)
  assert.deepEqual([wind?.magicNumber, wind?.scriptOnUse], [73, 43105])
  raw(43105, 0x6b, [65533, 0, 0])
  const summon = rawMagic[73]
  assert.equal(summon?.id, 73, 'wind god magic record')
  assert.deepEqual(
    [summon.type, summon.special, summon.xOffset, summon.yOffset, summon.costMP, summon.sound],
    ['summon', 4, 65520, 16, 64, 349],
  )
  assert.equal(rawSpells.find(({ id }) => id === 377)?.scriptOnSuccess, 43144)
  raw(43144, 0x47, [174, 0, 0])
  raw(43145, 0x6a, [6, 0, 0])
  const furball = rawEnemies.find(({ id }) => id === 3)
  assert.deepEqual([furball?.stealItem, furball?.stealItemCount], [91, 1])
  assert.deepEqual(palEnemies.find(({ id }) => id === 'enemy-400')?.steal, {
    itemId: '91',
    count: 1,
  })
}

// Bind media exclusive to this summon only when its trial is selected. The
// common foundation already covers the cast cue, FIRE sound and JSON tables.
async function windGodMedia(root, skills, rawMagic) {
  const spell = skills.find(({ id }) => id === '315')
  const summon = spell.effects.find(({ kind }) => kind === 'summon')
  const { animation } = spell
  const fire = rawMagic[rawMagic[73].effect]
  assert.deepEqual(
    [fire.id, fire.effect, fire.fireDelay, fire.effectTimes, fire.shake, fire.sound],
    [72, 44, 0, 2, 0, 103],
  )
  assert.deepEqual(
    [
      animation.effectSprite,
      animation.fireDelay,
      animation.effectTimes,
      animation.shake,
      animation.sound,
      animation.blow,
    ],
    [fire.effect, fire.fireDelay, fire.effectTimes, fire.shake, soundAsset(fire.sound), -3],
  )
  assert.equal(summon.sound, soundAsset(rawMagic[73].sound))
  const sprites = JSON.parse(await readFile(resolve(root, pal, 'battle-sprites.json'), 'utf8'))
  const sprite = sprites.find(({ id }) => id === summon.battleSprite)
  assert.equal(sprite?.asset, 'battle-sprite.pal.player.014')
  const { assets } = JSON.parse(
    await readFile(resolve(root, 'projects/pal/assets/index.json'), 'utf8'),
  )
  const migrated = (id, kind) => {
    const asset = assets[id]
    assert.equal(asset?.kind, kind, id)
    return `projects/pal/${asset.path}`
  }
  return [
    `${raw}magic/fire-44.rle`,
    `${raw}battle-sprite/player/14.rle`,
    rawSoundPath(349),
    migrated('effect-sprite.pal.magic.044', 'effect-sprite'),
    migrated(sprite.asset, 'battle-sprite'),
    migrated(summon.sound, 'sound'),
  ]
}

export async function readBattleStatusSources(root) {
  const [
    rawTeams,
    objects,
    rawEnemies,
    rawItems,
    rawSpells,
    levelUpMagic,
    events,
    palTeams,
    palEnemies,
    palItems,
    { skills },
    rawMagic,
  ] = await Promise.all(
    dataFiles.map(async (path) => JSON.parse(await readFile(resolve(root, path), 'utf8'))),
  )
  const all = events.segments.find(({ name }) => name === 'all').commands
  checkStatusScripts({
    all,
    rawSpells,
    levelUpMagic,
    rawItems,
    objects,
    rawMagic,
    rawEnemies,
    palEnemies,
  })
  function readFormation(team) {
    const formation = rawTeams.find((entry) => entry.id === team)
    const authored = palTeams.find((entry) => entry.id === `team-${team}`)
    assert(formation && authored, 'both PAL formations must exist')
    const slots = formation.enemyObjectIndexes
    const end = slots.indexOf(65535)
    const extent = end < 0 ? slots.length : end
    assert(
      slots.slice(extent).every((index) => index === 65535),
      'enemy after formation end',
    )
    assert.equal(authored.slots.length, extent, 'PAL formation extent')
    const roster = slots.map((index, slot) => {
      const templateId = `enemy-${index}`
      if (index === 65535 || index === 0) {
        assert(!authored.slots[slot], 'PAL gap differs')
        return null
      }
      const object = objects.find(({ objectIndex }) => objectIndex === index)
      const base = rawEnemies.find((entry) => entry.id === object?.enemyId)
      const definition = palEnemies.find((entry) => entry.id === templateId)
      assert(object && base && definition, `missing PAL enemy ${index}`)
      assert.equal(authored.slots[slot], templateId)
      assert.equal(definition.stats.health, base.health)
      assert.equal(definition.ai.resistanceToSorcery, object.resistanceToSorcery)
      return { slot, templateId, object, original: base, authored: definition }
    })
    return { extent, roster, names: formation._names }
  }
  function prepare({ id, seed, team, party, commands }) {
    const { roster } = readFormation(team)
    const enemies = roster
      .filter(Boolean)
      .map(({ slot, templateId }) => ({ id: `foe-${slot}`, slot, templateId }))
    for (const { kind, itemId, skillId } of commands) {
      if (kind === 'cast') assert(skills.some((skill) => skill.id === skillId))
      if (!itemId) continue
      const capability = kind === 'throw' ? 'throw' : 'use'
      const flag = kind === 'throw' ? 'throwable' : 'usable'
      assert(rawItems.find((item) => item.id === Number(itemId))?.flags[flag])
      assert(palItems.find((item) => item.id === itemId)?.[capability])
    }
    return buildBattleTrial({ id: `status-${id}`, label: id, seed, team, party, commands, enemies })
  }
  async function sourcesFor(scenarios) {
    const sources = [...(await battleFoundationInputSources(root)), ...battleStatusSources]
    if (scenarios.some(({ id }) => id === 'wind-god-summon'))
      sources.push(...(await windGodMedia(root, skills, rawMagic)))
    return sources
  }
  return { prepare, readFormation, script: all, sourcesFor }
}
