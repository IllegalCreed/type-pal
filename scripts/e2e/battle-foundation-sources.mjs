import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import {
  projectSoundPath,
  rawSoundPath,
  soundAsset,
  soundFrames,
} from './battle-scenario-audio.mjs'
import { anu, hero, linger, mechanismEnemies, roles } from './battle-scenario-builder.mjs'
import {
  enemyCastSources,
  playerElements,
  spellPaintSources,
  throwMagicObjects,
  throwPaintSources,
} from './battle-scenario-effects.mjs'

const paintFireChunks = [
  ...new Set([
    28,
    ...Object.values({ ...spellPaintSources, ...throwPaintSources }).map(({ effect }) => effect),
    ...Object.values(enemyCastSources).map(({ fire: [effect] }) => effect),
  ]),
]

const rawFirePath = (chunk) => `data/magic/fire-${String(chunk).padStart(2, '0')}.rle`

const projectFirePath = (chunk) =>
  `assets/migrated/effect-sprites/magic-${String(chunk).padStart(3, '0')}.rle`

const originalEnemySpritePath = (abc) => `data/extracted/data/battle-sprite/enemy/${abc}.rle`

const projectEnemySpritePath = (abc) =>
  `assets/migrated/battle-sprites/enemy/${String(abc).padStart(3, '0')}.rle`

/** Bind the raw/author JSON, face pixels, FIRE and WAVs used by the independent comparisons. */
export async function battleFoundationInputSources(root) {
  const paths = [
    'data/extracted/images/ui/frame-48.png',
    'projects/pal/assets/migrated/faces/li-xiaoyao.png',
    ...paintFireChunks.flatMap((chunk) => [
      `data/extracted/${rawFirePath(chunk)}`,
      `projects/pal/${projectFirePath(chunk)}`,
    ]),
    ...Object.values(enemyCastSources).flatMap(({ abc }) => [
      originalEnemySpritePath(abc),
      `projects/pal/${projectEnemySpritePath(abc)}`,
    ]),
    ...Object.keys(soundFrames).flatMap((id) => [
      rawSoundPath(id),
      `projects/pal/${projectSoundPath(id)}`,
    ]),
  ]
  for (const directory of ['data/extracted', 'projects/pal']) {
    for (const name of await readdir(resolve(root, directory), { recursive: true }))
      if (name.endsWith('.json')) paths.push(`${directory}/${name}`)
  }
  return paths.sort()
}

// Only the ABC, FIRE and WAV files must be byte-identical. Re-encoded
// portraits have a distinct contract and are checked against their own index.
async function verifyCopiedAsset(root, index, { id, kind, rawPath, projectPath }) {
  const record = index.assets[id]
  assert.equal(record?.kind, kind, id)
  assert.equal(record.path, projectPath, id)
  const [raw, authored] = await Promise.all([
    readFile(resolve(root, rawPath)),
    readFile(resolve(root, 'projects/pal', projectPath)),
  ])
  assert(raw.equals(authored), `${id} raw and authored bytes differ`)
  assert.equal(raw.length, record.bytes, id)
  assert.equal(createHash('sha256').update(raw).digest('hex'), record.sha256, id)
  return raw
}

async function verifyPaintFireSources(root, index) {
  await Promise.all(
    paintFireChunks.map((chunk) => {
      const assetId = `effect-sprite.pal.magic.${String(chunk).padStart(3, '0')}`
      return verifyCopiedAsset(root, index, {
        id: assetId,
        kind: 'effect-sprite',
        rawPath: `data/extracted/${rawFirePath(chunk)}`,
        projectPath: projectFirePath(chunk),
      })
    }),
  )
}

async function verifyAudioSources(root, index) {
  await Promise.all(
    Object.entries(soundFrames).map(async ([id, frames]) => {
      const assetId = soundAsset(id)
      const raw = await verifyCopiedAsset(root, index, {
        id: assetId,
        kind: 'sound',
        rawPath: rawSoundPath(id),
        projectPath: projectSoundPath(id),
      })
      // The data chunk may be followed by metadata. Its declared PCM frames
      // must still fit, even when both copies and their hashes agree.
      assert(raw.length >= 44 + frames * 2, assetId)
      assert.equal(raw.toString('ascii', 0, 4), 'RIFF', assetId)
      assert.equal(raw.readUInt32LE(4) + 8, raw.length, assetId)
      assert.equal(raw.readUInt32LE(16), 16, assetId)
      assert.equal(raw.readUInt32LE(28), 44100, assetId)
      assert.equal(raw.readUInt16LE(32), 2, assetId)
      assert.equal(raw.toString('ascii', 8, 16), 'WAVEfmt ', assetId)
      assert.equal(raw.readUInt16LE(20), 1, assetId)
      assert.equal(raw.readUInt16LE(22), 1, assetId)
      assert.equal(raw.readUInt32LE(24), 22050, assetId)
      assert.equal(raw.readUInt16LE(34), 16, assetId)
      assert.equal(raw.toString('ascii', 36, 40), 'data', assetId)
      assert.equal(raw.readUInt32LE(40), frames * 2, assetId)
    }),
  )
}

function verifyInitialLevels(rawRoles, actors, experience) {
  assert.deepEqual(experience.slice(0, 7), [0, 15, 40, 90, 165, 265, 390], 'experience table')
  const initialLevels = { 'li-xiaoyao': 1, 'zhao-linger': 5, 'wu-hou': 48, anu: 28 }
  for (const [actor, role] of Object.entries(roles)) {
    const raw = rawRoles.roles.find(({ id }) => id === role)
    const current = actors.find(({ id }) => id === actor)?.battler
    assert.equal(raw?.level, initialLevels[actor], `${actor} raw initial level`)
    assert.equal(current?.baseStats.level, initialLevels[actor], `${actor} initial level`)
    assert.deepEqual(current.leveling.expTable, experience, `${actor} experience table`)
  }
}

// The original has five physical slots. A hole changes targeting even if the
// sequence left after filtering looks identical to the author project.
function verifyRosters(rawTeams, teams, rawEnemyObjects) {
  const rosters = [
    ...Object.values(mechanismEnemies).map(({ team, object, raw }) => [team, [[object, raw]]]),
    [
      3,
      [
        [399, 2],
        [399, 2],
        [399, 2],
      ],
    ],
    [
      62,
      [
        [407, 10],
        [399, 2],
      ],
    ],
    [
      80,
      [
        [452, 55],
        [504, 105],
      ],
    ],
    [
      106,
      [
        [443, 46],
        [443, 46],
      ],
    ],
    [
      116,
      [
        [406, 9],
        [406, 9],
        [406, 9],
      ],
    ],
  ]
  for (const [team, slots] of rosters) {
    const source = rawTeams.find(({ id }) => id === team)
    const current = teams.find(({ id }) => id === `team-${team}`)
    const padding = Array(5 - slots.length).fill(65535)
    const label = `team ${team}`
    assert.deepEqual(
      source?.enemyObjectIndexes,
      [...slots.map(([object]) => object), ...padding],
      label,
    )
    assert.deepEqual(source?.enemies, [...slots.map(([, id]) => id), ...padding], label)
    assert.deepEqual(
      current?.slots,
      slots.map(([object]) => `enemy-${object}`),
      label,
    )
    for (const [object, raw] of slots) {
      const record = rawEnemyObjects.find(({ objectIndex }) => objectIndex === object)
      assert.equal(record?.enemyId, raw, `${label} object ${object}`)
    }
  }
}

async function verifyHeroFace(root, actors, index) {
  const face = 'face.pal.li-xiaoyao'
  assert.equal(actors.find(({ id }) => id === hero)?.face, face, face)
  const asset = index.assets[face]
  assert.equal(asset?.kind, 'face', face)
  assert.equal(asset.path, 'assets/migrated/faces/li-xiaoyao.png', face)
  assert.equal(asset.origin?.ref, 'images/ui/frame-48.png', face)
  const bytes = await readFile(resolve(root, 'projects/pal', asset.path))
  assert.equal(bytes.length, asset.bytes, face)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256, face)
}

const consumableThrowsWithoutEffects = [75, 77, 84, 85, 88, 93, 94]

const signedWord = (word) => (word << 16) >> 16

function verifyBattleParty({ rawRoles, actors, rawLevelUp }) {
  const rawHero = rawRoles.roles.find(({ id }) => id === roles[hero])
  const battler = actors.find(({ id }) => id === hero).battler
  assert.equal(rawHero.coverSound, 15)
  assert.equal(battler.sounds.cover, soundAsset(rawHero.coverSound))
  assert.equal(rawHero.coveredBy, 2)
  assert.equal(battler.coveredBy, 'lin-yueru')
  assert.deepEqual([rawHero.dyingSound, rawHero.deathSound], [19, 23])
  assert.deepEqual([battler.sounds.dying, battler.sounds.death], [soundAsset(19), soundAsset(23)])
  const rawLinger = rawRoles.roles.find(({ id }) => id === roles[linger])
  const lingerBattler = actors.find(({ id }) => id === linger).battler
  for (const [, , skill] of playerElements) {
    assert(rawLinger.magic.includes(Number(skill)))
    assert(lingerBattler.initialMagic.includes(skill))
  }
  assert.deepEqual(rawLevelUp[0][roles[linger]], { level: 7, magic: 313 })
  assert(actors.find(({ id }) => id === anu).battler.initialMagic.includes('353'))
  assert.deepEqual(
    [rawLinger.cooperativeMagic, lingerBattler.cooperativeMagicSkillId],
    [381, '381'],
  )
}

function verifyEnemyStats({ rawEnemies, enemies, rawEnemyObjects }) {
  // Lanterns are also the command trials' independent 30 HP / 1 XP / 3 cash oracle.
  const { hp, exp, cash } = mechanismEnemies.lantern
  assert.deepEqual([hp, exp, cash], [30, 1, 3])
  assert.equal(rawEnemies.find(({ id }) => id === 2).attackEquivItemRate, 0)
  for (const { object, raw, hp, exp, cash } of Object.values(mechanismEnemies)) {
    const templateId = `enemy-${object}`
    const rawStats = rawEnemies.find(({ id }) => id === raw)
    const current = enemies.find(({ id }) => id === templateId)
    const { stats, ai } = current
    assert.deepEqual([rawStats.health, rawStats.exp, rawStats.cash], [hp, exp, cash])
    assert.deepEqual([stats.health, stats.exp, stats.cash], [hp, exp, cash])
    for (const key of [
      'level',
      'attackStrength',
      'magicStrength',
      'defense',
      'dexterity',
      'physicalResistance',
    ])
      assert.equal(stats[key], rawStats[key], `${templateId}: ${key}`)
    assert.equal(stats.dualMove, Boolean(rawStats.dualMove))
    assert.equal(ai.hooks, undefined)
    assert.equal(ai.rules, undefined)
    assert.deepEqual(
      ai.fallback,
      rawStats.magic
        ? {
            action: { kind: 'cast', skillId: String(rawStats.magic) },
            chancePercent: rawStats.magicRate * 10,
          }
        : undefined,
    )
    assert.deepEqual(
      current.attackEquivItem,
      rawStats.attackEquivItem
        ? {
            itemId: String(rawStats.attackEquivItem),
            rate: rawStats.attackEquivItemRate,
          }
        : undefined,
    )
  }
  const rawArhat = rawEnemies.find(({ id }) => id === 46)
  const arhat = enemies.find(({ id }) => id === 'enemy-443')
  assert.deepEqual([rawArhat.health, rawArhat.exp, rawArhat.cash], [420, 20, 46])
  assert.deepEqual([arhat.stats.health, arhat.stats.exp, arhat.stats.cash], [420, 20, 46])
  for (const [object, rawId, hp, poisonRes, sorceryRes] of [
    [452, 55, 300, 10, 10],
    [504, 105, 330, 9, 0],
    [406, 9, 310, 0, 0],
  ]) {
    const raw = rawEnemies.find(({ id }) => id === rawId)
    const current = enemies.find(({ id }) => id === `enemy-${object}`)
    assert.deepEqual([raw.health, raw.poisonResistance], [hp, poisonRes])
    assert.equal(
      rawEnemyObjects.find(({ objectIndex }) => objectIndex === object).resistanceToSorcery,
      sorceryRes,
    )
    assert.deepEqual(
      [current.stats.health, current.stats.poisonResistance, current.ai.resistanceToSorcery],
      [hp, poisonRes, sorceryRes],
    )
  }
}

function verifyElementalDamage({
  rawFields,
  fields,
  rawEnemies,
  enemies,
  rawSpells,
  rawMagic,
  skills,
}) {
  const field = { wind: -3, thunder: -2, water: 0, fire: 1, earth: 0 }
  assert.deepEqual(rawFields.find(({ id }) => id === 7).magicEffect, field)
  assert.deepEqual(fields.find(({ id }) => id === 7).magicEffect, field)
  const worm = rawEnemies.find(({ id }) => id === 9)
  const currentWorm = enemies.find(({ id }) => id === 'enemy-406').stats
  const resistance = { wind: 5, thunder: 5, water: 5, fire: 5, earth: 3 }
  for (const stats of [worm, currentWorm]) {
    assert.deepEqual(stats.elemResistance, resistance)
    assert.equal(stats.poisonResistance, 0)
    assert.equal(stats.defense + (stats.level + 6) * 4, 82)
  }
  for (const [, , id, cost, power, elemental, sound] of [
    ...playerElements,
    ['', '', '313', 11, 88, 1, 102],
    ['', '', '353', 18, 150, 6, 133],
    ['', '', '381', 10, 100, 4, 117],
  ]) {
    const spell = rawSpells.find((entry) => entry.id === Number(id))
    const raw = rawMagic.find((entry) => entry.id === spell.magicNumber)
    const skill = skills.skills.find((entry) => entry.id === id)
    assert.deepEqual(
      [raw.costMP, raw.baseDamage, raw.elemental, raw.sound],
      [cost, power, elemental, sound],
    )
    assert.deepEqual(
      [skill.cost.mp, skill.effects, skill.animation.sound],
      [cost, [{ kind: 'damage', power, elemental }], soundAsset(sound)],
    )
    assert.equal(skill.target, raw.type === 'normal' ? 'oneEnemy' : 'allEnemies')
  }
}

function verifyStatusAndHealing({
  rawSpells,
  rawMagic,
  commands,
  opcode,
  skills,
  fireSprites,
  rawItems,
  items,
  enemies,
}) {
  const cure = rawSpells.find((spell) => spell.id === 296)
  const cureCode = commands[cure.scriptOnSuccess]
  assert.equal(cure.flags.usableInBattle, true)
  assert.equal(cure.flags.usableToEnemy, false)
  assert.equal(cure.flags.applyToAll, false)
  assert.equal(rawMagic.find(({ id }) => id === cure.magicNumber).costMP, 6)
  assert.deepEqual([cureCode.opcode, cureCode.operands], [0x1b, [0, 75, 0]])
  const currentCure = skills.skills.find(({ id }) => id === '296')
  assert.deepEqual(
    [currentCure.target, currentCure.cost.mp, currentCure.effects],
    ['oneAlly', 6, [{ kind: 'healHp', amount: 75 }]],
  )
  const sleepSpell = rawSpells.find(({ id }) => id === 303)
  assert.equal(sleepSpell.scriptOnSuccess, 43085)
  assert.equal(rawMagic.find(({ id }) => id === sleepSpell.magicNumber).baseDamage, 64537)
  assert.deepEqual(opcode(43086), [0x06, [60, 38783, 0]])
  assert.deepEqual(opcode(43087), [0x2e, [2, 4, 38783]])
  assert.deepEqual(skills.skills.find(({ id }) => id === '303').effects, [
    { kind: 'gate', chance: 60 },
    { kind: 'applyStatus', status: 'sleep', turns: 4 },
  ])
  assert.deepEqual(
    ['enemy-407', 'enemy-399'].map(
      (id) => enemies.find((entry) => entry.id === id).ai.resistanceToSorcery,
    ),
    [0, 10],
  )
  const protection = rawSpells.find(({ id }) => id === 309)
  assert.deepEqual(opcode(protection.scriptOnSuccess), [0x2d, [6, 7, 0]])
  assert.deepEqual(skills.skills.find(({ id }) => id === '309').effects, [
    { kind: 'applyStatus', status: 'protect', turns: 7 },
  ])
  for (const id of ['306', '309']) {
    const rawSpell = rawSpells.find((entry) => entry.id === Number(id))
    const magic = rawMagic.find(({ id }) => id === rawSpell.magicNumber)
    assert.deepEqual(
      [magic.type, magic.effect, magic.xOffset, magic.yOffset, magic.speed, magic.special],
      ['applyToPlayer', 28, 65530, 65518, -1, 99],
    )
    const skill = skills.skills.find((entry) => entry.id === id)
    const { effectSprite, xOffset, yOffset, speed } = skill.animation
    assert.deepEqual(
      [skill.target, effectSprite, xOffset, yOffset, speed],
      ['oneAlly', 28, -6, -18, -1],
    )
  }
  assert.equal(fireSprites.chunks.find(({ chunkIndex }) => chunkIndex === 28).frameCount, 24)
  const originalCure = rawItems.find(({ id }) => id === 65)
  assert.deepEqual(
    [0, 1, 2, 3].map((offset) => opcode(originalCure.scriptOnUse + offset)),
    [0, 1, 2, 3].map((status) => [0x2f, [status, 0, 0]]),
  )
  assert.deepEqual(items.find(({ id }) => id === '65').use.effects, [
    { kind: 'removeStatus', statuses: ['confused', 'paralyzed', 'sleep', 'silence'] },
  ])
  const partyHeal = skills.skills.find(({ id }) => id === '300')
  const originalHeal = rawSpells.find(({ id }) => id === 300)
  assert.deepEqual(opcode(originalHeal.scriptOnSuccess), [0x1b, [1, 300, 0]])
  assert.deepEqual(
    [partyHeal.target, partyHeal.effects, partyHeal.animation.layerOffset],
    ['allAllies', [{ kind: 'healHp', amount: 300 }], 99],
  )
  assert.deepEqual(opcode(43085), [0x68, [43089, 0, 0]])
  assert.deepEqual(opcode(43089), [0x06, [70, 43072, 0]])
  assert.deepEqual(commands[43090], { op: 'goto', to: 'L_39391', frameDelay: 0 }, 'sleep jump')
  assert.deepEqual(opcode(39391), [0x2d, [2, 3, 0]])
  assert.deepEqual(opcode(39392), [0x1b, [0, 65535, 0]])
  assert.deepEqual(skills.skills.find(({ id }) => id === '303').execution.enemy.effects, [
    { kind: 'gate', chance: 70 },
    { kind: 'applyStatus', status: 'sleep', turns: 3 },
    { kind: 'resourceDelta', resource: 'hp', delta: -1 },
  ])
}

function verifyEnemyMagic({ rawSpells, rawMagic, skills, enemies, rawEnemies }) {
  const weaselSpell = rawSpells.find(({ id }) => id === 339)
  assert.equal(weaselSpell.flags.applyToAll, false)
  assert.deepEqual([weaselSpell.scriptOnUse, weaselSpell.scriptOnSuccess], [0, 0])
  const weaselMagic = rawMagic.find(({ id }) => id === weaselSpell.magicNumber)
  assert.deepEqual([weaselMagic.baseDamage, weaselMagic.elemental], [150, 0])
  assert.deepEqual(skills.skills.find(({ id }) => id === '339').effects, [
    { kind: 'damage', power: 150, elemental: 0 },
  ])
  const thunderSpell = rawSpells.find(({ id }) => id === 316)
  const thunderMagic = rawMagic.find(({ id }) => id === thunderSpell.magicNumber)
  assert.deepEqual([thunderMagic.baseDamage, thunderMagic.elemental], [60, 2])
  assert.equal(thunderSpell.flags.applyToAll, false)
  assert.deepEqual(skills.skills.find(({ id }) => id === '316').effects, [
    { kind: 'damage', power: 60, elemental: 2 },
  ])
  const aiSkills = new Set(
    rawEnemies.map(({ magic }) => magic).filter((id) => id > 0 && id < 65535),
  )
  function collectEnemySkills(node) {
    if (!node || typeof node !== 'object') return
    if (node.kind === 'cast' && node.skillId) aiSkills.add(Number(node.skillId))
    for (const value of Object.values(node)) collectEnemySkills(value)
  }
  for (const enemy of enemies) collectEnemySkills(enemy.ai)
  for (const id of aiSkills) {
    const spell = rawSpells.find((entry) => entry.id === id)
    const raw = rawMagic.find((entry) => entry.id === spell?.magicNumber)
    const skill = skills.skills.find((entry) => entry.id === String(id))
    const animation = skill?.animation
    assert(raw && animation, `enemy skill source: ${id}`)
    assert.deepEqual(
      [
        animation.placement,
        animation.effectSprite,
        animation.xOffset,
        animation.yOffset,
        animation.layerOffset ?? 0,
        animation.speed,
        animation.fireDelay,
        animation.effectTimes,
        animation.shake,
        animation.wave,
        animation.sound,
      ],
      [
        raw.type,
        raw.effect,
        signedWord(raw.xOffset),
        signedWord(raw.yOffset),
        signedWord(raw.special),
        raw.speed,
        raw.fireDelay,
        raw.effectTimes,
        raw.shake,
        raw.wave,
        soundAsset(raw.sound),
      ],
      `enemy skill animation source: ${id}`,
    )
    const baseDamage = signedWord(raw.baseDamage)
    const effects = skill.execution?.enemy?.effects ?? skill.effects
    assert.deepEqual(
      effects.filter(({ kind }) => kind === 'damage'),
      baseDamage > 0 ? [{ kind: 'damage', power: baseDamage, elemental: raw.elemental }] : [],
      `enemy skill inline damage source: ${id}`,
    )
  }
  return aiSkills.size
}

async function verifyEnemyCasts({
  root,
  rawEnemyObjects,
  rawEnemies,
  enemies,
  battleSprites,
  rawSpells,
  rawMagic,
  fireSprites,
  assetIndex,
}) {
  for (const [objectId, source] of Object.entries(enemyCastSources)) {
    const { abc, skillId, poses, fire, sounds, offset, type } = source
    assert.equal(
      rawEnemyObjects.find(({ objectIndex }) => objectIndex === Number(objectId)).enemyId,
      abc,
    )
    const rawEnemy = rawEnemies.find(({ id }) => id === abc)
    const enemy = enemies.find(({ id }) => id === `enemy-${objectId}`)
    const sprite = battleSprites.find(({ id }) => id === enemy.battleSprite)
    const [idle, magic, attack, wait] = poses
    assert.deepEqual(
      [rawEnemy.idleFrames, rawEnemy.magicFrames, rawEnemy.attackFrames, rawEnemy.actWaitFrames],
      poses,
    )
    assert.deepEqual(
      [
        sprite.profile.idle,
        sprite.profile.magic,
        sprite.profile.attack,
        sprite.profile.actTicksPerFrame,
      ],
      [
        { start: 0, count: idle },
        { start: idle, count: magic },
        { start: idle + magic, count: attack },
        wait,
      ],
    )
    assert.equal(rawEnemy.magicSound, sounds[0])
    assert.equal(enemy.sounds.magic, sounds[0] ? soundAsset(Math.abs(sounds[0])) : undefined)
    assert.equal(Boolean(enemy.sounds.suppressMagicEffectSound), sounds[0] < 0)
    const spell = rawSpells.find(({ id }) => id === Number(skillId))
    const raw = rawMagic.find(({ id }) => id === spell.magicNumber)
    const count = fireSprites.chunks.find(({ chunkIndex }) => chunkIndex === raw.effect).frameCount
    assert.deepEqual([raw.effect, count, raw.speed, raw.fireDelay, raw.effectTimes], fire)
    assert.deepEqual([raw.type, raw.sound, raw.shake], [type ?? 'normal', sounds[1], 0])
    assert.deepEqual([raw.xOffset, raw.yOffset, raw.special].map(signedWord), offset)
    await verifyCopiedAsset(root, assetIndex, {
      id: sprite.asset,
      kind: 'battle-sprite',
      rawPath: originalEnemySpritePath(abc),
      projectPath: projectEnemySpritePath(abc),
    })
  }
}

function verifySpellGeometry({ rawSpells, rawMagic, fireSprites }) {
  for (const [id, source] of Object.entries(spellPaintSources)) {
    const spell = rawSpells.find((entry) => entry.id === Number(id))
    const raw = rawMagic.find((entry) => entry.id === spell.magicNumber)
    assert.deepEqual(
      [raw.type, raw.effect, ...[raw.xOffset, raw.yOffset, raw.special].map(signedWord)],
      [
        source.type ?? (id === '296' ? 'applyToPlayer' : 'normal'),
        source.effect,
        source.x,
        source.y,
        source.layerOffset,
      ],
      `original magic paint inputs: ${id}`,
    )
    assert.equal(
      fireSprites.chunks.find(({ chunkIndex }) => chunkIndex === source.effect).frameCount,
      source.fireFrames,
      `original FIRE frames: ${id}`,
    )
  }
}

function verifyItemScripts({ rawItems, items, commands, opcode }) {
  const sword = rawItems.find(({ id }) => id === 166)
  const swordThrow = items.find(({ id }) => id === '166').throw
  assert(sword.flags.throwable && sword.flags.consuming && !sword.flags.applyToAll)
  assert.equal(swordThrow.target, 'oneEnemy', 'sword target')
  assert.equal(commands[sword.scriptOnThrow + 1].op, 'end', 'sword end')
  assert.deepEqual(opcode(sword.scriptOnThrow), [0x66, [344, 0, 0]])
  assert.deepEqual(swordThrow.effects, [
    {
      kind: 'magicDamage',
      baseDamage: 198,
      element: 'none',
      strength: {
        kind: 'casterAttack',
        bonus: 0,
        multiplier: { kind: 'uniformInt', min: 0, max: 3 },
      },
    },
  ])
  const rawItem = (id) => rawItems.find((item) => item.id === id)
  const authorItem = (id) => items.find((item) => item.id === String(id))
  assert.deepEqual(
    rawItems
      .filter(({ flags, scriptOnThrow }) => flags.throwable && scriptOnThrow === 0)
      .map(({ id }) => id),
    consumableThrowsWithoutEffects,
  )
  for (const id of consumableThrowsWithoutEffects) {
    const { flags } = rawItem(id)
    assert.equal(flags.consuming, true, `consuming throw ${id}`)
    assert.deepEqual(authorItem(id).throw, {
      target: flags.applyToAll ? 'allEnemies' : 'oneEnemy',
      effects: [],
    })
  }
  for (const [id, ip, cmd, target, effect] of [
    [99, 39195, [0x1b, [0, 50, 0]], 'oneAlly', { kind: 'healHp', amount: 50 }],
    [95, 43024, [0x22, [0, 1, 0]], 'oneAlly', { kind: 'revive', hpPercent: 10 }],
    [104, 39205, [0x1c, [0, 36, 0]], 'oneAlly', { kind: 'healMp', amount: 36 }],
    [145, 39524, [0x1c, [1, 250, 0]], 'allAllies', { kind: 'healMp', amount: 250 }],
  ]) {
    const { flags, scriptOnUse } = rawItem(id)
    assert.equal(scriptOnUse, ip)
    assert(flags.usable && flags.consuming)
    assert.equal(flags.applyToAll, target === 'allAllies')
    assert.deepEqual(opcode(ip), cmd, id === 99 ? 'herb 99' : `item ${id}`)
    assert.equal(commands[ip + 1].op, 'end')
    assert.deepEqual(authorItem(id).use, { target, consuming: true, effects: [effect] })
  }
}

function verifyThrownSpells({
  rawItems,
  items,
  rawObjectMagics,
  rawMagic,
  fireSprites,
  commands,
  opcode,
}) {
  const rawItem = (id) => rawItems.find((item) => item.id === id)
  const authorItem = (id) => items.find((item) => item.id === String(id))
  const fixedMagic = (baseDamage, element) => ({
    kind: 'magicDamage',
    baseDamage,
    element,
    strength: { kind: 'fixed', value: 0 },
  })
  const sentinel = fixedMagic(-999, 'none')
  for (const [id, ip, tail, effects] of [
    [67, 39565, [], [fixedMagic(85, 'wind')]],
    [116, 39356, [[0x28, [0, 552, 0]]], [sentinel, { kind: 'applyPoison', poisonId: '552' }]],
    [
      137,
      39499,
      [[0x5b, [1000, 0, 0]]],
      [
        sentinel,
        {
          kind: 'currentHpDamage',
          numerator: 1,
          denominator: 2,
          bonus: 1,
          cap: 1000,
        },
      ],
    ],
    [
      157,
      39256,
      [
        [0x28, [1, 553, 0]],
        [0x21, [1, 55, 0]],
      ],
      [
        fixedMagic(205, 'poison'),
        { kind: 'applyPoison', poisonId: '553' },
        { kind: 'fixedDamage', amount: 55 },
      ],
    ],
    [
      158,
      39263,
      [[0x39, [180, 0, 0]]],
      [sentinel, { kind: 'damageAndHealCaster', damage: 180, heal: 180 }],
    ],
  ]) {
    const { flags, scriptOnThrow } = rawItem(id)
    const object = throwMagicObjects[id]
    const source = throwPaintSources[object]
    const magicObject = rawObjectMagics.find(({ id }) => id === Number(object))
    const raw = rawMagic.find(({ id }) => id === magicObject.magicNumber)
    const current = authorItem(id).throw
    const animation = current.presentation.animation
    const all = Boolean(source.points)
    assert.equal(scriptOnThrow, ip)
    assert(flags.throwable && flags.consuming)
    assert.equal(flags.applyToAll, all)
    assert.equal(magicObject.flags.applyToAll, all)
    assert.equal(current.target, all ? 'allEnemies' : 'oneEnemy')
    assert.deepEqual(opcode(ip), [0x42, [Number(object), 0, 0]])
    for (const [offset, command] of tail.entries())
      assert.deepEqual(opcode(ip + offset + 1), command)
    assert.equal(commands[ip + tail.length + 1].op, 'end')
    assert.deepEqual(current.effects, effects)
    assert.equal(signedWord(raw.baseDamage), effects[0].baseDamage)
    assert.deepEqual(
      [raw.effect, signedWord(raw.xOffset), signedWord(raw.yOffset), signedWord(raw.special)],
      [source.effect, source.x, source.y, source.layerOffset],
    )
    assert.deepEqual(
      [
        animation.effectSprite,
        animation.xOffset,
        animation.yOffset,
        animation.layerOffset,
        animation.sound,
      ],
      [source.effect, source.x, source.y, source.layerOffset, soundAsset(raw.sound)],
    )
    assert.equal(
      fireSprites.chunks.find(({ chunkIndex }) => chunkIndex === source.effect).frameCount,
      source.fireFrames,
    )
  }
  const sentinelItems = rawItems.filter(({ scriptOnThrow }) => {
    const command = commands[scriptOnThrow]
    return command?.opcode === 0x42 && command.operands.join(',') === '24,0,0'
  })
  assert.equal(sentinelItems.length, 29)
  for (const { id } of sentinelItems) assert.deepEqual(authorItem(id).throw.effects[0], sentinel)
  return sentinelItems.length
}

function verifyPoisonTicks({ rawPoisons, poisons, rawItems, items, commands, opcode }) {
  for (const [id, ip, damage] of [
    [552, 40868, 12],
    [553, 40872, 20],
  ]) {
    assert.equal(rawPoisons.find((poison) => poison.id === id).enemyScript, ip)
    assert.deepEqual(opcode(ip), [0x21, [0, damage, 0]])
    assert.deepEqual(poisons.find((poison) => Number(poison.id) === id).enemyTicks[0], {
      hpDelta: -damage,
    })
  }
  const poison = rawPoisons.find(({ id }) => id === 551)
  assert.deepEqual(opcode(poison.playerScript), [0x1b, [0, 65529, 0]])
  assert.equal(commands[poison.playerScript + 1].op, 'end')
  assert.deepEqual(poisons.find(({ id }) => id === 551).playerTicks, [{ hpDelta: -7 }])
  for (const [id, operation, effect] of [
    [117, 0x29, 'applyPoison'],
    [87, 0x2b, 'curePoison'],
  ]) {
    const rawItem = rawItems.find((entry) => entry.id === id)
    assert.deepEqual(opcode(rawItem.scriptOnUse), [operation, [0, 551, 0]])
    assert.equal(rawItem.flags.consuming, true)
    assert.equal(rawItem.flags.applyToAll, false)
    assert.deepEqual(items.find((entry) => entry.id === String(id)).use, {
      target: 'oneAlly',
      consuming: true,
      effects: [{ kind: effect, poisonId: '551' }],
    })
  }
}

const battleTables = {
  rawTeams: 'data/extracted/data/enemy-teams.json',
  rawEnemies: 'data/extracted/data/enemies.json',
  enemies: 'projects/pal/content/enemies.json',
  teams: 'projects/pal/content/enemy-teams.json',
  items: 'projects/pal/content/items.json',
  rawSpells: 'data/extracted/data/spells.json',
  rawMagic: 'data/extracted/data/magic.json',
  rawObjectMagics: 'data/extracted/data/object-magics.json',
  rawEnemyObjects: 'data/extracted/data/enemy-objects.json',
  events: 'data/extracted/events/all.json',
  skills: 'projects/pal/content/skills.json',
  rawItems: 'data/extracted/data/items.json',
  rawPoisons: 'data/extracted/data/object-poisons.json',
  poisons: 'projects/pal/content/poisons.json',
  assetIndex: 'projects/pal/assets/index.json',
  rawRoles: 'data/extracted/data/player-roles.json',
  actors: 'projects/pal/content/actors.json',
  rawFields: 'data/extracted/data/battle-fields.json',
  fields: 'projects/pal/content/battle-fields.json',
  rawLevelUp: 'data/extracted/data/level-up-magic.json',
  experience: 'data/extracted/data/level-up-exp.json',
  fireSprites: 'data/extracted/data/fire-sprites.json',
  battleSprites: 'projects/pal/content/battle-sprites.json',
}

/** Verify the data premises before either engine is launched. */
export async function verifyBattleFoundationSources(root) {
  const tables = await Promise.all(
    Object.entries(battleTables).map(async ([key, path]) => [
      key,
      JSON.parse(await readFile(resolve(root, path), 'utf8')),
    ]),
  )
  const {
    rawTeams,
    rawEnemies,
    enemies,
    teams,
    items,
    rawSpells,
    rawMagic,
    rawObjectMagics,
    rawEnemyObjects,
    events,
    skills,
    rawItems,
    rawPoisons,
    poisons,
    assetIndex,
    rawRoles,
    actors,
    rawFields,
    fields,
    rawLevelUp,
    experience,
    fireSprites,
    battleSprites,
  } = Object.fromEntries(tables)
  verifyInitialLevels(rawRoles, actors, experience)
  verifyRosters(rawTeams, teams, rawEnemyObjects)
  await verifyHeroFace(root, actors, assetIndex)
  const commands = events.segments.find(({ name }) => name === 'all').commands
  const opcode = (ip) => [commands[ip].opcode, commands[ip].operands]
  verifyBattleParty({ rawRoles, actors, rawLevelUp })
  verifyEnemyStats({ rawEnemies, enemies, rawEnemyObjects })
  verifyElementalDamage({ rawFields, fields, rawEnemies, enemies, rawSpells, rawMagic, skills })
  verifyStatusAndHealing({
    rawSpells,
    rawMagic,
    commands,
    opcode,
    skills,
    fireSprites,
    rawItems,
    items,
    enemies,
  })
  const enemySpellCount = verifyEnemyMagic({ rawSpells, rawMagic, skills, enemies, rawEnemies })
  await verifyEnemyCasts({
    root,
    rawEnemyObjects,
    rawEnemies,
    enemies,
    battleSprites,
    rawSpells,
    rawMagic,
    fireSprites,
    assetIndex,
  })
  verifySpellGeometry({ rawSpells, rawMagic, fireSprites })
  verifyItemScripts({ rawItems, items, commands, opcode })
  const zeroDamageThrows = verifyThrownSpells({
    rawItems,
    items,
    rawObjectMagics,
    rawMagic,
    fireSprites,
    commands,
    opcode,
  })
  verifyPoisonTicks({ rawPoisons, poisons, rawItems, items, commands, opcode })
  await Promise.all([
    verifyAudioSources(root, assetIndex),
    verifyPaintFireSources(root, assetIndex),
  ])
  return {
    enemy: 'enemy-399',
    hp: 30,
    exp: 1,
    cash: 3,
    herb: '99',
    healing: 50,
    cure: '296',
    cureMP: 6,
    mechanismTeams: [...Object.values(mechanismEnemies).map(({ team }) => team), 116, 62],
    sleep: '303',
    poison: 551,
    antidote: '87',
    itemEffects: { teams: [1, 3, 80, 115], rawZeroDamageThrows: zeroDamageThrows },
    enemyCast: { spells: enemySpellCount, sprites: Object.keys(enemyCastSources).length },
    audioAssets: Object.keys(soundFrames).length,
  }
}
