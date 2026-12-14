import {
  assertArray,
  assertObject,
  isAllowedString,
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
  type SkillTarget,
  skillAnimationFrameDurationMs,
} from './skill.js'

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

export function validateSkills(json: unknown): {
  skills: SkillData[]
  levelUp: Record<string, unknown>
} {
  const enemyRuntimeEffectKinds = new Set<string>(ENEMY_RUNTIME_SKILL_EFFECT_KINDS)
  const o = assertObject(json, 'skills')
  requireKeys(o, ['skills', 'levelUp'], 'skills')
  const skills = assertArray<SkillData>((json as { skills: unknown }).skills, 'skills.skills')
  skills.forEach((s, i) => {
    const so = assertObject(s, `skills.skills[${i}]`) as Record<string, unknown>
    requireKeys(so, ['id', 'name', 'cost', 'target', 'effects', 'animation'], `skills.skills[${i}]`)
    if (typeof so.target !== 'string' || !Object.hasOwn(SKILL_TARGETS, so.target))
      throw new Error(`skills.skills[${i}].target: 期望 oneEnemy/allEnemies/oneAlly/allAllies/self`)
    if (so.lifetimeLimit !== undefined) {
      const lifetimeLimit = requireSafeInteger(
        so.lifetimeLimit,
        `skills.skills[${i}].lifetimeLimit`,
      )
      if (lifetimeLimit <= 0) throw new Error(`skills.skills[${i}].lifetimeLimit: 期望正整数`)
    }
    const cost = assertObject(so.cost, `skills.skills[${i}].cost`) as Record<string, unknown>
    if (cost.items !== undefined) {
      const items = assertArray<Record<string, unknown>>(
        cost.items,
        `skills.skills[${i}].cost.items`,
      )
      items.forEach((entry, itemIndex) => {
        const where = `skills.skills[${i}].cost.items[${itemIndex}]`
        const itemCost = assertObject(entry, where) as Record<string, unknown>
        requireOnlyKeys(itemCost, ['itemId', 'amount'], where)
        requireKeys(itemCost, ['itemId', 'amount'], where)
        if (typeof itemCost.itemId !== 'string' || itemCost.itemId.length === 0)
          throw new Error(`${where}.itemId: 期望非空物品 ID`)
        const amount = requireSafeInteger(itemCost.amount, `${where}.amount`)
        if (amount <= 0) throw new Error(`${where}.amount: 期望正整数`)
      })
    }
    if (cost.missingItemsText !== undefined) {
      const where = `skills.skills[${i}].cost.missingItemsText`
      if (typeof cost.missingItemsText !== 'string' || !cost.missingItemsText.trim())
        throw new Error(`${where}: 期望非空提示文字`)
      if (!Array.isArray(cost.items) || !cost.items.length)
        throw new Error(`${where}: 需要物品消耗`)
    }
    const animation = assertObject(so.animation, `skills.skills[${i}].animation`) as Record<
      string,
      unknown
    >
    validateSkillAnimation(animation, `skills.skills[${i}].animation`, so.target === 'allEnemies')
    const effects = assertArray<Record<string, unknown>>(so.effects, `skills.skills[${i}].effects`)
    effects.forEach((effect, effectIndex) => {
      validateSkillEffect(
        assertObject(effect, `skills.skills[${i}].effects[${effectIndex}]`) as Record<
          string,
          unknown
        >,
        `skills.skills[${i}].effects[${effectIndex}]`,
      )
    })
    if (so.execution !== undefined) {
      const execution = assertObject(so.execution, `skills.skills[${i}].execution`) as Record<
        string,
        unknown
      >
      requireOnlyKeys(execution, ['player', 'enemy'], `skills.skills[${i}].execution`)
      for (const side of ['player', 'enemy'] as const) {
        const raw = execution[side]
        if (raw === undefined) continue
        const override = assertObject(raw, `skills.skills[${i}].execution.${side}`) as Record<
          string,
          unknown
        >
        requireOnlyKeys(
          override,
          ['effects', 'animation', 'prepare'],
          `skills.skills[${i}].execution.${side}`,
        )
        if (override.effects !== undefined) {
          const branchEffects = assertArray<Record<string, unknown>>(
            override.effects,
            `skills.skills[${i}].execution.${side}.effects`,
          )
          branchEffects.forEach((effect, effectIndex) => {
            validateSkillEffect(
              assertObject(
                effect,
                `skills.skills[${i}].execution.${side}.effects[${effectIndex}]`,
              ) as Record<string, unknown>,
              `skills.skills[${i}].execution.${side}.effects[${effectIndex}]`,
            )
            if (side === 'enemy' && !enemyRuntimeEffectKinds.has(String(effect.kind)))
              throw new Error(
                `skills.skills[${i}].execution.enemy.effects[${effectIndex}].kind: 敌方 runtime 不支持 ${String(effect.kind)}`,
              )
          })
        }
        if (override.animation !== undefined)
          validateSkillAnimation(
            assertObject(
              override.animation,
              `skills.skills[${i}].execution.${side}.animation`,
            ) as Record<string, unknown>,
            `skills.skills[${i}].execution.${side}.animation`,
            side === 'player' && so.target === 'allEnemies',
          )
        if (override.prepare !== undefined) {
          if (side === 'enemy')
            throw new Error(
              `skills.skills[${i}].execution.enemy.prepare: 敌方 runtime 不支持施法前置效果`,
            )
          const prepares = assertArray<Record<string, unknown>>(
            override.prepare,
            `skills.skills[${i}].execution.${side}.prepare`,
          )
          if (prepares.length > 1)
            throw new Error(`skills.skills[${i}].execution.${side}.prepare: 只允许一个前置资源效果`)
          prepares.forEach((prepare, prepareIndex) => {
            const po = assertObject(
              prepare,
              `skills.skills[${i}].execution.${side}.prepare[${prepareIndex}]`,
            ) as Record<string, unknown>
            requireOnlyKeys(
              po,
              ['kind', 'resource', 'multiplier', 'consume'],
              `skills.skills[${i}].execution.${side}.prepare[${prepareIndex}]`,
            )
            if (po.kind !== 'remainingResourceDamage')
              throw new Error(
                `skills.skills[${i}].execution.${side}.prepare[${prepareIndex}].kind: 未知前置效果`,
              )
            if (po.resource !== 'mp' || po.consume !== 'all')
              throw new Error(
                `skills.skills[${i}].execution.${side}.prepare[${prepareIndex}]: 只支持清空剩余 MP`,
              )
            requireFiniteNumber(
              po.multiplier,
              `skills.skills[${i}].execution.${side}.prepare[${prepareIndex}].multiplier`,
              { positive: true },
            )
          })
        }
      }
    }
  })
  assertObject((json as { levelUp: unknown }).levelUp, 'skills.levelUp')
  return { skills, levelUp: (json as { levelUp: Record<string, unknown> }).levelUp }
}

export function validateSkillAnimation(
  animation: Record<string, unknown>,
  ctx: string,
  allowGroupBlow = false,
): void {
  requireOnlyKeys(
    animation,
    [
      'effectSprite',
      'placement',
      'xOffset',
      'yOffset',
      'layerOffset',
      'speed',
      'fireDelay',
      'effectTimes',
      'shake',
      'preShake',
      ...(allowGroupBlow ? ['blow'] : []),
      'wave',
      'sound',
      'keepEffect',
    ],
    ctx,
  )
  if (!Number.isInteger(animation.effectSprite) || (animation.effectSprite as number) < 0)
    throw new Error(`${ctx}.effectSprite: 期望非负整数`)
  if (
    animation.placement !== undefined &&
    !isAllowedString(animation.placement, ['normal', 'attackAll', 'attackWhole', 'attackField'])
  )
    throw new Error(`${ctx}.placement: 非法落点模式`)
  for (const key of ['xOffset', 'yOffset', 'layerOffset', 'wave'])
    if (animation[key] !== undefined) requireFiniteNumber(animation[key], `${ctx}.${key}`)
  for (const key of ['fireDelay', 'effectTimes', 'shake']) {
    const count = animation[key]
    if (count !== undefined && requireSafeInteger(count, `${ctx}.${key}`) < 0)
      throw new Error(`${ctx}.${key}: 期望非负整数`)
  }
  if (animation.speed !== undefined) {
    const speed = requireFiniteNumber(animation.speed, `${ctx}.speed`)
    // The authored speed is signed. Playback requires its converted duration to be positive.
    const durationMs = skillAnimationFrameDurationMs(speed)
    if (!Number.isFinite(durationMs) || durationMs <= 0)
      throw new Error(`${ctx}.speed: 帧时长必须为正的有限数`)
  }
  if (animation.keepEffect !== undefined && typeof animation.keepEffect !== 'boolean')
    throw new Error(`${ctx}.keepEffect: 期望 boolean`)
  if (animation.blow !== undefined) {
    const blow = requireSafeInteger(animation.blow, `${ctx}.blow`)
    if (blow < -32768 || blow > 32767) throw new Error(`${ctx}.blow: 期望有符号 16 位整数`)
    if (animation.placement === undefined || animation.placement === 'normal')
      throw new Error(`${ctx}.blow: 需要全体攻击落点`)
  }
  if (animation.preShake !== undefined) {
    const pre = assertObject(animation.preShake, `${ctx}.preShake`) as Record<string, unknown>
    requireOnlyKeys(pre, ['frames', 'level'], `${ctx}.preShake`)
    requireFiniteNumber(pre.frames, `${ctx}.preShake.frames`, { positive: true, integer: true })
    requireFiniteNumber(pre.level, `${ctx}.preShake.level`, { positive: true })
  }
  validateOptionalAssetId(animation, 'sound', ctx)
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
