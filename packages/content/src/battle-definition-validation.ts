import type { CommandValidationOptions } from './author-script-core.js'
import {
  assertArray,
  assertObject,
  requireFiniteNumber,
  requireKeys,
  requireOnlyKeys,
  validateOptionalAssetId,
  validateSoundFields,
} from './content-validation-fields.js'
import type { BattleFieldDef, EnemyDef, EnemyStats } from './enemy.js'
import {
  checkBattleChoreography,
  checkEnemyAi,
  checkEnemyOnDefeatedCommands,
} from './enemy-script.js'

const COMBAT_ELEMENTS = ['wind', 'thunder', 'water', 'fire', 'earth'] as const

/** 战场定义 guard；背景只接受稳定 AssetId，缺席明确表示黑底。 */
export function validateBattleFields(json: unknown): BattleFieldDef[] {
  const arr = assertArray<BattleFieldDef>(json, 'battleFields')
  const ids = new Set<number>()
  arr.forEach((field, index) => {
    const ctx = `battleFields[${index}]`
    const record = assertObject(field, ctx) as Record<string, unknown>
    requireKeys(record, ['id', 'screenWave', 'magicEffect'], ctx)
    // 保留旧字段的专用升级诊断，再进入严格 unknown-key 门。
    if ('bg' in record) throw new Error(`${ctx}.bg: 旧路径字段已退役，请升级为 background AssetId`)
    requireOnlyKeys(record, ['id', 'name', 'background', 'screenWave', 'magicEffect'], ctx)
    if (!Number.isSafeInteger(record.id) || Number(record.id) < 0)
      throw new Error(`${ctx}.id: 期望非负安全整数`)
    const id = Number(record.id)
    if (ids.has(id)) throw new Error(`${ctx}.id: 重复战场 id ${id}`)
    ids.add(id)
    if (record.name !== undefined && typeof record.name !== 'string')
      throw new Error(`${ctx}.name: 期望 string`)
    validateOptionalAssetId(record, 'background', ctx)
    if (typeof record.screenWave !== 'number' || !Number.isFinite(record.screenWave))
      throw new Error(`${ctx}.screenWave: 期望有限数`)
    const magicEffect = assertObject(record.magicEffect, `${ctx}.magicEffect`) as Record<
      string,
      unknown
    >
    requireKeys(magicEffect, COMBAT_ELEMENTS, `${ctx}.magicEffect`)
    requireOnlyKeys(magicEffect, COMBAT_ELEMENTS, `${ctx}.magicEffect`)
    for (const element of COMBAT_ELEMENTS) {
      if (typeof magicEffect[element] !== 'number' || !Number.isFinite(magicEffect[element]))
        throw new Error(`${ctx}.magicEffect.${element}: 期望有限数`)
    }
  })
  return arr
}

const ENEMY_NUMBER_FIELDS = [
  'health',
  'level',
  'exp',
  'cash',
  'attackStrength',
  'magicStrength',
  'defense',
  'dexterity',
  'fleeRate',
  'physicalResistance',
  'poisonResistance',
  'collectValue',
] as const satisfies readonly (keyof EnemyStats)[]

function validateEnemyStats(value: unknown, path: string): void {
  const stats = assertObject(value, path)
  for (const field of ENEMY_NUMBER_FIELDS) requireFiniteNumber(stats[field], `${path}.${field}`)
  const resistancePath = `${path}.elemResistance`
  const resistances = assertObject(stats.elemResistance, resistancePath)
  for (const element of COMBAT_ELEMENTS)
    requireFiniteNumber(resistances[element], `${resistancePath}.${element}`)
  if (typeof stats.dualMove !== 'boolean') throw new Error(`${path}.dualMove: 期望 boolean`)
}

/** 校验供战斗核直接读取的敌人字段，跨表引用由引用校验负责。 */
export function validateEnemies(json: unknown, options: CommandValidationOptions = {}): EnemyDef[] {
  const arr = assertArray<EnemyDef>(json, 'enemies')
  arr.forEach((enemy, index) => {
    const ctx = `enemies[${index}]`
    const record = assertObject(enemy, ctx) as Record<string, unknown>
    requireKeys(record, ['id', 'name', 'battleSprite', 'yPosOffset', 'stats', 'ai', 'sounds'], ctx)
    if (typeof record.id !== 'string' || record.id.length === 0)
      throw new Error(`${ctx}.id: 期望非空 string`)
    if ('spriteNum' in record || 'spritePath' in record || 'anim' in record)
      throw new Error(
        `${ctx}: 旧 spriteNum/spritePath/anim 已退役；请使用 battleSprite + yPosOffset`,
      )
    if (typeof record.battleSprite !== 'string' || record.battleSprite.length === 0)
      throw new Error(`${ctx}.battleSprite: 期望非空 BattleSpriteDef.id`)
    if (typeof record.yPosOffset !== 'number' || !Number.isFinite(record.yPosOffset))
      throw new Error(`${ctx}.yPosOffset: 期望有限数`)
    validateEnemyStats(record.stats, `${ctx}.stats`)
    if (record.steal !== undefined) {
      const steal = assertObject(record.steal, `${ctx}.steal`)
      if (typeof steal.itemId !== 'string') throw new Error(`${ctx}.steal.itemId: 期望 string`)
      requireFiniteNumber(steal.count, `${ctx}.steal.count`)
    }
    if (record.attackEquivItem !== undefined) {
      const effect = assertObject(record.attackEquivItem, `${ctx}.attackEquivItem`)
      if (typeof effect.itemId !== 'string')
        throw new Error(`${ctx}.attackEquivItem.itemId: 期望 string`)
      requireFiniteNumber(effect.rate, `${ctx}.attackEquivItem.rate`)
    }
    checkEnemyAi(record.ai, `${ctx}.ai`, options)
    const sounds = validateSoundFields(
      record.sounds,
      ['attack', 'action', 'magic', 'death', 'call'],
      `${ctx}.sounds`,
    )
    if (
      sounds.suppressMagicEffectSound !== undefined &&
      typeof sounds.suppressMagicEffectSound !== 'boolean'
    )
      throw new Error(`${ctx}.sounds.suppressMagicEffectSound: 期望 boolean`)
    if (record.choreography !== undefined) {
      checkBattleChoreography(record.choreography, `${ctx}.choreography`, options)
    }
    if (record.onDefeated !== undefined)
      checkEnemyOnDefeatedCommands(record.onDefeated, `${ctx}.onDefeated`, options)
  })
  return arr
}
