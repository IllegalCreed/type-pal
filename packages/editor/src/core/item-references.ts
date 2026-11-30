import type {
  AuthorCommand,
  AuthorCondition,
  Command,
  EnemyOnDefeatedCommand,
  ScriptCondition,
} from '@type-pal/content'
import type { EditorState } from './edit-session.js'
import type { ProjectReferenceItemAccess } from './project-reference.js'
import {
  collectCanonicalAcquisitionVisits,
  type ScriptCommandOwner,
  type ScriptEditorState,
} from './script-editor.js'

type ItemReferenceLocator =
  | { kind: 'script-owner'; owner: ScriptCommandOwner }
  | { kind: 'shop'; shopId: number }
  | { kind: 'actor'; actorId: string }
  | { kind: 'skill'; skillId: string }
  | { kind: 'enemy'; enemyId: string }
  | { kind: 'poison'; poisonId: number }
  | { kind: 'entry-point'; entryPointId?: string }
  | { kind: 'item-crafting'; itemId: string }
  | { kind: 'item-spirit-gourd'; itemId: string }
  | { kind: 'script-chunk'; chunkId: string; scriptId: string; commandPath?: string }

export interface ItemReference {
  itemId: string
  access: ProjectReferenceItemAccess
  source:
    | 'scene'
    | 'script'
    | 'shop'
    | 'entry'
    | 'actor'
    | 'skill'
    | 'enemy'
    | 'poison'
    | 'item'
    | 'save'
  label: string
  where: string
  detail: string
  locator?: ItemReferenceLocator
  /** 当前编辑器尚无可解析的精确落点时明确说明，UI 不得伪装成可跳转。 */
  unavailableReason?: string
}

interface ScriptScanContext {
  source: ItemReference['source']
  label: string
  where: string
  locator: Extract<ItemReferenceLocator, { kind: 'script-chunk' }> | undefined
  unavailableReason?: string
}

function add(
  out: ItemReference[],
  itemId: unknown,
  reference: Omit<ItemReference, 'itemId'>,
): void {
  if (typeof itemId !== 'string' || itemId.length === 0) return
  out.push({ itemId, ...reference })
}

function commandArms(command: Command): Array<[string, readonly Command[] | undefined]> {
  switch (command.kind) {
    case 'branch':
      return [
        ['then', command.then],
        ['else', command.else],
      ]
    case 'confirm':
      return [
        ['onYes', command.onYes],
        ['onNo', command.onNo],
      ]
    case 'startBattle':
      return [
        ['onLose', command.onLose],
        ['onFlee', command.onFlee],
      ]
    case 'teleportOut':
      return [['onFail', command.onFail]]
    default:
      return []
  }
}

function scanCommands(
  commands: readonly Command[],
  context: ScriptScanContext,
  prefix: string,
  out: ItemReference[],
): void {
  commands.forEach((command, index) => {
    const path = `${prefix}/${index}`
    const locator = context.locator
      ? { ...context.locator, commandPath: path.replace(/^\//, '') }
      : undefined
    if (command.kind === 'giveItem')
      add(out, command.itemId, {
        access: 'reward',
        source: context.source,
        label: context.label,
        where: `${context.where}${path}.itemId`,
        detail: `给出 ×${command.count ?? 1}`,
        locator,
        unavailableReason: context.unavailableReason,
      })
    else if (command.kind === 'loseItem')
      add(out, command.itemId, {
        access: 'lose',
        source: context.source,
        label: context.label,
        where: `${context.where}${path}.itemId`,
        detail: `失去 ×${command.count ?? 1}`,
        locator,
        unavailableReason: context.unavailableReason,
      })
    else if (command.kind === 'branch')
      visitItemConditionReferences(command.cond, (itemId, detail, suffix) => {
        add(out, itemId, {
          access: 'read',
          source: context.source,
          label: context.label,
          where: `${context.where}${path}${suffix}`,
          detail,
          locator,
          unavailableReason: context.unavailableReason,
        })
      })

    for (const [segment, body] of commandArms(command))
      if (body?.length) scanCommands(body, context, `${path}/${segment}`, out)

    if (
      command.kind === 'setEntityAuto' ||
      command.kind === 'setEntityTrigger' ||
      command.kind === 'setSceneOnEnter' ||
      command.kind === 'setSceneOnTeleport'
    ) {
      const nestedContext: ScriptScanContext = {
        ...context,
        locator: undefined,
        unavailableReason: '该引用位于页切换指令的嵌套脚本中，当前只能显示来源，尚不能精确聚焦。',
      }
      command.stages?.forEach((stage, stageIndex) => {
        scanCommands(
          stage.entry?.prepare ?? [],
          nestedContext,
          `${path}/stages/${stageIndex}/entry/prepare`,
          out,
        )
        scanCommands(stage.body, nestedContext, `${path}/stages/${stageIndex}/body`, out)
      })
    }
  })
}

function scanInventory(
  inventory: readonly { itemId: string; count: number }[],
  label: string,
  where: string,
  locator: ItemReferenceLocator | undefined,
  source: 'entry' | 'save',
  out: ItemReference[],
  unavailableReason?: string,
): void {
  inventory.forEach((entry, index) => {
    add(out, entry.itemId, {
      access: 'hold',
      source,
      label,
      where: `${where}.inventory[${index}].itemId`,
      detail: `初始/存档持有 ×${entry.count}`,
      locator,
      unavailableReason,
    })
  })
}

function visitItemConditionReferences(
  condition: AuthorCondition | ScriptCondition,
  addReference: (itemId: string, detail: string, suffix: string) => void,
  suffix = '.cond',
): void {
  switch (condition.kind) {
    case 'hasItem':
    case 'ownsItem':
    case 'itemEquipped':
      addReference(
        condition.itemId,
        condition.kind === 'itemEquipped'
          ? `检查装备数量 ≥ ${condition.atLeast ?? 1}`
          : condition.kind === 'ownsItem'
            ? `检查背包与装备总数 ≥ ${condition.atLeast ?? 1}`
            : `检查背包数量 ≥ ${condition.atLeast ?? 1}`,
        suffix,
      )
      return
    case 'all':
    case 'any':
      condition.of.forEach((entry, index) => {
        visitItemConditionReferences(entry, addReference, `${suffix}.of[${index}]`)
      })
      return
    case 'not':
      visitItemConditionReferences(condition.cond, addReference, `${suffix}.cond`)
      return
    default:
      return
  }
}

interface CanonicalItemTaggedReference {
  itemId: string
  access: ProjectReferenceItemAccess
  detail: string
  where: string
}

/** One canonical command visit: direct item leaves plus its condition tree, never nested arms. */
export function collectCanonicalItemTaggedReferences(
  command: AuthorCommand,
  where: string,
): CanonicalItemTaggedReference[] {
  const references: CanonicalItemTaggedReference[] = []
  const push = (
    itemId: string,
    access: ProjectReferenceItemAccess,
    detail: string,
    suffix: string,
  ): void => {
    references.push({ itemId, access, detail, where: `${where}${suffix}` })
  }
  if (command.kind === 'grantReward')
    command.rewards.forEach((reward, index) => {
      if (reward.kind === 'item')
        push(reward.itemId, 'reward', `获得 ×${reward.count}`, `.rewards[${index}].itemId`)
    })
  else if (command.kind === 'giveItem')
    push(command.itemId, 'reward', `获得 ×${command.count ?? 1}`, '.itemId')
  else if (command.kind === 'loseItem')
    push(command.itemId, 'lose', `失去 ×${command.count ?? 1}`, '.itemId')
  else if (command.kind === 'branch' || (command.kind === 'loop' && command.mode !== 'forever'))
    visitItemConditionReferences(command.cond, (itemId, detail, suffix) => {
      push(itemId, 'read', detail, suffix)
    })
  return references
}

function scanEnemyOnDefeatedCommands(
  commands: readonly EnemyOnDefeatedCommand[],
  context: Omit<ScriptScanContext, 'locator'> & { locator?: ItemReferenceLocator },
  prefix: string,
  out: ItemReference[],
): void {
  commands.forEach((command, index) => {
    const path = `${prefix}/${index}`
    switch (command.kind) {
      case 'giveItem':
      case 'loseItem':
        add(out, command.itemId, {
          access: command.kind === 'giveItem' ? 'reward' : 'lose',
          source: context.source,
          label: context.label,
          where: `${context.where}${path}.itemId`,
          detail: `${command.kind === 'giveItem' ? '给出' : '失去'} ×${command.count ?? 1}`,
          locator: context.locator,
          unavailableReason: context.unavailableReason,
        })
        return
      case 'branch':
        visitItemConditionReferences(
          command.cond,
          (itemId, detail, suffix) =>
            add(out, itemId, {
              access: 'read',
              source: context.source,
              label: context.label,
              where: `${context.where}${path}${suffix}`,
              detail,
              locator: context.locator,
              unavailableReason: context.unavailableReason,
            }),
          '.cond',
        )
        scanEnemyOnDefeatedCommands(command.then, context, `${path}/then`, out)
        if (command.else) scanEnemyOnDefeatedCommands(command.else, context, `${path}/else`, out)
        return
      case 'dialog':
      case 'clearDialog':
      case 'wait':
      case 'playSound':
      case 'playMusic':
      case 'stopMusic':
      case 'giveMoney':
      case 'setFlag':
      case 'setVar':
      case 'addVar':
      case 'returnScript':
        return
      default: {
        const unreachable: never = command
        throw new Error(`未知敌人战后命令 ${(unreachable as { kind?: unknown }).kind}`)
      }
    }
  })
}

/** Raw recipe parameters remain attributed to the editable scheme. */
export function collectAcquisitionItemReferences(state: ScriptEditorState): ItemReference[] {
  return collectCanonicalAcquisitionVisits(state).flatMap(({ flow, path, owner }) =>
    flow.rewards.flatMap((reward, index): ItemReference[] =>
      reward.kind === 'item'
        ? [
            {
              itemId: reward.itemId,
              access: 'reward',
              source: 'scene',
              label: `场景 ${owner.sceneId} / 实体 ${owner.entityId} / 取物流程`,
              where: `${path}.rewards[${index}].itemId`,
              detail: `获得 ×${reward.count}`,
              locator: { kind: 'script-owner', owner },
            },
          ]
        : [],
    ),
  )
}

/** Generated/runtime chunks are readonly; keep their stable chunk/script owner for adapters. */
export function collectLegacyItemReferences(
  state: Pick<EditorState, 'scriptChunks' | 'scriptIndex'>,
): ItemReference[] {
  const out: ItemReference[] = []
  for (const [chunkId, chunk] of Object.entries(state.scriptChunks ?? {}))
    for (const [scriptId, body] of Object.entries(chunk.scripts))
      scanCommands(
        body,
        {
          source: 'script',
          label: state.scriptIndex?.library?.[scriptId]?.name
            ? `${state.scriptIndex.library[scriptId]!.name} · ${scriptId}`
            : scriptId,
          where: `scriptChunks[${JSON.stringify(chunkId)}].scripts[${JSON.stringify(scriptId)}]`,
          locator: { kind: 'script-chunk', chunkId, scriptId },
          unavailableReason: '运行时脚本分片只读，没有作者对象可供精确编辑。',
        },
        '0',
        out,
      )
  return out
}

/** Data tables and readonly save entries are indexed alongside the author command visits. */
export function collectItemDataReferences(state: EditorState): ItemReference[] {
  const out: ItemReference[] = []

  ;(state.shops ?? []).forEach((shop, shopIndex) => {
    shop.items.forEach((itemId, itemIndex) => {
      add(out, itemId, {
        access: 'configure',
        source: 'shop',
        label: `商店 ${shop.id}`,
        where: `shops[${shopIndex}](${shop.id}).items[${itemIndex}]`,
        detail: '上架货单',
        locator: { kind: 'shop', shopId: shop.id },
      })
    })
  })

  ;(state.manifest.entryPoints ?? []).forEach((entry, entryIndex) => {
    scanInventory(
      entry.startWorld.inventory,
      `入口 ${entry.label}`,
      `manifest.entryPoints[${entryIndex}](${entry.id}).startWorld`,
      { kind: 'entry-point', entryPointId: entry.id },
      'entry',
      out,
    )
  })

  ;(state.actors ?? []).forEach((actor, actorIndex) => {
    for (const [slot, itemId] of Object.entries(actor.battler?.initialEquipment ?? {}))
      add(out, itemId, {
        access: 'hold',
        source: 'actor',
        label: `角色 ${actor.id}`,
        where: `actors[${actorIndex}](${actor.id}).battler.initialEquipment.${slot}`,
        detail: `初始装备 · ${slot}`,
        locator: { kind: 'actor', actorId: actor.id },
      })
  })

  ;(state.skills ?? []).forEach((skill, skillIndex) => {
    skill.cost?.items?.forEach((entry, entryIndex) => {
      add(out, entry.itemId, {
        access: 'consume',
        source: 'skill',
        label: `技能 ${skill.name || skill.id}`,
        where: `skills[${skillIndex}](${skill.id}).cost.items[${entryIndex}].itemId`,
        detail: `施放消耗 ×${entry.amount}`,
        locator: { kind: 'skill', skillId: skill.id },
      })
    })
  })

  ;(state.enemies ?? []).forEach((enemy, enemyIndex) => {
    if (enemy.steal)
      add(out, enemy.steal.itemId, {
        access: 'reward',
        source: 'enemy',
        label: `敌人 ${enemy.id}`,
        where: `enemies[${enemyIndex}](${enemy.id}).steal.itemId`,
        detail: `可偷取 ×${enemy.steal.count}`,
        locator: { kind: 'enemy', enemyId: enemy.id },
      })
    if (enemy.attackEquivItem)
      add(out, enemy.attackEquivItem.itemId, {
        access: 'read',
        source: 'enemy',
        label: `敌人 ${enemy.id}`,
        where: `enemies[${enemyIndex}](${enemy.id}).attackEquivItem.itemId`,
        detail: `普攻附带 · ${enemy.attackEquivItem.rate}%`,
        locator: { kind: 'enemy', enemyId: enemy.id },
      })
    if (enemy.onDefeated)
      scanEnemyOnDefeatedCommands(
        enemy.onDefeated,
        {
          source: 'enemy',
          label: `敌人 ${enemy.id} 战后剧情`,
          where: `enemies[${enemyIndex}](${enemy.id}).onDefeated`,
          locator: { kind: 'enemy', enemyId: enemy.id },
        },
        '',
        out,
      )
  })

  ;(state.poisons ?? []).forEach((poison, poisonIndex) => {
    for (const [side, ticks] of [
      ['playerTicks', poison.playerTicks],
      ['enemyTicks', poison.enemyTicks],
    ] as const)
      ticks?.forEach((tick, tickIndex) => {
        if (!tick.grantItem) return
        add(out, tick.grantItem, {
          access: 'reward',
          source: 'poison',
          label: `毒 ${poison.name}`,
          where: `poisons[${poisonIndex}](${poison.id}).${side}[${tickIndex}].grantItem`,
          detail: '毒发到期产出',
          locator: { kind: 'poison', poisonId: poison.id },
        })
      })
  })

  ;(state.items ?? []).forEach((item, itemIndex) => {
    item.use?.effects.forEach((effect, effectIndex) => {
      if (effect.kind === 'craftRecipe')
        effect.recipes.forEach((recipe, recipeIndex) => {
          for (const [field, entries, access] of [
            ['ingredients', recipe.ingredients, 'consume'],
            ['products', recipe.products, 'reward'],
          ] as const)
            entries.forEach((entry, entryIndex) => {
              add(out, entry.itemId, {
                access,
                source: 'item',
                label: `物品 ${item.name}`,
                where: `items[${itemIndex}](${item.id}).use.effects[${effectIndex}].recipes[${recipeIndex}].${field}[${entryIndex}].itemId`,
                detail:
                  field === 'ingredients' ? `配方材料 ×${entry.count}` : `配方产物 ×${entry.count}`,
                locator: { kind: 'item-crafting', itemId: item.id },
              })
            })
        })
      if (effect.kind === 'drawFromResourcePool')
        effect.rewards.forEach((entry, rewardIndex) => {
          add(out, entry.itemId, {
            access: 'reward',
            source: 'item',
            label: `物品 ${item.name}`,
            where: `items[${itemIndex}](${item.id}).use.effects[${effectIndex}].rewards[${rewardIndex}].itemId`,
            detail: `实际扣除 ${rewardIndex + 1} 灵葫值的奖励 ×${entry.count}`,
            locator: { kind: 'item-spirit-gourd', itemId: item.id },
          })
        })
    })
  })

  state.worlds?.forEach((world, worldIndex) => {
    scanInventory(
      world.inventory,
      `存档 ${worldIndex + 1}`,
      `worlds[${worldIndex}]`,
      undefined,
      'save',
      out,
      '运行态存档只读，没有作者对象可供精确跳转。',
    )
    for (const [collection, characters] of [
      ['party', world.party],
      ['reserve', world.reserve ?? []],
    ] as const)
      characters.forEach((character, characterIndex) => {
        for (const [slot, itemId] of Object.entries(character.equipment ?? {}))
          if (itemId)
            add(out, itemId, {
              access: 'hold',
              source: 'save',
              label: `存档 ${worldIndex + 1}`,
              where: `worlds[${worldIndex}].${collection}[${characterIndex}].equipment.${slot}`,
              detail: '运行态装备',
              unavailableReason: '运行态存档只读，没有作者对象可供精确跳转。',
            })
      })
  })

  return out
}
