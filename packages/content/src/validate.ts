// 工程 JSON 的形状和字段约束。跨表指向由引用校验负责。

import { findAssetRecord } from './asset.js'
import {
  type CommandValidationOptions,
  checkBaseAuthorCommands,
  checkBaseEntityBehaviors,
  checkBaseEntityPages,
  checkBaseSceneHooks,
} from './author-script-core.js'
import {
  assertArray,
  assertObject,
  isAllowedString,
  registerUniqueId,
  requireFiniteNumber,
  requireKeys,
  requireOnlyKeys,
  validateOptionalAssetId,
  validateSoundFields,
} from './content-validation-fields.js'
import type { ActorDef, AssetCatalogV1, PoisonDef, SpriteDef } from './index.js'
import { isMapAssetId } from './map-index.js'
import type { BaseSceneDef } from './scene-core.js'

export { validateBattleFields, validateEnemies } from './battle-definition-validation.js'
export { checkThrowSpec, validateAuthorItemCore, validateItems } from './item-validation.js'
export {
  validateCurrentManifestStartup,
  validateStartWorld,
  validateStartWorldResources,
} from './project-startup-validation.js'
export { validateSkills } from './skill-validation.js'

function validateGridPos(x: unknown, ctx: string): void {
  const pos = assertObject(x, ctx) as { col?: unknown; row?: unknown; height?: unknown }
  requireKeys(pos, ['col', 'row', 'height'], ctx)
  for (const key of ['col', 'row', 'height'] as const) {
    if (typeof pos[key] !== 'number' || !Number.isFinite(pos[key]))
      throw new Error(`${ctx}.${key}: 期望有限数`)
  }
}

function validateFacing(x: unknown, ctx: string): void {
  if (x !== 'up' && x !== 'down' && x !== 'left' && x !== 'right')
    throw new Error(`${ctx}: 期望 up/down/left/right`)
}

function validateScenePlacement(scene: Record<string, unknown>, path: string): unknown[] {
  requireKeys(scene, ['id', 'mapId', 'entry', 'entities'], path)
  if (typeof scene.id !== 'string') throw new Error(`${path}: id 非string`)
  if (!isMapAssetId(scene.mapId)) throw new Error(`${path}.mapId: 期望合法稳定地图 id`)
  const entry = assertObject(scene.entry, `${path}.entry`)
  requireKeys(entry, ['pos', 'facing'], `${path}.entry`)
  validateGridPos(entry.pos, `${path}.entry.pos`)
  validateFacing(entry.facing, `${path}.entry.facing`)
  if (scene.entries !== undefined) {
    const entries = assertObject(scene.entries, `${path}.entries`)
    for (const [id, value] of Object.entries(entries)) {
      if (!id) throw new Error(`${path}.entries: 命名落点 id 不能为空`)
      const entryPath = `${path}.entries.${id}`
      const named = assertObject(value, entryPath)
      requireKeys(named, ['pos'], entryPath)
      if (named.label !== undefined && typeof named.label !== 'string')
        throw new Error(`${entryPath}.label: 期望 string`)
      validateGridPos(named.pos, `${entryPath}.pos`)
      if (named.facing !== undefined) validateFacing(named.facing, `${entryPath}.facing`)
    }
  }
  return assertArray(scene.entities, `${path}.entities`)
}

function validateEntityPlacement(entity: Record<string, unknown>, path: string): void {
  requireKeys(entity, ['id', 'pos'], path)
  if (typeof entity.id !== 'string' || !entity.id.trim()) throw new Error(`${path}.id: 期望非空 id`)
  validateGridPos(entity.pos, `${path}.pos`)
  if (entity.label !== undefined && (typeof entity.label !== 'string' || !entity.label.trim()))
    throw new Error(`${path}.label: 期望非空字符串`)
  const references = ['actor', 'sprite', 'zone'].filter((key) => key in entity).length
  if (references !== 1)
    throw new Error(`${path}: 须恰有 actor/sprite/zone 之一(现 ${references} 个)`)
  if ('zone' in entity) {
    if (entity.zone !== true) throw new Error(`${path}.zone: 期望 true`)
    if ('facing' in entity) throw new Error(`${path}.facing: zone 无朝向`)
  } else {
    const reference = 'actor' in entity ? 'actor' : 'sprite'
    if (typeof entity[reference] !== 'string') throw new Error(`${path}.${reference}: 期望 string`)
    if ('facing' in entity) validateFacing(entity.facing, `${path}.facing`)
  }
  for (const flag of ['hidden', 'collide'] as const)
    if (entity[flag] !== undefined && typeof entity[flag] !== 'boolean')
      throw new Error(`${path}.${flag}: 期望 boolean`)
  if (entity.zBias !== undefined) requireFiniteNumber(entity.zBias, `${path}.zBias`)
}

/** 当前场景共享形状 guard；脚本命令方言由调用方显式注入。 */
export function validateBaseScenes(
  json: unknown,
  options: CommandValidationOptions = {},
): BaseSceneDef[] {
  const arr = assertArray<BaseSceneDef>(json, 'scenes')
  arr.forEach((scene, sceneIndex) => {
    const scenePath = `scenes[${sceneIndex}]`
    const sceneRecord = assertObject(scene, scenePath) as Record<string, unknown>
    if ('onEnter' in sceneRecord)
      throw new Error(`${scenePath}.onEnter: current 作者态脚本必须位于 hooks.onEnter`)
    if ('onTeleport' in sceneRecord)
      throw new Error(`${scenePath}.onTeleport: current 作者态脚本必须位于 hooks.onTeleport`)
    checkBaseSceneHooks(sceneRecord.hooks, `${scenePath}.hooks`, options)

    const entities = assertArray<Record<string, unknown>>(
      sceneRecord.entities,
      `${scenePath}.entities`,
    )
    entities.forEach((entity, entityIndex) => {
      const entityPath = `${scenePath}.entities[${entityIndex}]`
      const entityRecord = assertObject(entity, entityPath) as Record<string, unknown>
      const hasPages = entityRecord.pages !== undefined
      if (hasPages)
        checkBaseEntityPages(
          entityRecord.pages,
          entityRecord.behaviors,
          entityRecord.initialPage,
          entityPath,
          options,
        )
      else {
        if (entityRecord.initialPage !== undefined)
          throw new Error(`${entityPath}.initialPage: 必须与非空 pages 一起声明`)
        if (entityRecord.behaviors !== undefined)
          checkBaseEntityBehaviors(entityRecord.behaviors, entityPath, options)
      }

      if (entityRecord.hostile !== undefined) {
        const hostile = assertObject(entityRecord.hostile, `${entityPath}.hostile`) as Record<
          string,
          unknown
        >
        if (hostile.onLose !== undefined && hostile.onLose !== 'gameOver')
          checkBaseAuthorCommands(hostile.onLose, `${entityPath}.hostile.onLose`, options)
      }
    })
    if (scene.battleMusicStage !== undefined) {
      const path = `${scenePath}.battleMusicStage`
      const gate = scene.battleMusicStage
      assertObject(gate, path)
      const keys = ['entity', 'behavior', 'stage']
      requireKeys(gate, keys, path)
      requireOnlyKeys(gate, [...keys, 'otherwise', 'alsoOnTeleport'], path)
      if (
        Object.hasOwn(gate, 'otherwise') &&
        (typeof gate.otherwise !== 'string' || !gate.otherwise.trim())
      )
        throw new Error(`${path}.otherwise: 需要有效的音乐资源 ID`)
      if (
        typeof scene.battleMusic !== 'string' ||
        !scene.battleMusic ||
        ![gate.entity, gate.behavior, gate.stage].every((id) => typeof id === 'string' && id.length)
      )
        throw new Error(`${path}: 需要场景战斗曲和有效的实体、触发行为、阶段`)
      const trigger = scene.entities.find((e) => e.id === gate.entity)?.behaviors?.trigger
      const behavior =
        trigger && Object.hasOwn(trigger, gate.behavior) ? trigger[gate.behavior] : undefined
      if (!behavior?.flow.stages.some((s) => s.id === gate.stage))
        throw new Error(`${path}: 本场景不存在指定的触发阶段`)
      if (Object.hasOwn(gate, 'alsoOnTeleport')) {
        const label = `${path}.alsoOnTeleport`
        const alternate = assertObject(gate.alsoOnTeleport, label)
        const fields = ['hook', 'stage']
        requireKeys(alternate, fields, label)
        requireOnlyKeys(alternate, fields, label)
        const variants = scene.hooks?.onTeleport?.variants
        const { hook, stage } = alternate
        if (
          typeof hook !== 'string' ||
          !hook.trim() ||
          typeof stage !== 'string' ||
          !stage.trim() ||
          !variants ||
          !Object.hasOwn(variants, hook) ||
          !variants[hook]?.flow.stages.some((s) => s.id === stage)
        )
          throw new Error(`${label}: 本场景不存在指定的传送阶段`)
      }
    }
  })

  arr.forEach((scene, sceneIndex) => {
    const path = `scenes[${sceneIndex}]`
    validateScenePlacement(assertObject(scene, path), path).forEach((entity, entityIndex) => {
      const entityPath = `${path}.entities[${entityIndex}]`
      validateEntityPlacement(assertObject(entity, entityPath), entityPath)
    })
  })
  return arr
}

/** 角色定义形状校验。战斗资料可省略，提供时须满足战斗装配的字段约束。 */
export function validateActors(json: unknown): ActorDef[] {
  const arr = assertArray<ActorDef>(json, 'actors')
  const ids = new Set<string>()
  arr.forEach((a, i) => {
    const rec = assertObject(a, `actors[${i}]`)
    requireKeys(rec, ['id', 'name', 'spriteId'], `actors[${i}]`)
    for (const k of ['id', 'name', 'spriteId'] as const) {
      if (typeof rec[k] !== 'string') throw new Error(`actors[${i}]: ${k} 非string`)
    }
    registerUniqueId(ids, rec.id, `actors[${i}].id`)
    validateOptionalAssetId(rec, 'face', `actors[${i}]`)
    if (rec.portraits !== undefined) {
      const portraits = assertObject(rec.portraits, `actors[${i}].portraits`) as Record<
        string,
        unknown
      >
      requireKeys(portraits, ['default'], `actors[${i}].portraits`)
      validateOptionalAssetId(portraits, 'default', `actors[${i}].portraits`)
      if (portraits.expressions !== undefined) {
        const expressions = assertObject(
          portraits.expressions,
          `actors[${i}].portraits.expressions`,
        ) as Record<string, unknown>
        for (const [expression, asset] of Object.entries(expressions)) {
          if (expression.length === 0)
            throw new Error(`actors[${i}].portraits.expressions: 表情名不能为空`)
          if (typeof asset !== 'string' || asset.length === 0)
            throw new Error(
              `actors[${i}].portraits.expressions[${JSON.stringify(expression)}]: 期望非空 AssetId`,
            )
        }
      }
    }
    const battler = rec.battler
    if (battler !== undefined) {
      const bo = assertObject(battler, `actors[${i}].battler`) as Record<string, unknown>
      requireKeys(
        bo,
        ['baseStats', 'initialEquipment', 'initialMagic', 'battleSprite'],
        `actors[${i}].battler`,
      )
      if ('battleSpriteNum' in bo || 'battleSpritePath' in bo)
        throw new Error(`actors[${i}].battler: 旧 battleSpriteNum/battleSpritePath 已退役`)
      if (typeof bo.battleSprite !== 'string' || bo.battleSprite.length === 0)
        throw new Error(`actors[${i}].battler.battleSprite: 期望非空 BattleSpriteDef.id`)
      const statsPath = `actors[${i}].battler.baseStats`
      const baseStats = assertObject(bo.baseStats, statsPath)
      for (const stat of [
        'level',
        'hp',
        'maxHP',
        'mp',
        'maxMP',
        'attack',
        'defense',
        'magicAttack',
        'speed',
        'luck',
      ])
        requireFiniteNumber(baseStats[stat], `${statsPath}.${stat}`)
      const equipmentPath = `actors[${i}].battler.initialEquipment`
      const initialEquipment = assertObject(bo.initialEquipment, equipmentPath)
      for (const [slot, id] of Object.entries(initialEquipment)) {
        if (typeof id !== 'string') throw new Error(`${equipmentPath}.${slot}: 期望字符串物品 id`)
      }
      if (bo.leveling !== undefined) {
        const path = `actors[${i}].battler.leveling`
        const leveling = assertObject(bo.leveling, path)
        const thresholds = assertArray<unknown>(leveling.expTable, `${path}.expTable`)
        for (const [level, threshold] of thresholds.entries())
          requireFiniteNumber(threshold, `${path}.expTable[${level}]`)
      }
      const initialMagic = assertArray<unknown>(
        bo.initialMagic,
        `actors[${i}].battler.initialMagic`,
      )
      const initialMagicIds = new Set<string>()
      initialMagic.forEach((skillId, skillIndex) => {
        if (typeof skillId !== 'string' || skillId.trim().length === 0)
          throw new Error(`actors[${i}].battler.initialMagic[${skillIndex}]: 期望非空 skill id`)
        if (initialMagicIds.has(skillId))
          throw new Error(`actors[${i}].battler.initialMagic: 初始仙术 "${skillId}" 重复`)
        initialMagicIds.add(skillId)
      })
      if (bo.sounds !== undefined)
        validateSoundFields(
          bo.sounds,
          ['attack', 'critical', 'weapon', 'magic', 'cover', 'dying', 'death'],
          `actors[${i}].battler.sounds`,
        )
      if (bo.coveredBy !== undefined) {
        if (typeof bo.coveredBy !== 'string' || bo.coveredBy.length === 0)
          throw new Error(`actors[${i}].battler.coveredBy: 期望非空 actor id`)
      }
      if (bo.cooperativeMagicSkillId !== undefined) {
        if (
          typeof bo.cooperativeMagicSkillId !== 'string' ||
          bo.cooperativeMagicSkillId.length === 0
        )
          throw new Error(`actors[${i}].battler.cooperativeMagicSkillId: 期望非空 skill id`)
      }
      if (bo.casualty !== undefined)
        validateCasualtyShape(bo.casualty, `actors[${i}].battler.casualty`)
    }
  })
  return arr
}

/** E18-1(K2):casualty 结构校验(fail-closed)——gates 数组、chance∈[1,100] 整数、
 *  style 枚举、effect kind 判别、tempStatBuff.percent 整数 ≥1。 */
function validateCasualtyShape(json: unknown, path: string): void {
  const o = assertObject(json, path) as Record<string, unknown>
  for (const slot of ['friendDeath', 'dying'] as const) {
    if (o[slot] === undefined) continue
    const script = assertObject(o[slot], `${path}.${slot}`) as Record<string, unknown>
    const gates = assertArray(script.gates, `${path}.${slot}.gates`)
    gates.forEach((g, gi) => {
      const gate = assertObject(g, `${path}.${slot}.gates[${gi}]`) as Record<string, unknown>
      if (
        !Number.isInteger(gate.chance) ||
        (gate.chance as number) < 1 ||
        (gate.chance as number) > 100
      )
        throw new Error(
          `${path}.${slot}.gates[${gi}].chance: 期望整数 ∈[1,100]（原版 0x06 概率门 r∈[1,100] r≥chance）`,
        )
      validateCasualtyBranch(gate.branch, `${path}.${slot}.gates[${gi}].branch`)
    })
    validateCasualtyBranch(script.fallback, `${path}.${slot}.fallback`)
  }
}

function validateCasualtyBranch(json: unknown, path: string): void {
  const o = assertObject(json, path) as Record<string, unknown>
  const lines = assertArray(o.lines, `${path}.lines`)
  lines.forEach((line, li) => {
    const lo = assertObject(line, `${path}.lines[${li}]`) as Record<string, unknown>
    if (typeof lo.text !== 'string' || lo.text.length === 0)
      throw new Error(`${path}.lines[${li}].text: 期望非空 TextId`)
    const linePath = `${path}.lines[${li}]`
    if (lo.style !== 'bottom' && lo.style !== 'top' && lo.style !== 'narration')
      throw new Error(`${linePath}.style: 期望 bottom|top|narration`)
    if (lo.portrait !== undefined) {
      const portrait = assertObject(lo.portrait, `${linePath}.portrait`) as Record<string, unknown>
      if (
        typeof portrait.asset !== 'string' ||
        portrait.asset.length === 0 ||
        (portrait.side !== 'left' && portrait.side !== 'right') ||
        lo.style === 'narration'
      )
        throw new Error(`${linePath}.portrait: 期望上方或下方对白的头像资源和朝向`)
    }
    if (
      lo.autoAdvance !== undefined &&
      (typeof lo.autoAdvance !== 'number' || !Number.isFinite(lo.autoAdvance) || lo.autoAdvance < 0)
    )
      throw new Error(`${linePath}.autoAdvance: 期望非负有限数`)
    if (lo.clearBefore !== undefined && lo.clearBefore !== true)
      throw new Error(`${linePath}.clearBefore: 期望 true 或省略`)
    if (lo.sameCue !== undefined) {
      const previous = lines[li - 1] as Record<string, unknown> | undefined
      if (
        lo.sameCue !== true ||
        lo.clearBefore === true ||
        !previous ||
        previous.style !== lo.style ||
        previous.autoAdvance !== undefined ||
        lo.portrait !== undefined ||
        lo.style === 'narration'
      )
        throw new Error(`${linePath}.sameCue: 期望续接同一对白页`)
    }
  })
  const effects = assertArray(o.effects, `${path}.effects`)
  effects.forEach((eff, ei) => {
    const eo = assertObject(eff, `${path}.effects[${ei}]`) as Record<string, unknown>
    if (eo.kind === 'heal') {
      if (eo.resource !== 'hp' && eo.resource !== 'mp')
        throw new Error(`${path}.effects[${ei}].resource: 期望 hp|mp`)
    } else if (eo.kind === 'tempStatBuff') {
      if (eo.stat !== 'attack' && eo.stat !== 'magic' && eo.stat !== 'speed' && eo.stat !== 'luck')
        throw new Error(`${path}.effects[${ei}].stat: 期望 attack|magic|speed|luck`)
      if (!Number.isInteger(eo.percent) || (eo.percent as number) < 1)
        throw new Error(`${path}.effects[${ei}].percent: 期望整数 ≥1`)
    } else {
      throw new Error(`${path}.effects[${ei}].kind: 期望 heal|tempStatBuff`)
    }
  })
}

/** 毒定义的 current-only 形状与唯一 id 门禁；禁止 loader 用 Object.fromEntries 静默覆盖重复项。 */
export function validatePoisons(json: unknown): PoisonDef[] {
  const poisons = assertArray<unknown>(json, 'poisons')
  const seen = new Set<number>()
  return poisons.map((rawPoison, index) => {
    const ctx = `poisons[${index}]`
    const poison = assertObject(rawPoison, ctx) as Record<string, unknown>
    requireKeys(poison, ['id', 'name', 'curability', 'color'], ctx)
    requireOnlyKeys(
      poison,
      ['id', 'name', 'curability', 'color', 'playerTicks', 'enemyTicks', 'lethalWith', 'counters'],
      ctx,
    )
    if (typeof poison.id !== 'number' || !Number.isSafeInteger(poison.id) || poison.id <= 0)
      throw new Error(`${ctx}.id: 期望正安全整数 PoisonDef.id`)
    if (seen.has(poison.id)) throw new Error(`${ctx}.id: 毒 ${poison.id} 重复`)
    seen.add(poison.id)
    if (typeof poison.name !== 'string' || poison.name.trim().length === 0)
      throw new Error(`${ctx}.name: 期望非空名称`)
    if (!isAllowedString(poison.curability, ['common', 'severe', 'incurable']))
      throw new Error(`${ctx}.curability: 期望 common|severe|incurable`)
    if (!Number.isSafeInteger(poison.color) || Number(poison.color) < 0)
      throw new Error(`${ctx}.color: 期望非负安全整数`)
    for (const relation of ['lethalWith', 'counters'] as const) {
      const value = poison[relation]
      if (value !== undefined && (!Number.isSafeInteger(value) || Number(value) <= 0))
        throw new Error(`${ctx}.${relation}: 期望正安全整数 PoisonDef.id`)
    }
    for (const side of ['playerTicks', 'enemyTicks'] as const) {
      if (poison[side] === undefined) continue
      const ticks = assertArray<unknown>(poison[side], `${ctx}.${side}`)
      if (ticks.length === 0) throw new Error(`${ctx}.${side}: 不得为空`)
      ticks.forEach((rawTick, tickIndex) => {
        const tickPath = `${ctx}.${side}[${tickIndex}]`
        const tick = assertObject(rawTick, tickPath) as Record<string, unknown>
        requireOnlyKeys(
          tick,
          ['hpDelta', 'mpDelta', 'halveHp', 'grantItem', 'grantNarration', 'selfCure'],
          tickPath,
        )
        for (const field of ['hpDelta', 'mpDelta'] as const) {
          const value = tick[field]
          if (value !== undefined && !Number.isSafeInteger(value))
            throw new Error(`${tickPath}.${field}: 期望安全整数`)
        }
        if (
          tick.halveHp !== undefined &&
          (!Number.isSafeInteger(tick.halveHp) || Number(tick.halveHp) <= 0)
        )
          throw new Error(`${tickPath}.halveHp: 期望正安全整数`)
        if (
          tick.grantItem !== undefined &&
          (typeof tick.grantItem !== 'string' || tick.grantItem.length === 0)
        )
          throw new Error(`${tickPath}.grantItem: 期望非空物品 id`)
        if (
          tick.grantNarration !== undefined &&
          (typeof tick.grantNarration !== 'string' ||
            tick.grantNarration.trim().length === 0 ||
            tick.grantItem === undefined)
        )
          throw new Error(`${tickPath}.grantNarration: 期望非空文本 id，并同时提供 grantItem`)
        if (tick.selfCure !== undefined && typeof tick.selfCure !== 'boolean')
          throw new Error(`${tickPath}.selfCure: 期望 boolean`)
      })
    }
    return poison as unknown as PoisonDef
  })
}

/** 精灵注册表形状校验:id/asset/label + layout，并可与 catalog 的 sprite kind 交叉校验。 */
export function validateSprites(json: unknown, catalog?: AssetCatalogV1): SpriteDef[] {
  const arr = assertArray<SpriteDef>(json, 'sprites')
  const ids = new Set<string>()
  arr.forEach((sp, i) => {
    const o = assertObject(sp, `sprites[${i}]`) as Record<string, unknown>
    requireKeys(o, ['id', 'asset', 'label', 'layout'], `sprites[${i}]`)
    const id = o.id
    if (typeof id !== 'string' || id.length === 0)
      throw new Error(`sprites[${i}]: id 期望非空string`)
    if (ids.has(id)) throw new Error(`sprites[${i}]: 重复 id "${id}"`)
    ids.add(id)
    if ('spriteNum' in o) throw new Error(`sprites[${i}].spriteNum: 已退役；请升级为 asset AssetId`)
    if ('path' in o)
      throw new Error(`sprites[${i}].path: 已退役；物理路径只能来自 assets/index.json`)
    const asset = o.asset
    if (typeof asset !== 'string' || asset.trim().length === 0)
      throw new Error(`sprites[${i}].asset: 期望非空 AssetId`)
    if (catalog) {
      const record = findAssetRecord(catalog, asset)
      if (!record) throw new Error(`sprites[${i}].asset: AssetId "${asset}" 不在 catalog`)
      if (record.kind !== 'sprite')
        throw new Error(`sprites[${i}].asset: AssetId "${asset}" 期望 sprite，实际 ${record.kind}`)
    }
    if (typeof o.label !== 'string') throw new Error(`sprites[${i}]: label 非string`)
    const layout = assertObject(o.layout, `sprites[${i}].layout`)
    const kind = layout.kind
    if (kind === 'directional') {
      requireOnlyKeys(layout, ['kind', 'framesPerDir'], `sprites[${i}].layout`)
      const framesPerDir = layout.framesPerDir
      if (framesPerDir === undefined)
        throw new Error(`sprites[${i}].layout: directional 缺 framesPerDir(number)`)
      if (!Number.isInteger(framesPerDir) || (framesPerDir as number) <= 0)
        throw new Error(`sprites[${i}].layout: directional framesPerDir 期望正整数`)
    } else if (kind === 'static') {
      requireOnlyKeys(layout, ['kind'], `sprites[${i}].layout`)
    } else {
      throw new Error(`sprites[${i}].layout: kind 非法("${String(kind)}")`)
    }
    if (o.poses !== undefined) {
      const poses = assertObject(o.poses, `sprites[${i}].poses`)
      for (const [actionId, rawAction] of Object.entries(poses)) {
        const actionPath = `sprites[${i}].poses[${JSON.stringify(actionId)}]`
        if (actionId.trim().length === 0) throw new Error(`${actionPath}: ActionId 不能为空`)
        const action = assertObject(rawAction, actionPath) as Record<string, unknown>
        requireOnlyKeys(action, ['label', 'order', 'steps', 'loopFrom'], actionPath)
        if (typeof action.label !== 'string' || action.label.trim().length === 0)
          throw new Error(`${actionPath}.label: 期望非空 string`)
        if (
          action.order !== undefined &&
          (!Number.isInteger(action.order) || (action.order as number) < 0)
        )
          throw new Error(`${actionPath}.order: 期望非负整数`)
        const steps = assertArray<unknown>(action.steps, `${actionPath}.steps`)
        if (steps.length === 0) throw new Error(`${actionPath}.steps: 期望非空数组`)
        steps.forEach((rawStep, stepIndex) => {
          const stepPath = `${actionPath}.steps[${stepIndex}]`
          const step = assertObject(rawStep, stepPath) as Record<string, unknown>
          requireOnlyKeys(step, ['frame', 'durationMs', 'cues'], stepPath)
          requireKeys(step, ['frame', 'durationMs'], stepPath)
          if (!Number.isInteger(step.frame) || (step.frame as number) < 0)
            throw new Error(`${stepPath}.frame: 期望非负整数`)
          if (!Number.isInteger(step.durationMs) || (step.durationMs as number) <= 0)
            throw new Error(`${stepPath}.durationMs: 期望正整数`)
          if (step.cues !== undefined) {
            const cues = assertArray<unknown>(step.cues, `${stepPath}.cues`)
            cues.forEach((rawCue, cueIndex) => {
              const cuePath = `${stepPath}.cues[${cueIndex}]`
              const cue = assertObject(rawCue, cuePath) as Record<string, unknown>
              requireOnlyKeys(cue, ['kind', 'asset'], cuePath)
              requireKeys(cue, ['kind', 'asset'], cuePath)
              if (cue.kind !== 'sound') throw new Error(`${cuePath}.kind: 首期只允许 sound`)
              if (typeof cue.asset !== 'string' || cue.asset.trim().length === 0)
                throw new Error(`${cuePath}.asset: 期望非空 AssetId`)
              if (catalog) {
                const record = findAssetRecord(catalog, cue.asset)
                if (!record)
                  throw new Error(`${cuePath}.asset: AssetId "${cue.asset}" 不在 catalog`)
                if (record.kind !== 'sound')
                  throw new Error(
                    `${cuePath}.asset: AssetId "${cue.asset}" 期望 sound，实际 ${record.kind}`,
                  )
              }
            })
          }
        })
        if (
          action.loopFrom !== undefined &&
          (!Number.isInteger(action.loopFrom) ||
            (action.loopFrom as number) < 0 ||
            (action.loopFrom as number) >= steps.length)
        )
          throw new Error(`${actionPath}.loopFrom: 期望小于 steps.length 的非负整数`)
      }
    }
  })
  return arr
}

export function validateLocale(
  json: unknown,
  opts: { allowSoftWrap?: boolean } = {},
): Record<string, string> {
  const o = assertObject(json, 'locale')
  for (const [k, v] of Object.entries(o)) {
    if (typeof v !== 'string') throw new Error(`locale: 键 "${k}" 的值非string`)
    if (!opts.allowSoftWrap && /[\r\n]/.test(v))
      throw new Error(`locale: 键 "${k}" 含换行；请拆成 DialogueCue.rows`)
  }
  return o as Record<string, string>
}
