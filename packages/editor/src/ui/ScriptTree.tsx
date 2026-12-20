import { resolveDialogueRowText } from '@type-pal/content'
/**
 * 脚本树查看器（只读）—— 把迁移出来的结构化脚本（ScriptStage[] / Command[]）渲成可读中文树。
 * 单人开发的「验证眼睛」:一眼看出迁移的剧情对不对(设计:script-model-m3-design §4 编辑器侧)。
 *
 * 只读:不 dispatch、不改数据。可视化编辑(拖拽/表单)是后续 C-track。
 */

import type {
  ActorDef,
  AuthorDialogueCue,
  Command,
  Locale,
  SceneDef,
  SceneEntryPresentation,
  SceneReveal,
  ScriptCondition,
  ScriptStage,
} from '@type-pal/content'
import {
  ACTOR_STATUS_DEFINITIONS,
  lookupText,
  parseRichText,
  resolveDialogueIdentity,
} from '@type-pal/content'
import { useEffect, useRef } from 'react'
import { entityDisplayLabel } from '../core/entity-display.js'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { DsButton, DsNumberInput, DsPressable, DsSelect } from './design-system/controls.js'
import {
  DsReorderCollection,
  type DsReorderIntent,
  DsReorderItem,
  DsReorderMoveButton,
  useDsReorderKeys,
} from './design-system/reorder.js'
import { entityStateDisplayLabel } from './EntityStateSelect.js'

/** locale 查文本;缺失回落显 id(不崩)。 */
export function scriptTreeText(id: string | undefined, locale: Locale): string {
  if (!id) return ''
  const s = lookupText(id, locale)
  if (s === id) return `⟨${id}⟩` // 未翻译键用尖括号标出(而非静默显 id)
  return parseRichText(s)
    .map((span) => span.text)
    .join('')
}

export function describeScriptCondition(
  c: ScriptCondition,
  locale: Locale,
  references: ScriptReferenceCatalog,
  entityLabel: (id: string) => string = (id) => id,
): string {
  switch (c.kind) {
    case 'flag':
      return `旗标 ${c.flag} ${c.is ? '为真' : '为假'}`
    case 'var':
      return `变量 ${c.var} ${c.op} ${c.value}`
    case 'currentScene':
      return `当前场景是 ${c.scene}`
    case 'entityState':
      return `${entityLabel(c.entity)} 状态 = ${c.is}`
    case 'entityInScene':
      return `${entityLabel(c.entity)} 在本场景`
    case 'entitiesNear':
      return `${entityLabel(c.from)} 与 ${entityLabel(c.to)} 距离小于 ${c.range} 格`
    case 'chance':
      return `${c.percent}% 概率`
    case 'hasItem':
      return `持有物品 ${references.label('item', c.itemId)}${c.atLeast ? `≥${c.atLeast}` : ''}`
    case 'ownsItem':
      return `拥有物品 ${references.label('item', c.itemId)}${c.atLeast ? `≥${c.atLeast}` : ''}（背包与装备合计）`
    case 'itemEquipped':
      return `装备物品 ${references.label('item', c.itemId)}${c.atLeast && c.atLeast > 1 ? `≥${c.atLeast}` : ''}`
    case 'facingEntity':
      return `面向实体 ${entityLabel(c.entity)}${c.range !== undefined ? `（${c.range} 格内）` : ''}`
    case 'allFullHp':
      return '全队满血'
    case 'hasMoney':
      return `钱 ≥ ${c.atLeast}`
    case 'inParty':
      return `队伍含 ${references.label('actor', c.actorId)}`
    case 'all':
      return c.of
        .map((x) => describeScriptCondition(x, locale, references, entityLabel))
        .join(' 且 ')
    case 'any':
      return c.of
        .map((x) => describeScriptCondition(x, locale, references, entityLabel))
        .join(' 或 ')
    case 'not':
      return `非(${describeScriptCondition(c.cond, locale, references, entityLabel)})`
  }
}

export interface ScriptCommandDescription {
  icon: string
  label: string
  /** 灰色副文本(坐标/id 等）。 */
  detail?: string
  /** 嵌套子块（分支臂/战斗臂）。seg = 运行时路径段名(与运行时 onStep 对齐,预览高亮)。 */
  blocks?: { title: string; seg: string; body: readonly Command[] }[]
  /** 未翻译（逃生口）高亮。 */
  warn?: boolean
}

export function describeScriptCommand(
  cmd: Command,
  locale: Locale,
  scenes: readonly SceneDef[] | undefined,
  references: ScriptReferenceCatalog,
  actors?: Readonly<Record<string, ActorDef>>,
  entityLabel?: (id: string) => string,
): ScriptCommandDescription {
  const namedEntity =
    entityLabel ??
    ((id: string) => {
      const matches =
        scenes?.flatMap((scene) => scene.entities.filter((entity) => entity.id === id)) ?? []
      return matches.length === 1 ? entityDisplayLabel(matches[0]!, actors, locale) : id
    })
  switch (cmd.kind) {
    case 'chasePlayer':
      return {
        icon: '👣',
        label: `追逐玩家(范围 ${cmd.range ?? 8} 格 · 速度 ${cmd.speed ?? 4}${cmd.worldStep ? ' · 世界拍步进' : ''}${cmd.floating ? ' · 忽略障碍' : ''})`,
      }
    case 'vanishEntity':
      return {
        icon: '⊘',
        label: `${cmd.entity ? namedEntity(cmd.entity) : '自身'} 消失 ${cmd.seconds ?? 2}s(重生)`,
      }
    case 'loadLastSave':
      return { icon: '📂', label: '读最近存档' }
    case 'gameOver':
      return { icon: '💀', label: '战败流程(渐红 + 文案 + 读档)' }
    case 'dialog': {
      const cue = cmd.cue as typeof cmd.cue | AuthorDialogueCue
      const resolved =
        'identity' in cue
          ? resolveDialogueIdentity(
              cue.identity,
              actors ?? {},
              'editor.scriptTree.dialogue.identity',
            )
          : cue
      const who = resolved.speaker ? `${scriptTreeText(resolved.speaker, locale)}: ` : ''
      const slot =
        cmd.cue.slot === 'top'
          ? '上'
          : cmd.cue.slot === 'narration'
            ? '卷轴'
            : cmd.cue.slot === 'center'
              ? '中央'
              : '下'
      const text = cue.rows
        .map((row) =>
          'text' in row
            ? scriptTreeText(row.text, locale)
            : resolveDialogueRowText(row, locale ?? {}),
        )
        .join(' / ')
      return {
        icon: '💬',
        label: `${who}${text}`,
        detail: resolved.portrait
          ? `${slot}·立绘 ${references.label('asset', resolved.portrait.asset)}`
          : slot,
      }
    }
    case 'clearDialog':
      return { icon: '🧹', label: '清对话框' }
    case 'fade':
      return { icon: '🌓', label: cmd.dir === 'out' ? '淡出（黑）' : '淡入' }
    case 'holdScreen':
      return { icon: '⬛', label: '保持黑屏', detail: '迁移演出事务' }
    case 'revealScreen':
      return {
        icon: '🌅',
        label: '恢复画面',
        detail: cmd.ditherMs === undefined ? '迁移演出事务' : `逐像素渐变 ${cmd.ditherMs}ms`,
      }
    case 'ditherScreen':
      return { icon: '▦', label: `逐像素渐变 ${cmd.ms ?? 720}ms` }
    case 'playVideo':
      return { icon: '🎬', label: `播放视频 ${references.label('asset', cmd.asset)}` }
    case 'playFrameAnimation':
      return {
        icon: '🎞',
        label: `播放帧动画 ${references.label('asset', cmd.asset)}`,
        detail: `${cmd.startFrame ?? 0}..${cmd.endFrame ?? '末帧'}${cmd.frameRate ? ` · ${cmd.frameRate}fps` : ''}${cmd.initialFadeInMs !== undefined ? ` · 首帧淡入 ${cmd.initialFadeInMs}ms` : ''}${cmd.holdLastFrame ? ' · 保留末帧' : ''}`,
      }
    case 'clearFrameAnimation':
      return { icon: '🧹', label: '清除帧动画画面', detail: '回到世界画面' }
    case 'wait':
      return { icon: '⏱', label: `等待 ${cmd.ms}ms` }
    case 'teleportParty':
      return { icon: '📍', label: '队伍瞬移', detail: `(${cmd.pos.col},${cmd.pos.row})` }
    case 'loadScene': {
      const target = scenes?.find((scene) => scene.id === cmd.scene)
      const entry =
        cmd.entryId && target?.entries && Object.hasOwn(target.entries, cmd.entryId)
          ? target.entries[cmd.entryId]
          : undefined
      const detail = cmd.entryId
        ? entry
          ? `${entry.label || cmd.entryId} · ${cmd.entryId} · (${entry.pos.col},${entry.pos.row},h${entry.pos.height ?? 0})`
          : `${cmd.entryId} (落点缺失)`
        : cmd.pos === 'current'
          ? '沿用当前脚点'
          : cmd.pos
            ? `临时坐标 (${cmd.pos.col},${cmd.pos.row},h${cmd.pos.height ?? 0})`
            : '默认落点'
      return {
        icon: '🚪',
        label: `切到场景 ${cmd.scene}`,
        detail: `${detail} · ${cmd.transition?.kind === 'source' ? '源时序' : '现代过渡'}`,
      }
    }
    case 'setPartyFacing':
      return {
        icon: '🧭',
        label: cmd.gesture
          ? `队伍姿势帧 ${cmd.gesture}(向 ${cmd.facing})`
          : `队伍转向 ${cmd.facing}`,
        detail: cmd.member ? `队员 ${cmd.member}` : undefined,
      }
    case 'setActorSprite':
      return {
        icon: '🎭',
        label: `${references.label('actor', cmd.actor)} 换精灵`,
        detail: references.label('sprite', cmd.sprite),
      }
    case 'fleeBattle':
      return { icon: '🏃', label: '敌人逃离战场' }
    case 'endBattle':
      return {
        icon: '🏁',
        label: `战斗结束(${cmd.result === 'won' ? '判胜' : cmd.result === 'lost' ? '判负' : '终止无奖励'})`,
      }
    case 'returnScript':
      return { icon: '↩', label: '返回调用处' }
    case 'quitToTitle':
      return { icon: '🏁', label: '游戏通关退出 → 回标题屏' }
    case 'setEntityState':
      return {
        icon: '👁',
        label: `${namedEntity(cmd.entity)} → ${entityStateDisplayLabel(cmd.state)}`,
      }
    case 'setMultiEntityState':
      return {
        icon: '👁',
        label: `批量设置 ${cmd.entities.length} 个实体 → ${entityStateDisplayLabel(cmd.state)}`,
      }
    case 'setEntityPos':
      return {
        icon: '📍',
        label: `${namedEntity(cmd.entity)} 定位`,
        detail: `(${cmd.pos.col},${cmd.pos.row})`,
      }
    case 'setEntityPosRelParty':
      return {
        icon: '📍',
        label: `${namedEntity(cmd.entity)} 相对队伍定位`,
        detail: `队伍±(${cmd.dcol},${cmd.drow})`,
      }
    case 'shakeScreen':
      return { icon: '📳', label: `震屏 ${cmd.frames} 帧 · 幅 ${cmd.level}` }
    case 'setScreenWave':
      return { icon: '🌊', label: `屏波 幅 ${cmd.level} · 推进 ${cmd.progression}` }
    case 'setEntityLayer':
      return { icon: '📐', label: `${namedEntity(cmd.entity)} 图层 → ${cmd.layer}` }
    case 'increaseHpMp':
      return {
        icon: '❤',
        label: `全队 ${cmd.pools === 'hp' ? 'HP' : cmd.pools === 'mp' ? 'MP' : 'HP/MP'} ${cmd.delta >= 0 ? '+' : ''}${cmd.delta}`,
      }
    case 'revivePartyAll':
      return { icon: '✨', label: `全队复活(HP=max×${cmd.tenths}/10)` }
    case 'learnSkill':
      return {
        icon: '📖',
        label: `原版角色槽位 ${cmd.role} 习得 ${references.label('skill', cmd.skill)}`,
      }
    case 'unequip':
      return {
        icon: '🔓',
        label: `角色 ${cmd.role} 卸装 ${cmd.slot === 'all' ? '全部' : `槽${cmd.slot}`}`,
      }
    case 'toggleDayNight':
      return { icon: '🌗', label: `昼夜切换(${cmd.ms}ms)` }
    case 'setFollowers':
      return {
        icon: '👥',
        label: cmd.sprites.length
          ? `编外跟随者 ${cmd.sprites.map((id) => references.label('sprite', id)).join(' / ')}`
          : '清跟随者',
      }
    case 'setSceneMapOverride':
      return {
        icon: '🗺',
        label: `换地图 → ${references.label('map', cmd.mapId)}`,
        detail: cmd.scene ?? '当前场景',
      }
    case 'halveMoney':
      return { icon: '💸', label: '金钱减半' }
    case 'setEntityFacing':
      return { icon: '🧭', label: `${namedEntity(cmd.entity)} 转向 ${cmd.facing}` }
    case 'setEntityFrame':
      return { icon: '🎞', label: `${namedEntity(cmd.entity)} 定帧 ${cmd.frame}` }
    case 'setActorAppearance': {
      const parts = [
        cmd.spriteId ? references.label('sprite', cmd.spriteId) : '',
        cmd.portrait !== undefined ? `立绘 ${references.label('asset', cmd.portrait)}` : '',
        cmd.battleSprite !== undefined ? references.label('battleSprite', cmd.battleSprite) : '',
      ].filter(Boolean)
      return {
        icon: '🎭',
        label: `${references.label('actor', cmd.actor)} 换形象`,
        detail: parts.join(' · '),
      }
    }
    case 'giveItem':
      return {
        icon: '🎁',
        label: `获得物品 ${references.label('item', cmd.itemId)}${cmd.count && cmd.count > 1 ? ` ×${cmd.count}` : ''}`,
      }
    case 'loseItem':
      return {
        icon: '📤',
        label: `失去物品 ${references.label('item', cmd.itemId)}${cmd.count && cmd.count > 1 ? ` ×${cmd.count}` : ''}`,
      }
    case 'giveMoney':
      return { icon: '💰', label: `${cmd.delta >= 0 ? '获得' : '扣除'} ${Math.abs(cmd.delta)} 钱` }
    case 'setFlag':
      return { icon: '🚩', label: `旗标 ${cmd.flag} = ${cmd.value ? '真' : '假'}` }
    case 'setVar':
      return { icon: '🔢', label: `变量 ${cmd.var} = ${cmd.value}` }
    case 'addVar':
      return { icon: '🔢', label: `变量 ${cmd.var} ${cmd.delta >= 0 ? '+' : ''}${cmd.delta}` }
    case 'playSound':
      return { icon: '🔊', label: `音效 ${references.label('asset', cmd.asset)}` }
    case 'applyActorCondition': {
      const actor = references.label('actor', cmd.actor)
      if (cmd.condition.kind === 'poison')
        return {
          icon: '🩺',
          label: `令 ${actor} 中毒：${references.label('poison', String(cmd.condition.poisonId))}`,
          detail: '剧情施毒保证命中；从首次发作开始',
        }
      if (cmd.condition.kind === 'status') {
        const definition = ACTOR_STATUS_DEFINITIONS[cmd.condition.status]
        return {
          icon: '🩺',
          label: `令 ${actor} 获得${definition.label} ${cmd.condition.turns} 回合`,
          detail: definition.description,
        }
      }
      return {
        icon: '🩺',
        label: `令 ${actor} 获得临时毒抗 +${cmd.condition.amount}`,
        detail: '带入下一场战斗',
      }
    }
    case 'clearActorCondition': {
      const actor = references.label('actor', cmd.actor)
      if (cmd.condition.kind === 'poison')
        return {
          icon: '🩹',
          label: `清除 ${actor} 的${references.label('poison', String(cmd.condition.poisonId))}`,
        }
      if (cmd.condition.kind === 'status')
        return {
          icon: '🩹',
          label: `清除 ${actor} 的${ACTOR_STATUS_DEFINITIONS[cmd.condition.status].label}`,
        }
      return { icon: '🩹', label: `清除 ${actor} 的全部临时毒抗` }
    }
    case 'setParty':
      return {
        icon: '👥',
        label: `队伍变更 → ${cmd.members.map((id) => references.label('actor', id)).join('、')}`,
      }
    case 'mountParty':
      return { icon: '🛶', label: `挂载 → ${namedEntity(cmd.entity)}` }
    case 'unmountParty':
      return { icon: '🚶', label: '下载具' }
    case 'ride':
      return {
        icon: '⛵',
        label: `骑行 ${namedEntity(cmd.entity)}`,
        detail: `→(${cmd.to.col},${cmd.to.row})`,
      }
    case 'takeEntity':
      return { icon: '🔒', label: `接管 ${namedEntity(cmd.entity)}` }
    case 'releaseEntity':
      return { icon: '🔓', label: `归还 ${cmd.entity ? namedEntity(cmd.entity) : '(全部)'}` }
    case 'playMusic':
      return { icon: '🎵', label: `播放音乐 ${references.label('asset', cmd.asset)}` }
    case 'stopMusic':
      return { icon: '⏹', label: '停止音乐' }
    case 'setAmbience':
      return {
        icon: '🌗',
        label: `切氛围 ${references.label('ambience', cmd.ambience)}`,
      }
    case 'moveEntity':
      return {
        icon: '🚶',
        label: `${namedEntity(cmd.entity)} 走到`,
        detail: `(${cmd.to.col},${cmd.to.row}) ${cmd.speed}`,
      }
    case 'stepEntity':
      return { icon: '👣', label: `${namedEntity(cmd.entity)} 走一步 ${cmd.dir}` }
    case 'animEntity':
      return { icon: '🎞', label: `${namedEntity(cmd.entity)} 推进 PAL 兼容实例帧` }
    case 'playEntityAction':
      return {
        icon: '▶',
        label: `${namedEntity(cmd.entity)} 播放预制动作`,
        detail: `${references.label('sprite', cmd.sprite)} / ${cmd.action} · ${cmd.loop ? '循环' : '单次'}${cmd.loop ? '' : cmd.wait === false ? ' · 后台' : ' · 等待完成'}${cmd.startAtMs ? ` · 起始 ${cmd.startAtMs}ms` : ''}`,
      }
    case 'stopEntityAction':
      return {
        icon: '⏹',
        label: `${namedEntity(cmd.entity)} 停止预制动作`,
        detail: cmd.reset ? '页面默认动作从头恢复' : '恢复冻结的页面默认动作',
      }
    case 'nudgeEntity':
      return {
        icon: '↔',
        label: `${namedEntity(cmd.entity)} 位移`,
        detail: `(${cmd.dx},${cmd.dy})px`,
      }
    case 'moveParty':
      return { icon: '🚶', label: '队伍走到', detail: `(${cmd.to.col},${cmd.to.row}) ${cmd.speed}` }
    case 'nudgeParty':
      return {
        icon: '↔',
        label: '队伍位移',
        detail: `(${cmd.dx},${cmd.dy})px${cmd.layer !== undefined ? ` · 层${cmd.layer}` : ''}${cmd.facing ? ` · ${cmd.facing}` : ''}`,
      }
    case 'startBattle':
      return {
        icon: '⚔',
        label: `战斗 敌队 ${cmd.enemyTeamId}${cmd.auto ? ' · 自动' : ''}`,
        blocks: [
          ...(cmd.onLose ? [{ title: '战败', seg: 'onLose', body: cmd.onLose }] : []),
          ...(cmd.onFlee ? [{ title: '逃跑', seg: 'onFlee', body: cmd.onFlee }] : []),
        ],
      }
    case 'openShop':
      return { icon: '🏪', label: `商店 ${cmd.shop}`, detail: cmd.mode === 'buy' ? '买' : '卖' }
    case 'teleportOut':
      return {
        icon: '🌀',
        label: '传送出口(引路蜂)',
        blocks: cmd.onFail ? [{ title: '不灵(无出口)', seg: 'onFail', body: cmd.onFail }] : [],
      }
    case 'confirm':
      return {
        icon: '❓',
        label: '是/否 询问',
        blocks: [
          { title: '选「是」', seg: 'onYes', body: cmd.onYes },
          { title: '选「否」', seg: 'onNo', body: cmd.onNo },
        ],
      }
    case 'branch':
      return {
        icon: '🔀',
        label: `如果 ${describeScriptCondition(cmd.cond, locale, references, namedEntity)}`,
        blocks: [
          { title: '则', seg: 'then', body: cmd.then },
          ...(cmd.else ? [{ title: '否则', seg: 'else', body: cmd.else }] : []),
        ],
      }
    case 'cameraPan':
      return {
        icon: '🎥',
        label: '镜头平移',
        detail: `(${cmd.dx},${cmd.dy})×${cmd.frames}${cmd.startImmediately ? ' 同帧起步' : ''}`,
      }
    case 'cameraSnap':
      return { icon: '🎥', label: cmd.to ? `镜头定位 (${cmd.to.col},${cmd.to.row})` : '镜头回正' }
    case 'setEntityAuto':
      return {
        icon: '🔁',
        label: `${namedEntity(cmd.entity)} 换巡逻脚本`,
        detail: cmd.script
          ? references.has('authorScript', cmd.script.id)
            ? references.label('authorScript', cmd.script.id)
            : `迁移内部实现（${cmd.script.id}）`
          : cmd.stages.length
            ? `${cmd.stages.length} 段`
            : '停用',
      }
    case 'setEntityTrigger':
      return {
        icon: '🔗',
        label: `${namedEntity(cmd.entity)} 换触发脚本`,
        detail: cmd.script
          ? references.has('authorScript', cmd.script.id)
            ? references.label('authorScript', cmd.script.id)
            : `迁移内部实现（${cmd.script.id}）`
          : cmd.stages.length
            ? `${cmd.stages.length} 段`
            : '停用',
      }
    case 'setSceneOnEnter':
    case 'setSceneOnTeleport':
      return {
        icon: cmd.kind === 'setSceneOnEnter' ? '📜' : '🌀',
        label: `${cmd.scene} 换${cmd.kind === 'setSceneOnEnter' ? '进场脚本' : '传送出口'}`,
        detail: cmd.script
          ? references.has('authorScript', cmd.script.id)
            ? references.label('authorScript', cmd.script.id)
            : `迁移内部实现（${cmd.script.id}）`
          : `${cmd.stages.length} 段`,
      }
    case 'clearSceneScripts':
      return { icon: '🚫', label: `${cmd.scene} 禁用进场与传送脚本` }
    case 'callScript':
      return {
        icon: '↪',
        label: references.has('authorScript', cmd.ref.id) ? '调用可复用脚本' : '调用迁移内部实现',
        detail: references.has('authorScript', cmd.ref.id)
          ? references.label('authorScript', cmd.ref.id)
          : `${cmd.ref.chunk} · ${cmd.ref.id}`,
      }
    case 'jumpScript':
      return {
        icon: '→',
        label: references.has('authorScript', cmd.ref.id) ? '跳转可复用脚本' : '跳转迁移内部实现',
        detail: references.has('authorScript', cmd.ref.id)
          ? references.label('authorScript', cmd.ref.id)
          : `${cmd.ref.chunk} · ${cmd.ref.id}`,
      }
    case 'setEntityTriggerMode':
      return {
        icon: '🔗',
        label: `${namedEntity(cmd.entity)} 触发方式`,
        detail: cmd.on ? `${cmd.on}${cmd.range ?? ''}` : '关闭',
      }
  }
}

/** 行级编辑操作(C-track v1)。 */
export type RowAction = 'insert' | 'remove'
/** 段级操作(多段 = 原版「再按一次继续下一段」的结构化版;宝箱防重两段等)。 */
export type StageAction =
  | { kind: 'addAfter' }
  | { kind: 'remove' }
  | { kind: 'next'; next: ScriptStage['next'] }

interface RowCtx {
  locale: Locale
  scenes?: readonly SceneDef[]
  actors?: Readonly<Record<string, ActorDef>>
  references: ScriptReferenceCatalog
  activePath: string | null
  selectedPath: string | null
  /** 精确引用重复跳到同一行时也要重新滚回；路径本身未变化不足以触发 effect。 */
  focusRevision?: number
  onSelect?: (path: string, cmd: Command) => void
  onRowAction?: (path: string, action: RowAction) => void
  reorderScopeKey?: string
  reorderRevision?: unknown
  onReorder?: (parentPath: string, intent: DsReorderIntent) => boolean
  onStageAction?: (stageIdx: number, action: StageAction) => void
}

function CommandRow(props: {
  cmd: Command
  depth: number
  path: string
  reorderKey?: string
  ctx: RowCtx
}) {
  const { cmd, depth, path, reorderKey, ctx } = props
  const d = describeScriptCommand(cmd, ctx.locale, ctx.scenes, ctx.references, ctx.actors)
  const active = ctx.activePath === path
  const selected = ctx.selectedPath === path
  const rowRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    void ctx.focusRevision
    if (active || selected) rowRef.current?.scrollIntoView({ block: 'nearest' })
  }, [active, ctx.focusRevision, selected])
  return (
    <>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: 树行点选(v1;键盘导航后续) */}
      <div
        ref={rowRef}
        className={`cmd-row${d.warn ? ' warn' : ''}${active ? ' active' : ''}${selected ? ' sel' : ''}`}
        style={{ paddingLeft: 8 + depth * 16 }}
        onClick={ctx.onSelect ? () => ctx.onSelect?.(path, cmd) : undefined}
      >
        <span className="cmd-ico">{d.icon}</span>
        <span className="cmd-label">{d.label}</span>
        {d.detail ? <span className="cmd-detail">{d.detail}</span> : null}
        {ctx.onRowAction ? (
          // biome-ignore lint/a11y/useKeyWithClickEvents lint/a11y/noStaticElementInteractions: 仅挡冒泡防误选中;真交互是内部 button(可聚焦/键盘)
          <span className="cmd-ops" onClick={(e) => e.stopPropagation()}>
            <DsPressable
              type="button"
              title="在此后插入"
              onClick={() => ctx.onRowAction?.(path, 'insert')}
            >
              ＋
            </DsPressable>
            {reorderKey ? (
              <>
                <DsReorderMoveButton itemKey={reorderKey} direction="backward" />
                <DsReorderMoveButton itemKey={reorderKey} direction="forward" />
              </>
            ) : null}
            <DsPressable
              type="button"
              className="del"
              title="删除"
              onClick={() => ctx.onRowAction?.(path, 'remove')}
            >
              ✕
            </DsPressable>
          </span>
        ) : null}
      </div>
    </>
  )
}

function CommandRows(props: {
  body: readonly Command[]
  depth: number
  parentPath: string
  ctx: RowCtx
}) {
  const reorderKeys = useDsReorderKeys(props.body)
  const rows = props.body.map((command, index) => {
    const path = `${props.parentPath}/${index}`
    const reorderKey = reorderKeys.keys[index]!
    const description = describeScriptCommand(
      command,
      props.ctx.locale,
      props.ctx.scenes,
      props.ctx.references,
      props.ctx.actors,
    )
    const row = (
      <CommandRow
        cmd={command}
        depth={props.depth}
        path={path}
        reorderKey={props.ctx.onReorder ? reorderKey : undefined}
        ctx={props.ctx}
      />
    )
    return (
      <div className="script-command-node" key={props.ctx.onReorder ? reorderKey : path}>
        {props.ctx.onReorder ? <DsReorderItem itemKey={reorderKey}>{row}</DsReorderItem> : row}
        {description.blocks?.map((block) => (
          <div key={block.seg}>
            <div className="cmd-block-title" style={{ paddingLeft: 8 + (props.depth + 1) * 16 }}>
              {block.title}
            </div>
            <CommandRows
              body={block.body}
              depth={props.depth + 2}
              parentPath={`${path}/${block.seg}`}
              ctx={props.ctx}
            />
          </div>
        ))}
      </div>
    )
  })
  if (!props.ctx.onReorder) return <>{rows}</>
  return (
    <DsReorderCollection
      adoptionId="script/legacy-siblings"
      scopeKey={`${props.ctx.reorderScopeKey ?? 'legacy-script'}:${props.parentPath}`}
      entries={props.body.map((command, index) => ({
        key: reorderKeys.keys[index]!,
        label: describeScriptCommand(
          command,
          props.ctx.locale,
          props.ctx.scenes,
          props.ctx.references,
          props.ctx.actors,
        ).label,
      }))}
      revision={props.ctx.reorderRevision ?? props.body}
      onReorder={(intent) => {
        const changed = props.ctx.onReorder?.(props.parentPath, intent) ?? false
        if (changed) reorderKeys.move(intent)
        return changed
      }}
    >
      {rows}
    </DsReorderCollection>
  )
}

function revealLabel(reveal: SceneReveal): string {
  switch (reveal.kind) {
    case 'dither':
      return `逐像素渐变 ${reveal.ms}ms`
    case 'fade':
      return `淡出 ${reveal.outMs}ms / 淡入 ${reveal.inMs}ms`
    case 'cut':
      return '直接切换'
  }
}

function SceneEntrySections(props: {
  stage: ScriptStage
  stageIndex: number
  ctx: RowCtx
  onChange?: (entry: SceneEntryPresentation | undefined) => void
}) {
  const { stage, stageIndex, ctx, onChange } = props
  const entry = stage.entry
  if (!entry) {
    return (
      <div className="scene-entry-default">
        <span>
          <strong>入场呈现</strong>
          <span className="scene-entry-note">默认淡出 → 切场 → 淡入</span>
        </span>
        {onChange ? (
          <DsButton
            onClick={() =>
              onChange({ prepare: [], reveal: { kind: 'fade', outMs: 260, inMs: 260 } })
            }
            size="compact"
            variant="secondary"
          >
            设为显式入场
          </DsButton>
        ) : null}
      </div>
    )
  }

  const setReveal = (reveal: SceneReveal): void => onChange?.({ ...entry, reveal })
  return (
    <div className="scene-entry-sections">
      <details className="scene-entry-section prepare" open>
        <summary>
          <span>入场准备</span>
          <span>{entry.prepare.length} 条</span>
        </summary>
        <div className="scene-entry-section-body">
          {entry.prepare.length ? (
            <CommandRows
              body={entry.prepare}
              depth={0}
              parentPath={`${stageIndex}/entry/prepare`}
              ctx={ctx}
            />
          ) : ctx.onRowAction ? (
            <DsButton
              size="compact"
              variant="secondary"
              icon="add"
              className="scene-entry-add"
              onClick={() => ctx.onRowAction?.(`${stageIndex}/entry/prepare/-1`, 'insert')}
            >
              添加准备指令
            </DsButton>
          ) : (
            <div className="script-empty">（无准备指令）</div>
          )}
        </div>
      </details>

      <details className="scene-entry-section reveal" open>
        <summary>
          <span>呈现</span>
          <span>{revealLabel(entry.reveal)}</span>
        </summary>
        <div className="scene-reveal-controls">
          <DsSelect
            size="compact"
            aria-label="场景揭示方式"
            value={entry.reveal.kind}
            disabled={!onChange}
            options={[
              { value: 'dither', label: '逐像素渐变' },
              { value: 'fade', label: '淡出 / 淡入' },
              { value: 'cut', label: '直接切换' },
            ]}
            onValueChange={(kind) => {
              setReveal(
                kind === 'dither'
                  ? { kind, ms: 720, source: 'previousPresentedFrame' }
                  : kind === 'fade'
                    ? { kind, outMs: 260, inMs: 260 }
                    : { kind: 'cut' },
              )
            }}
          />
          {entry.reveal.kind === 'dither' ? (
            <label>
              时长
              <DsNumberInput
                className="scene-reveal-number"
                min={0}
                value={entry.reveal.ms}
                disabled={!onChange}
                onChange={(event) =>
                  setReveal({
                    kind: 'dither',
                    ms: Math.max(0, Number(event.target.value) || 0),
                    source: 'previousPresentedFrame',
                  })
                }
              />
              ms
            </label>
          ) : null}
          {entry.reveal.kind === 'fade' ? (
            <>
              <label>
                淡出
                <DsNumberInput
                  className="scene-reveal-number"
                  min={0}
                  value={entry.reveal.outMs}
                  disabled={!onChange}
                  onChange={(event) =>
                    setReveal({
                      kind: 'fade',
                      outMs: Math.max(0, Number(event.target.value) || 0),
                      inMs: entry.reveal.kind === 'fade' ? entry.reveal.inMs : 260,
                    })
                  }
                />
                ms
              </label>
              <label>
                淡入
                <DsNumberInput
                  className="scene-reveal-number"
                  min={0}
                  value={entry.reveal.inMs}
                  disabled={!onChange}
                  onChange={(event) =>
                    setReveal({
                      kind: 'fade',
                      outMs: entry.reveal.kind === 'fade' ? entry.reveal.outMs : 260,
                      inMs: Math.max(0, Number(event.target.value) || 0),
                    })
                  }
                />
                ms
              </label>
            </>
          ) : null}
          {onChange ? (
            <DsButton onClick={() => onChange(undefined)} size="compact" variant="danger">
              恢复默认
            </DsButton>
          ) : null}
        </div>
      </details>
    </div>
  )
}

/** 渲染一组 stages（触发段/进场段）。多段时显示段号 + next 转移语义。
 *  activePath = 演出预览当前指令(高亮+滚动跟随);selectedPath/onSelect/onRowAction = 编辑交互(v1)。 */
export function ScriptTree(props: {
  stages: readonly ScriptStage[]
  locale: Locale
  scenes?: readonly SceneDef[]
  actors?: Readonly<Record<string, ActorDef>>
  references: ScriptReferenceCatalog
  activePath?: string | null
  selectedPath?: string | null
  /** 一次精确定位的 token；允许同一路径被重复定位。 */
  focusRevision?: number
  onSelect?: (path: string, cmd: Command) => void
  onRowAction?: (path: string, action: RowAction) => void
  reorderScopeKey?: string
  reorderRevision?: unknown
  onReorder?: (parentPath: string, intent: DsReorderIntent) => boolean
  onStageAction?: (stageIdx: number, action: StageAction) => void
  showSceneEntry?: boolean
  onSceneEntryChange?: (stageIdx: number, entry: SceneEntryPresentation | undefined) => void
}) {
  const {
    stages,
    locale,
    scenes,
    actors,
    references,
    activePath = null,
    selectedPath = null,
    focusRevision,
    onSelect,
    onRowAction,
    reorderScopeKey,
    reorderRevision,
    onReorder,
    onStageAction,
    showSceneEntry = false,
    onSceneEntryChange,
  } = props
  const ctx: RowCtx = {
    locale,
    scenes,
    actors,
    references,
    activePath,
    selectedPath,
    focusRevision,
    onSelect,
    onRowAction,
    reorderScopeKey,
    reorderRevision,
    onReorder,
  }
  const renderBody = (stage: ScriptStage, stageIndex: number) =>
    stage.body.length === 0 ? (
      ctx.onRowAction ? (
        <DsButton
          size="compact"
          variant="secondary"
          icon="add"
          className="scene-entry-add"
          onClick={() => ctx.onRowAction?.(`${stageIndex}/-1`, 'insert')}
        >
          插入第一条指令
        </DsButton>
      ) : (
        <div className="script-empty">（空段）</div>
      )
    ) : (
      <CommandRows body={stage.body} depth={0} parentPath={String(stageIndex)} ctx={ctx} />
    )
  if (stages.length === 0) return <div className="script-empty">（空脚本）</div>
  return (
    <div className="script-tree">
      {stages.map((st, i) => (
        <div key={i} className="stage">
          {stages.length > 1 || onStageAction ? (
            <div className="stage-head">
              第 {i + 1} 段
              {onStageAction ? (
                <>
                  <span className="stage-next">→ 跑完</span>
                  <span className="stage-next-select">
                    <DsSelect
                      size="compact"
                      aria-label={`第 ${i + 1} 段跑完后的去向`}
                      value={
                        st.next === 'advance'
                          ? 'advance'
                          : typeof st.next === 'number'
                            ? String(st.next)
                            : ''
                      }
                      options={[
                        { value: '', label: '停在本段' },
                        { value: 'advance', label: '推进下一段' },
                        ...stages.map((_, stageIndex) => ({
                          value: String(stageIndex),
                          label: `回第 ${stageIndex + 1} 段`,
                        })),
                      ]}
                      onValueChange={(value) =>
                        onStageAction(i, {
                          kind: 'next',
                          next:
                            value === ''
                              ? undefined
                              : value === 'advance'
                                ? 'advance'
                                : Number(value),
                        })
                      }
                      title="本段跑完后的去向（多段 = 原版“再按一次继续下一段”；宝箱防重两段）"
                    />
                  </span>
                  <span className="spacer" />
                  <DsButton
                    title="在本段之后插入新段"
                    onClick={() => onStageAction(i, { kind: 'addAfter' })}
                    size="compact"
                    variant="secondary"
                  >
                    ＋段
                  </DsButton>
                  {stages.length > 1 ? (
                    <DsButton
                      title="删除本段(指向它的跳转自动清除;可撤销)"
                      onClick={() => onStageAction(i, { kind: 'remove' })}
                      size="compact"
                      variant="secondary"
                    >
                      🗑段
                    </DsButton>
                  ) : null}
                </>
              ) : (
                <span className="stage-next">
                  {st.next === 'advance'
                    ? '→ 跑完推进下一段'
                    : typeof st.next === 'number'
                      ? `→ 跑完回第 ${st.next + 1} 段`
                      : '→ 跑完停在本段'}
                </span>
              )}
            </div>
          ) : null}
          {showSceneEntry ? (
            <SceneEntrySections
              stage={st}
              stageIndex={i}
              ctx={ctx}
              onChange={onSceneEntryChange ? (entry) => onSceneEntryChange(i, entry) : undefined}
            />
          ) : null}
          {showSceneEntry ? (
            <details className="scene-entry-section post" open>
              <summary>
                <span>呈现后脚本</span>
                <span>{st.body.length} 条</span>
              </summary>
              <div className="scene-entry-section-body">{renderBody(st, i)}</div>
            </details>
          ) : (
            renderBody(st, i)
          )}
        </div>
      ))}
    </div>
  )
}
