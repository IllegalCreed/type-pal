import {
  assertArray,
  assertObject,
  requireFiniteNumber,
  requireKeys,
  requireOnlyKeys,
  requireSafeInteger,
  validateOptionalAssetId,
} from './content-validation-fields.js'
import {
  ENEMY_RUNTIME_SKILL_EFFECT_KINDS,
  type SkillData,
  type SkillEffect,
  type SkillExecutionSide,
  type SkillTarget,
} from './skill.js'
import { validateSkillAnimation } from './skill-animation-validation.js'

const SKILL_TARGETS = {
  oneEnemy: true,
  allEnemies: true,
  oneAlly: true,
  allAllies: true,
  self: true,
} satisfies Record<SkillTarget, true>

const SKILL_EFFECT_KINDS = {
  damage: true,
  healHp: true,
  healMp: true,
  revive: true,
  applyStatus: true,
  removeStatus: true,
  applyPoison: true,
  curePoison: true,
  buffStat: true,
  gate: true,
  instantKill: true,
  resourceDelta: true,
  steal: true,
  collectTreasure: true,
  summon: true,
  trance: true,
  fleeBattle: true,
  moneyDamage: true,
} satisfies Record<SkillEffect['kind'], true>

const enemyEffects = new Set<string>(ENEMY_RUNTIME_SKILL_EFFECT_KINDS)

export function validateSkills(json: unknown): {
  skills: SkillData[]
  levelUp: Record<string, unknown>
} {
  const document = assertObject(json, 'skills')
  requireKeys(document, ['skills', 'levelUp'], 'skills')
  const skills = assertArray<SkillData>(document.skills, 'skills.skills')
  skills.forEach((skill, index) => {
    validateSkill(skill, `skills.skills[${index}]`)
  })
  const levelUp = assertObject(document.levelUp, 'skills.levelUp')
  return { skills, levelUp }
}

function validateSkill(input: unknown, path: string): void {
  const skill = assertObject(input, path)
  requireKeys(skill, ['id', 'name', 'cost', 'target', 'effects', 'animation'], path)
  const target = skill.target
  if (!isSkillTarget(target))
    throw new Error(`${path}.target: 期望 oneEnemy/allEnemies/oneAlly/allAllies/self`)
  if (
    skill.lifetimeLimit !== undefined &&
    requireSafeInteger(skill.lifetimeLimit, `${path}.lifetimeLimit`) <= 0
  )
    throw new Error(`${path}.lifetimeLimit: 期望正整数`)
  validateSkillCost(skill.cost, `${path}.cost`)
  const animationPath = `${path}.animation`
  validateSkillAnimation(assertObject(skill.animation, animationPath), animationPath, target)
  validateEffects(skill.effects, `${path}.effects`, 'base')
  if (skill.execution !== undefined) validateExecution(skill.execution, `${path}.execution`, target)
}

function isSkillTarget(value: unknown): value is SkillTarget {
  return typeof value === 'string' && Object.hasOwn(SKILL_TARGETS, value)
}

function validateSkillCost(input: unknown, path: string): void {
  const cost = assertObject(input, path)
  if (cost.items !== undefined) {
    const items = assertArray<unknown>(cost.items, `${path}.items`)
    items.forEach((entry, i) => {
      const where = `${path}.items[${i}]`
      const itemCost = assertObject(entry, where)
      requireOnlyKeys(itemCost, ['itemId', 'amount'], where)
      requireKeys(itemCost, ['itemId', 'amount'], where)
      if (typeof itemCost.itemId !== 'string' || itemCost.itemId.length === 0)
        throw new Error(`${where}.itemId: 期望非空物品 ID`)
      if (requireSafeInteger(itemCost.amount, `${where}.amount`) <= 0)
        throw new Error(`${where}.amount: 期望正整数`)
    })
  }
  if (cost.missingItemsText !== undefined) {
    const where = `${path}.missingItemsText`
    if (typeof cost.missingItemsText !== 'string' || !cost.missingItemsText.trim())
      throw new Error(`${where}: 期望非空提示文字`)
    if (!Array.isArray(cost.items) || !cost.items.length) throw new Error(`${where}: 需要物品消耗`)
  }
}

function validateEffects(input: unknown, path: string, layer: 'base' | SkillExecutionSide): void {
  assertArray<unknown>(input, path).forEach((value, index) => {
    const where = `${path}[${index}]`
    const effect = assertObject(value, where)
    validateSkillEffect(effect, where)
    if (layer === 'enemy' && !enemyEffects.has(String(effect.kind)))
      throw new Error(`${where}.kind: 敌方 runtime 不支持 ${String(effect.kind)}`)
  })
}

/** 缺席的分支字段继承公共层。显式空数组清空效果，不能视作缺席。 */
function validateExecution(input: unknown, path: string, target: SkillTarget): void {
  const execution = assertObject(input, path)
  requireOnlyKeys(execution, ['player', 'enemy'], path)
  for (const side of ['player', 'enemy'] as const) {
    const raw = execution[side]
    if (raw === undefined) continue
    const where = `${path}.${side}`
    const override = assertObject(raw, where)
    requireOnlyKeys(override, ['effects', 'animation', 'prepare'], where)
    if (override.effects !== undefined) validateEffects(override.effects, `${where}.effects`, side)
    if (override.animation !== undefined) {
      const animationPath = `${where}.animation`
      validateSkillAnimation(
        assertObject(override.animation, animationPath),
        animationPath,
        side === 'player' ? target : undefined,
      )
    }
    if (override.prepare !== undefined) {
      if (side === 'enemy') throw new Error(`${where}.prepare: 敌方 runtime 不支持施法前置效果`)
      validatePlayerPreparation(override.prepare, `${where}.prepare`)
    }
  }
}

function validatePlayerPreparation(input: unknown, path: string): void {
  const prepares = assertArray<unknown>(input, path)
  if (prepares.length > 1) throw new Error(`${path}: 只允许一个前置资源效果`)
  if (prepares.length === 0) return
  const where = `${path}[0]`
  const prepare = assertObject(prepares[0], where)
  requireOnlyKeys(prepare, ['kind', 'resource', 'multiplier', 'consume'], where)
  if (prepare.kind !== 'remainingResourceDamage') throw new Error(`${where}.kind: 未知前置效果`)
  if (prepare.resource !== 'mp' || prepare.consume !== 'all')
    throw new Error(`${where}: 只支持清空剩余 MP`)
  requireFiniteNumber(prepare.multiplier, `${where}.multiplier`, { positive: true })
}

function validateSkillEffect(effect: Record<string, unknown>, ctx: string): void {
  if (typeof effect.kind !== 'string') throw new Error(`${ctx}.kind: 期望 string`)
  if (!Object.hasOwn(SKILL_EFFECT_KINDS, effect.kind))
    throw new Error(`${ctx}.kind: 未知技能效果 ${effect.kind}`)
  if (effect.kind === 'summon') {
    if ('godId' in effect) throw new Error(`${ctx}.godId: 已退役；请使用 battleSprite`)
    if (typeof effect.battleSprite !== 'string' || effect.battleSprite.length === 0)
      throw new Error(`${ctx}.battleSprite: 期望非空 BattleSpriteDef.id`)
    for (const key of ['xOffset', 'yOffset'] as const)
      if (effect[key] !== undefined) requireSafeInteger(effect[key], `${ctx}.${key}`)
    validateOptionalAssetId(effect, 'sound', ctx)
  }
  if (effect.kind === 'trance') {
    if ('sprite' in effect) throw new Error(`${ctx}.sprite: 已退役；请使用 battleSprite`)
    if (typeof effect.battleSprite !== 'string' || effect.battleSprite.length === 0)
      throw new Error(`${ctx}.battleSprite: 期望非空 BattleSpriteDef.id`)
  }
  if (effect.kind === 'resourceDelta') {
    requireOnlyKeys(effect, ['kind', 'resource', 'delta'], ctx)
    if (effect.resource !== 'hp' && effect.resource !== 'mp')
      throw new Error(`${ctx}.resource: 只支持 hp/mp`)
    requireFiniteNumber(effect.delta, `${ctx}.delta`)
  }
}
