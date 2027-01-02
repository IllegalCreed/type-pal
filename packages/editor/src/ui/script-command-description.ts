import {
  ACTOR_STATUS_DEFINITIONS,
  type ActorDef,
  type AuthorCommand,
  type AuthorCondition,
  type EntityAddress,
  type Locale,
  lookupText,
  parseRichText,
  resolveDialogueIdentity,
  resolveDialogueRowText,
  type SceneDef,
} from '@type-pal/content'
import type { AuthorCommandChildKey } from '../core/author-command-edit.js'
import { entityDisplayLabel } from '../core/entity-display.js'
import { effectiveTriggerRange } from '../core/entity-placement.js'
import type { ScriptEditorState } from '../core/script-editor.js'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { ENTITY_FACING_OPTIONS } from './EntityFacingHelp.js'
import { entityStateDisplayLabel } from './EntityStateSelect.js'
import { rewardSummary } from './ItemAcquisitionEditor.js'

export type EditorCommandScope =
  | {
      kind: 'flow'
      automatic?: boolean
      currentStep: string
      steps: readonly { id: string; label?: string }[]
    }
  | { kind: 'script' | 'prepare' }

/** Rendering a row never needs editor navigation, media readers or write access. */
export interface CommandDescriptionContext {
  commandScope?: EditorCommandScope
  enclosingLoops?: readonly { id?: string; label?: string }[]
  state: ScriptEditorState
  currentSceneId?: string
  shellScenes: SceneDef[]
  locale: Locale
  references: ScriptReferenceCatalog
  actors?: Record<string, ActorDef>
}

interface CommandHeading {
  icon: string
  label: string
  detail?: string
}

interface DescribedCommand extends CommandHeading {
  children: Array<{
    key: AuthorCommandChildKey
    label: string
    body: readonly AuthorCommand[]
  }>
}

function referenceLabel(context?: CommandDescriptionContext): ScriptReferenceCatalog['label'] {
  return context ? (kind, id) => context.references.label(kind, id) : (_kind, id) => id
}

export function addressLabel(address: EntityAddress, context?: CommandDescriptionContext): string {
  if (!context) return `${address.scene}/${address.entity}`
  // 先取主会话中的未保存名称，脚本会话只提供缺失场景的后备数据。
  const scene =
    context.shellScenes.find((candidate) => candidate.id === address.scene) ??
    context.state.scenes.find((candidate) => candidate.id === address.scene)
  const entity = scene?.entities.find((candidate) => candidate.id === address.entity)
  const name = entity
    ? entityDisplayLabel(entity, context.actors, context.locale)
    : `实体 ${address.entity}`
  return address.scene === context.currentSceneId ? name : `${address.scene} / ${name}`
}

function visibleScriptText(id: string | undefined, locale: Locale): string {
  if (!id) return ''
  const s = lookupText(id, locale)
  if (s === id) return `⟨${id}⟩`
  return parseRichText(s)
    .map((span) => span.text)
    .join('')
}

function dialogueHeading(
  cue: Extract<AuthorCommand, { kind: 'dialog' }>['cue'],
  context?: CommandDescriptionContext,
): CommandHeading {
  if (!context) {
    return {
      icon: '💬',
      label: cue.rows.map((row) => resolveDialogueRowText(row, {})).join(' / ') || '空对话',
      detail:
        cue.identity.kind === 'actor'
          ? (cue.identity.speakerOverride ?? cue.identity.actor)
          : cue.identity.kind === 'unbound'
            ? cue.identity.speaker
            : undefined,
    }
  }
  const { locale } = context
  const resolved = resolveDialogueIdentity(
    cue.identity,
    context.actors ?? {},
    'editor.scriptTree.dialogue.identity',
  )
  const who = resolved.speaker ? `${visibleScriptText(resolved.speaker, locale)}: ` : ''
  const lines = cue.rows.map((row) =>
    'text' in row ? visibleScriptText(row.text, locale) : resolveDialogueRowText(row, locale),
  )
  const slot = { top: '顶部', bottom: '底部', narration: '旁白', center: '居中' }[
    cue.slot ?? 'bottom'
  ]
  const portrait = cue.identity.kind !== 'narration' && cue.identity.portrait
  return {
    icon: '💬',
    label: who + lines.join(' / '),
    detail: `${slot}${portrait ? ' · 显示立绘' : ''}${cue.autoAdvance ? ' · 自动继续' : ''}`,
  }
}
function conditionLabel(condition: AuthorCondition, context?: CommandDescriptionContext): string {
  const label = referenceLabel(context)
  switch (condition.kind) {
    case 'entityState':
      return `${addressLabel(condition.target, context)} 状态 = ${condition.is}`
    case 'entityInScene':
      return `${addressLabel(condition.target, context)} 在场`
    case 'entitiesNear':
      return `${addressLabel(condition.from, context)} 与 ${addressLabel(condition.to, context)} 距离小于 ${condition.range} 格`
    case 'facingEntity':
      return `面向实体 ${addressLabel(condition.target, context)}${condition.range !== undefined ? `（${condition.range} 格内）` : ''}`
    case 'all':
      return condition.of.map((child) => conditionLabel(child, context)).join(' 且 ')
    case 'any':
      return condition.of.map((child) => conditionLabel(child, context)).join(' 或 ')
    case 'not':
      return `非（${conditionLabel(condition.cond, context)}）`
    case 'flag':
      return `旗标 ${condition.flag} ${condition.is ? '为真' : '为假'}`
    case 'var':
      return `变量 ${condition.var} ${condition.op} ${condition.value}`
    case 'currentScene':
      return `当前场景是 ${condition.scene}`
    case 'chance':
      return `${condition.percent}% 概率`
    case 'hasItem':
      return `持有物品 ${label('item', condition.itemId)}${condition.atLeast ? `≥${condition.atLeast}` : ''}`
    case 'ownsItem':
      return `拥有物品 ${label('item', condition.itemId)}${condition.atLeast ? `≥${condition.atLeast}` : ''}（背包与装备合计）`
    case 'itemEquipped':
      return `装备物品 ${label('item', condition.itemId)}${condition.atLeast && condition.atLeast > 1 ? `≥${condition.atLeast}` : ''}`
    case 'allFullHp':
      return '全队满血'
    case 'hasMoney':
      return `钱 ≥ ${condition.atLeast}`
    case 'inParty':
      return `队伍含 ${label('actor', condition.actorId)}`
  }
}

export function commandChildren(command: AuthorCommand): DescribedCommand['children'] {
  switch (command.kind) {
    case 'branch':
      return [
        { key: 'then', label: '满足条件', body: command.then },
        { key: 'else', label: '不满足条件', body: command.else ?? [] },
      ]
    case 'loop':
    case 'repeat':
      return [{ key: 'body', label: '循环正文', body: command.body }]
    case 'confirm':
      return [
        { key: 'onYes', label: '选择“是”', body: command.onYes },
        { key: 'onNo', label: '选择“否”', body: command.onNo },
      ]
    case 'startBattle':
      return [
        { key: 'onLose', label: '战败', body: command.onLose ?? [] },
        { key: 'onFlee', label: '逃跑', body: command.onFlee ?? [] },
      ]
    case 'teleportOut':
      return [{ key: 'onFail', label: '无法传送', body: command.onFail ?? [] }]
    default:
      return []
  }
}

function partyHeading(
  command: Extract<
    AuthorCommand,
    {
      kind:
        | 'setActorSprite'
        | 'increaseHpMp'
        | 'revivePartyAll'
        | 'learnSkill'
        | 'unequip'
        | 'setFollowers'
        | 'halveMoney'
        | 'setActorAppearance'
        | 'giveItem'
        | 'loseItem'
        | 'giveMoney'
        | 'applyActorCondition'
        | 'clearActorCondition'
        | 'setParty'
    }
  >,
  context?: CommandDescriptionContext,
): CommandHeading {
  const label = referenceLabel(context)
  switch (command.kind) {
    case 'setActorSprite':
      return {
        icon: '🎭',
        label: `${label('actor', command.actor)} 换精灵`,
        detail: label('sprite', command.sprite),
      }
    case 'increaseHpMp':
      return {
        icon: '❤',
        label: `全队 ${command.pools === 'hp' ? 'HP' : command.pools === 'mp' ? 'MP' : 'HP/MP'} ${command.delta >= 0 ? '+' : ''}${command.delta}`,
      }
    case 'revivePartyAll':
      return { icon: '✨', label: `全队复活(HP=max×${command.tenths}/10)` }
    case 'learnSkill':
      return {
        icon: '📖',
        label: `原版角色槽位 ${command.role} 习得 ${label('skill', command.skill)}`,
      }
    case 'unequip':
      return {
        icon: '🔓',
        label: `角色 ${command.role} 卸装 ${command.slot === 'all' ? '全部' : `槽${command.slot}`}`,
      }
    case 'setFollowers':
      return {
        icon: '👥',
        label: command.sprites.length
          ? `编外跟随者 ${command.sprites.map((id) => label('sprite', id)).join(' / ')}`
          : '清跟随者',
      }
    case 'halveMoney':
      return { icon: '💸', label: '金钱减半' }
    case 'setActorAppearance': {
      const parts = [
        command.spriteId ? label('sprite', command.spriteId) : '',
        command.portrait !== undefined ? `立绘 ${label('asset', command.portrait)}` : '',
        command.battleSprite !== undefined ? label('battleSprite', command.battleSprite) : '',
      ].filter(Boolean)
      return {
        icon: '🎭',
        label: `${label('actor', command.actor)} 换形象`,
        detail: parts.join(' · '),
      }
    }
    case 'giveItem':
      return {
        icon: '🎁',
        label: `获得物品 ${label('item', command.itemId)}${command.count && command.count > 1 ? ` ×${command.count}` : ''}`,
      }
    case 'loseItem':
      return {
        icon: '📤',
        label: `失去物品 ${label('item', command.itemId)}${command.count && command.count > 1 ? ` ×${command.count}` : ''}`,
      }
    case 'giveMoney':
      return {
        icon: '💰',
        label: `${command.delta >= 0 ? '获得' : '扣除'} ${Math.abs(command.delta)} 钱`,
      }
    case 'applyActorCondition': {
      const actor = label('actor', command.actor)
      if (command.condition.kind === 'poison')
        return {
          icon: '🩺',
          label: `令 ${actor} 中毒：${label('poison', String(command.condition.poisonId))}`,
          detail: '剧情施毒保证命中；从首次发作开始',
        }
      if (command.condition.kind === 'status') {
        const definition = ACTOR_STATUS_DEFINITIONS[command.condition.status]
        return {
          icon: '🩺',
          label: `令 ${actor} 获得${definition.label} ${command.condition.turns} 回合`,
          detail: definition.description,
        }
      }
      return {
        icon: '🩺',
        label: `令 ${actor} 获得临时毒抗 +${command.condition.amount}`,
        detail: '带入下一场战斗',
      }
    }
    case 'clearActorCondition': {
      const actor = label('actor', command.actor)
      if (command.condition.kind === 'poison')
        return {
          icon: '🩹',
          label: `清除 ${actor} 的${label('poison', String(command.condition.poisonId))}`,
        }
      if (command.condition.kind === 'status')
        return {
          icon: '🩹',
          label: `清除 ${actor} 的${ACTOR_STATUS_DEFINITIONS[command.condition.status].label}`,
        }
      return { icon: '🩹', label: `清除 ${actor} 的全部临时毒抗` }
    }
    case 'setParty':
      return {
        icon: '👥',
        label: `队伍变更 → ${command.members.map((id) => label('actor', id)).join('、')}`,
      }
  }
}

function entityHeading(
  command: Extract<
    AuthorCommand,
    {
      kind:
        | 'setEntityState'
        | 'setMultiEntityState'
        | 'setEntityPos'
        | 'setEntityPosRelParty'
        | 'setEntityLayer'
        | 'mountParty'
        | 'takeEntity'
        | 'releaseEntity'
        | 'animEntity'
        | 'playEntityAction'
        | 'stopEntityAction'
        | 'nudgeEntity'
    }
  >,
  context?: CommandDescriptionContext,
): CommandHeading {
  const label = referenceLabel(context)
  switch (command.kind) {
    case 'setEntityState':
      return {
        icon: '👁',
        label: `${addressLabel(command.target, context)} → ${entityStateDisplayLabel(command.state)}`,
      }
    case 'setMultiEntityState':
      return {
        icon: '👁',
        label: `批量设置 ${command.targets.length} 个实体 → ${entityStateDisplayLabel(command.state)}`,
      }
    case 'setEntityPos':
      return {
        icon: '📍',
        label: `${addressLabel(command.target, context)} 定位`,
        detail: `(${command.pos.col},${command.pos.row})`,
      }
    case 'setEntityPosRelParty':
      return {
        icon: '📍',
        label: `${addressLabel(command.target, context)} 相对队伍定位`,
        detail: `队伍±(${command.dcol},${command.drow})`,
      }
    case 'setEntityLayer':
      return {
        icon: '📐',
        label: `${addressLabel(command.target, context)} 图层 → ${command.layer}`,
      }
    case 'mountParty':
      return { icon: '🛶', label: `挂载 → ${addressLabel(command.target, context)}` }
    case 'takeEntity':
      return { icon: '🔒', label: `接管 ${addressLabel(command.target, context)}` }
    case 'releaseEntity':
      return {
        icon: '🔓',
        label: `归还 ${command.target ? addressLabel(command.target, context) : '(全部)'}`,
      }
    case 'animEntity':
      return { icon: '🎞', label: `${addressLabel(command.target, context)} 推进 PAL 兼容实例帧` }
    case 'playEntityAction':
      return {
        icon: '▶',
        label: `${addressLabel(command.target, context)} 播放预制动作`,
        detail: `${label('sprite', command.sprite)} / ${command.action} · ${command.loop ? '循环' : '单次'}${command.loop ? '' : command.wait === false ? ' · 后台' : ' · 等待完成'}${command.startAtMs ? ` · 起始 ${command.startAtMs}ms` : ''}`,
      }
    case 'stopEntityAction':
      return {
        icon: '⏹',
        label: `${addressLabel(command.target, context)} 停止预制动作`,
        detail: command.reset ? '页面默认动作从头恢复' : '恢复冻结的页面默认动作',
      }
    case 'nudgeEntity':
      return {
        icon: '↔',
        label: `${addressLabel(command.target, context)} 位移`,
        detail: `(${command.dx},${command.dy})px`,
      }
  }
}

export function describeCanonicalCommand(
  command: AuthorCommand,
  context?: CommandDescriptionContext,
): DescribedCommand {
  return { ...commandHeading(command, context), children: commandChildren(command) }
}

function commandHeading(
  command: AuthorCommand,
  context?: CommandDescriptionContext,
): CommandHeading {
  const label = referenceLabel(context)
  switch (command.kind) {
    case 'grantReward':
      return {
        icon: '🎁',
        label: '共享取物：剧情发放奖励',
        detail: rewardSummary(command.rewards, context),
      }
    case 'sceneTimeline':
      return {
        icon: '🎬',
        label: command.label,
        detail: `${command.tracks.length} 条演出轨道`,
      }
    case 'runEntityTrigger':
      return {
        icon: '▶',
        label: `${addressLabel(command.target, context)} 执行交互方案`,
        detail: '等执行完成后继续 · 当前场景演出；切场、战斗在调用返回后编排',
      }
    case 'branch':
      return { icon: '🔀', label: `如果 ${conditionLabel(command.cond, context)}` }
    case 'loop':
      return {
        icon: '🔁',
        label:
          command.mode === 'forever'
            ? '持续循环'
            : `${command.mode === 'while' ? '当' : '直到'} ${conditionLabel(command.cond, context)}`,
      }
    case 'repeat':
      return {
        icon: '🔁',
        label: `重复 ${command.count} 次${command.intervalMs ? ` · 每 ${command.intervalMs} ms` : ''}`,
      }
    case 'confirm':
      return { icon: '❓', label: '是/否询问' }
    case 'finishStep': {
      const scope = context?.commandScope
      const step = command.next.kind === 'stage' ? command.next.stage : undefined
      const target =
        scope?.kind === 'flow' ? scope.steps.find((candidate) => candidate.id === step) : undefined
      return {
        icon: '⛔',
        label: '结束本次执行',
        detail:
          command.next.kind === 'complete'
            ? '本方案完成，不再执行'
            : command.next.kind === 'stay'
              ? '下次仍执行当前步骤'
              : `下次进入${target?.label ?? step}`,
      }
    }
    case 'returnScript':
      return { icon: '↩', label: '返回调用处' }
    case 'breakLoop':
      return { icon: '↪', label: '退出当前循环' }
    case 'continueLoop':
      return {
        icon: '🔄',
        label: '开始下一轮',
        detail: command.loop
          ? (context?.enclosingLoops?.find((loop) => loop.id === command.loop)?.label ??
            command.loop)
          : '当前循环',
      }
    case 'selectEntityBehavior':
      return {
        icon: '🔗',
        label: `${addressLabel(command.target, context)} 切换${command.channel === 'trigger' ? '交互脚本' : '自动行为'}`,
        detail: `${
          command.selection.kind === 'use'
            ? (context?.state.scenes
                .find((scene) => scene.id === command.target.scene)
                ?.entities.find((entity) => entity.id === command.target.entity)?.behaviors?.[
                command.channel
              ]?.[command.selection.value]?.label ?? `方案 ${command.selection.value}（未解析）`)
            : command.selection.kind === 'disabled'
              ? '关闭'
              : '恢复页面默认方案'
        }`,
      }
    case 'selectEntityPage':
      return {
        icon: '📄',
        label: `${addressLabel(command.target, context)} 切换实体页面`,
        detail:
          command.selection.kind === 'use'
            ? (context?.state.scenes
                .find((scene) => scene.id === command.target.scene)
                ?.entities.find((entity) => entity.id === command.target.entity)
                ?.pages?.find(
                  (page) => command.selection.kind === 'use' && page.id === command.selection.value,
                )?.label ?? `页面 ${command.selection.value}（未解析）`)
            : '恢复默认页面',
      }
    case 'setEntityTriggerActivation':
      return {
        icon: '🖱',
        label: `${addressLabel(command.target, context)} 设置触发方式`,
        detail:
          command.selection.kind === 'use'
            ? `${command.selection.value.on === 'interact' ? '主动交互' : '靠近触发'} · ${effectiveTriggerRange(command.selection.value)} 格内`
            : command.selection.kind === 'disabled'
              ? '禁用'
              : '恢复页面默认触发',
      }
    case 'callScript': {
      const scripts = context?.state.sharedScripts ?? {}
      const name = Object.hasOwn(scripts, command.script)
        ? scripts[command.script]?.name
        : undefined
      return {
        icon: '↪',
        label: `调用共享脚本：${name ?? `${command.script}（未找到）`}`,
      }
    }
    case 'moveEntity':
    case 'ride':
    case 'moveParty':
      return {
        icon: command.kind === 'ride' ? '🛶' : '🚶',
        label:
          command.kind === 'moveParty'
            ? '队伍走到'
            : `${addressLabel(command.target, context)} ${command.kind === 'ride' ? '载队伍到' : '走到'}`,
        detail: `(${command.to.col}, ${command.to.row}) · ${{ slow: '慢走', normal: '正常', fast: '快走', run: '跑步' }[command.speed]}${command.to.height ? ` · 高度 ${command.to.height}` : ''}`,
      }
    case 'faceEntityToParty':
      return { icon: '🧭', label: `${addressLabel(command.target, context)} 面向主角` }
    case 'setEntityFrame': {
      const target = command.target === 'self' ? '调用实体' : addressLabel(command.target, context)
      return { icon: '🎞', label: `${target} 定帧 ${command.frame}` }
    }
    case 'setEntityFacing':
    case 'setPartyFacing':
    case 'stepEntity': {
      const dir = command.kind === 'stepEntity' ? command.dir : command.facing
      const facing = ENTITY_FACING_OPTIONS.find((option) => option.value === dir)
      return {
        icon: command.kind === 'stepEntity' ? '👣' : '🧭',
        label:
          command.kind === 'setPartyFacing'
            ? '队伍转向'
            : `${command.target === 'self' ? '调用实体' : addressLabel(command.target, context)} ${command.kind === 'stepEntity' ? '走一步' : '转向'}`,
        detail: facing ? `${facing.label} · ${facing.description}` : dir,
      }
    }
    case 'selectSceneHooks':
      return {
        icon: '📜',
        label: `${command.scene} 切换场景脚本`,
        detail: (['onEnter', 'onTeleport'] as const)
          .flatMap((slot) => {
            const selection = command.selection[slot]
            if (!selection) return []
            const label =
              selection.kind === 'use'
                ? (context?.state.scenes.find((scene) => scene.id === command.scene)?.hooks?.[slot]
                    ?.variants[selection.value]?.label ?? `方案 ${selection.value}（未解析）`)
                : selection.kind === 'disabled'
                  ? '关闭'
                  : '恢复默认方案'
            return `${slot === 'onEnter' ? '进场' : '传送出口'}：${label}`
          })
          .join(' · '),
      }
    case 'suspendEntity':
      return {
        icon: '⏸',
        label: `暂停 ${addressLabel(command.target, context)}`,
        detail: `${command.ticks} tick`,
      }
    case 'hideEntity':
      return {
        icon: '🙈',
        label: `隐藏 ${addressLabel(command.target, context)}`,
        detail: `${command.ticks} tick 后允许离屏恢复`,
      }
    case 'restoreEntity':
      return { icon: '↩', label: `恢复 ${addressLabel(command.target, context)}` }
    case 'removeEntity':
      return { icon: '⛔', label: `移除 ${addressLabel(command.target, context)}` }

    case 'dialog':
      return dialogueHeading(command.cue, context)
    case 'setActorSprite':
    case 'increaseHpMp':
    case 'revivePartyAll':
    case 'learnSkill':
    case 'unequip':
    case 'setFollowers':
    case 'halveMoney':
    case 'setActorAppearance':
    case 'giveItem':
    case 'loseItem':
    case 'giveMoney':
    case 'applyActorCondition':
    case 'clearActorCondition':
    case 'setParty':
      return partyHeading(command, context)
    case 'setEntityState':
    case 'setMultiEntityState':
    case 'setEntityPos':
    case 'setEntityPosRelParty':
    case 'setEntityLayer':
    case 'mountParty':
    case 'takeEntity':
    case 'releaseEntity':
    case 'animEntity':
    case 'playEntityAction':
    case 'stopEntityAction':
    case 'nudgeEntity':
      return entityHeading(command, context)
    case 'chasePlayer':
      return {
        icon: '👣',
        label: `追逐玩家(范围 ${command.range ?? 8} 格 · 速度 ${command.speed ?? 4}${command.worldStep ? ' · 世界拍步进' : ''}${command.floating ? ' · 忽略障碍' : ''})`,
      }
    case 'loadLastSave':
      return { icon: '📂', label: '读最近存档' }
    case 'gameOver':
      return { icon: '💀', label: '战败流程(渐红 + 文案 + 读档)' }
    case 'clearDialog':
      return { icon: '🧹', label: command.settleParty ? '清对话框，队伍站定' : '清对话框' }
    case 'fade':
      return { icon: '🌓', label: command.dir === 'out' ? '淡出（黑）' : '淡入' }
    case 'holdScreen':
      return { icon: '⬛', label: '保持黑屏', detail: '迁移演出事务' }
    case 'revealScreen':
      return {
        icon: '🌅',
        label: '恢复画面',
        detail:
          command.ditherMs === undefined ? '迁移演出事务' : `逐像素渐变 ${command.ditherMs}ms`,
      }
    case 'ditherScreen':
      return { icon: '▦', label: `逐像素渐变 ${command.ms ?? 720}ms` }
    case 'playVideo':
      return { icon: '🎬', label: `播放视频 ${label('asset', command.asset)}` }
    case 'playFrameAnimation':
      return {
        icon: '🎞',
        label: `播放帧动画 ${label('asset', command.asset)}`,
        detail: `${command.startFrame ?? 0}..${command.endFrame ?? '末帧'}${command.frameRate ? ` · ${command.frameRate}fps` : ''}${command.initialFadeInMs !== undefined ? ` · 首帧淡入 ${command.initialFadeInMs}ms` : ''}${command.holdLastFrame ? ' · 保留末帧' : ''}`,
      }
    case 'clearFrameAnimation':
      return { icon: '🧹', label: '清除帧动画画面', detail: '回到世界画面' }
    case 'wait':
      return { icon: '⏱', label: `等待 ${command.ms}ms` }
    case 'teleportParty':
      return { icon: '📍', label: '队伍瞬移', detail: `(${command.pos.col},${command.pos.row})` }
    case 'loadScene': {
      const target = context?.shellScenes.find((scene) => scene.id === command.scene)
      const entry =
        command.entryId && target?.entries && Object.hasOwn(target.entries, command.entryId)
          ? target.entries[command.entryId]
          : undefined
      const detail = command.entryId
        ? entry
          ? `${entry.label || command.entryId} · ${command.entryId} · (${entry.pos.col},${entry.pos.row},h${entry.pos.height ?? 0})`
          : `${command.entryId} (落点缺失)`
        : command.pos === 'current'
          ? '沿用当前脚点'
          : command.pos
            ? `临时坐标 (${command.pos.col},${command.pos.row},h${command.pos.height ?? 0})`
            : '默认落点'
      return {
        icon: '🚪',
        label: `切到场景 ${command.scene}`,
        detail: `${detail} · ${command.transition?.kind === 'source' ? '源时序' : '现代过渡'}`,
      }
    }
    case 'fleeBattle':
      return { icon: '🏃', label: '敌人逃离战场' }
    case 'endBattle':
      return {
        icon: '🏁',
        label: `战斗结束(${command.result === 'won' ? '判胜' : command.result === 'lost' ? '判负' : '终止无奖励'})`,
      }
    case 'quitToTitle':
      return { icon: '🏁', label: '游戏通关退出 → 回标题屏' }
    case 'shakeScreen':
      return { icon: '📳', label: `震屏 ${command.frames} 帧 · 幅 ${command.level}` }
    case 'setScreenWave':
      return { icon: '🌊', label: `屏波 幅 ${command.level} · 推进 ${command.progression}` }
    case 'toggleDayNight':
      return { icon: '🌗', label: `昼夜切换(${command.ms}ms)` }
    case 'setSceneMapOverride':
      return {
        icon: '🗺',
        label: `换地图 → ${label('map', command.mapId)}`,
        detail: command.scene ?? '当前场景',
      }
    case 'setFlag':
      return { icon: '🚩', label: `旗标 ${command.flag} = ${command.value ? '真' : '假'}` }
    case 'setVar':
      return { icon: '🔢', label: `变量 ${command.var} = ${command.value}` }
    case 'addVar':
      return {
        icon: '🔢',
        label: `变量 ${command.var} ${command.delta >= 0 ? '+' : ''}${command.delta}`,
      }
    case 'playSound':
      return { icon: '🔊', label: `音效 ${label('asset', command.asset)}` }
    case 'unmountParty':
      return { icon: '🚶', label: '下载具' }
    case 'playMusic':
      return { icon: '🎵', label: `播放音乐 ${label('asset', command.asset)}` }
    case 'stopMusic':
      return { icon: '⏹', label: '停止音乐' }
    case 'setAmbience':
      return {
        icon: '🌗',
        label: `切氛围 ${label('ambience', command.ambience)}${command.fadeMs === undefined ? '' : `，等待 ${command.fadeMs} 毫秒`}`,
      }
    case 'nudgeParty':
      return {
        icon: '↔',
        label: '队伍位移',
        detail: `(${command.dx},${command.dy})px${command.layer !== undefined ? ` · 层${command.layer}` : ''}${command.facing ? ` · ${command.facing}` : ''}`,
      }
    case 'startBattle':
      return {
        icon: '⚔',
        label: `战斗 敌队 ${command.enemyTeamId}${command.auto ? ' · 自动' : ''}`,
      }
    case 'openShop':
      return {
        icon: '🏪',
        label: `商店 ${command.shop}`,
        detail: command.mode === 'buy' ? '买' : '卖',
      }
    case 'teleportOut':
      return {
        icon: '🌀',
        label: '传送出口(引路蜂)',
      }
    case 'cameraPan':
      return {
        icon: '🎥',
        label: '镜头平移',
        detail: `(${command.dx},${command.dy})×${command.frames}${command.startImmediately ? ' 同帧起步' : ''}${command.carryParty ? ' 携带队伍' : ''}`,
      }
    case 'cameraSnap':
      return {
        icon: '🎥',
        label: command.to ? `镜头定位 (${command.to.col},${command.to.row})` : '镜头回正',
      }
  }
}
