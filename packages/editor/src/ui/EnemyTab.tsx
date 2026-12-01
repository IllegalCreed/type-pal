/** 同一工作台只写当前敌人。阵容由敌队工作台持有，试打由宿主启动。 */
import type {
  AiRule,
  AssetCatalogV1,
  AssetId,
  AuthorEnemyDef,
  BattleSpriteDef,
  EnemyDef,
  EnemySounds,
  EnemyTeamDef,
  ItemData,
  Locale,
  SkillData,
} from '@type-pal/content'
import { lookupText } from '@type-pal/content'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  AddEnemyCommand,
  BattleDataInUseError,
  CompositeCommand,
  DeleteEnemyCommand,
  UpdateEnemyCommand,
  UpdateLocaleCommand,
} from '../core/commands.js'
import type { EditSession } from '../core/edit-session.js'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import {
  findEditableEnemyDefeatedItemReward,
  replaceEditableEnemyDefeatedItemReward,
} from '../core/enemy-defeated-item-reward.js'
import type { ProjectReferenceEdge, ProjectReferenceIndex } from '../core/project-reference.js'
import type { CurrentProjectReferenceIndexProvider } from '../core/project-reference-adapters.js'
import {
  DsButton,
  DsCheckbox,
  DsDraftNumberField,
  DsDraftTextInput,
  DsField,
  DsSelect,
  DsTag,
} from './design-system/controls.js'
import {
  DsCatalogControls,
  DsCatalogRow,
  DsCatalogWorkspace,
  DsInspectorHost,
  DsInspectorSection,
  DsInspectorTabs,
  DsNumberFieldGrid,
  DsObjectHero,
  DsObjectWorkspace,
  DsObjectWorkspaceContent,
  DsReferenceList,
  DsReferencePanel,
  DsReferenceRow,
  DsSequenceIndex,
  DsWorkbenchSection,
} from './design-system/index.js'
import { DsDialog } from './design-system/overlays.js'
import {
  DsReorderCollection,
  type DsReorderIntent,
  DsReorderItem,
  reorderDsItems,
  sameDsSerializableValue,
  useDsReorderKeys,
} from './design-system/reorder.js'
import { EnemyAiRuleRow, enemyAiRuleLabel } from './EnemyAiRuleRow.js'
import { EnemyAnimPreview } from './EnemyAnimPreview.js'
import {
  EnemyBattleSpriteThumbnail,
  EnemyBattleSpriteThumbnailCache,
} from './EnemyBattleSpriteThumbnail.js'
import {
  createEnemyDefeatedPresentationContext,
  type EnemyDefeatedEventNode,
  presentEnemyDefeatedEvents,
} from './enemy-defeated-events.js'
import { SoundPicker } from './SoundPicker.js'

type NumericEnemyStatKey =
  | 'health'
  | 'level'
  | 'attackStrength'
  | 'magicStrength'
  | 'defense'
  | 'dexterity'
  | 'fleeRate'
  | 'physicalResistance'
  | 'exp'
  | 'cash'
  | 'collectValue'

type AuthorEnemyDefeatedCommands = NonNullable<AuthorEnemyDef['onDefeated']>

const ENEMY_STAT_GROUPS: readonly {
  id: string
  label: string
  fields: readonly { key: NumericEnemyStatKey; label: string }[]
}[] = [
  {
    id: 'combat',
    label: '战斗能力',
    fields: [
      { key: 'health', label: 'HP' },
      { key: 'level', label: '等级' },
      { key: 'attackStrength', label: '武术' },
      { key: 'magicStrength', label: '灵力' },
      { key: 'defense', label: '防御' },
      { key: 'dexterity', label: '身法' },
      { key: 'fleeRate', label: '吉运（难逃）' },
      { key: 'physicalResistance', label: '物抗' },
    ],
  },
  {
    id: 'rewards',
    label: '战后结算',
    fields: [
      { key: 'exp', label: '经验' },
      { key: 'cash', label: '金钱' },
    ],
  },
  {
    id: 'capture',
    label: '灵葫咒收服',
    fields: [{ key: 'collectValue', label: '收服获得灵葫值' }],
  },
]

const ENEMY_SOUND_GROUPS: readonly {
  id: string
  label: string
  fields: readonly {
    key: Exclude<keyof EnemySounds, 'suppressMagicEffectSound'>
    label: string
  }[]
}[] = [
  {
    id: 'actions',
    label: '动作声音',
    fields: [
      { key: 'attack', label: '普攻' },
      { key: 'action', label: '行动' },
      { key: 'magic', label: '施法' },
    ],
  },
  {
    id: 'states',
    label: '状态声音',
    fields: [
      { key: 'death', label: '死亡' },
      { key: 'call', label: '呼叫' },
    ],
  },
]

/** 新建敌人的 c 前缀将作者 ID 和 PAL 原位编号分开。 */
function newEnemy(id: string, battleSprite: string): EnemyDef {
  return {
    id,
    name: `name.${id}`,
    battleSprite,
    yPosOffset: 0,
    stats: {
      health: 50,
      level: 1,
      exp: 5,
      cash: 5,
      attackStrength: 20,
      magicStrength: 10,
      defense: 10,
      dexterity: 10,
      fleeRate: 10,
      physicalResistance: 0,
      poisonResistance: 0,
      elemResistance: { wind: 0, thunder: 0, water: 0, fire: 0, earth: 0 },
      dualMove: false,
      collectValue: 0,
    },
    ai: { resistanceToSorcery: 5 },
    sounds: {},
  }
}

function integerInRange(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

function EnemyDefeatedEventTree(props: {
  nodes: readonly EnemyDefeatedEventNode[]
  level?: number
}) {
  const level = props.level ?? 1
  if (!props.nodes.length) return <p className="enemy-defeated-event-tree__empty">没有事件。</p>
  return (
    <ol
      className="enemy-defeated-event-tree"
      aria-label={level === 1 ? '击败后事件执行顺序' : undefined}
    >
      {props.nodes.map((node, index) => {
        const row = (
          <span className="enemy-defeated-event-tree__row">
            <DsSequenceIndex value={index + 1} accessibleLabel={`第 ${index + 1} 步`} />
            <span className="enemy-defeated-event-tree__copy">
              <span className="enemy-defeated-event-tree__label">{node.label}</span>
              {node.detail ? (
                <span className="enemy-defeated-event-tree__detail">{node.detail}</span>
              ) : null}
            </span>
            {node.invalid ? <DsTag tone="danger">引用异常</DsTag> : null}
          </span>
        )
        return (
          <li
            className="enemy-defeated-event-tree__item"
            data-event-kind={node.kind}
            data-invalid={node.invalid || undefined}
            key={node.path}
          >
            {node.arms ? (
              <details className="enemy-defeated-event-tree__branch" open>
                {/* biome-ignore lint/a11y/noStaticElementInteractions: native summary is keyboard-interactive; preserve Enter/Space toggling in browsers and jsdom. */}
                <summary
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' && event.key !== ' ') return
                    event.preventDefault()
                    const details = event.currentTarget.parentElement
                    if (details instanceof HTMLDetailsElement) details.open = !details.open
                  }}
                >
                  {row}
                </summary>
                {node.arms.map((arm) => (
                  <section
                    className="enemy-defeated-event-tree__arm"
                    aria-label={arm.label}
                    key={arm.path}
                  >
                    <h3>{arm.label}</h3>
                    <EnemyDefeatedEventTree nodes={arm.nodes} level={level + 1} />
                  </section>
                ))}
              </details>
            ) : (
              row
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function EnemyTab(props: {
  enemies: EnemyDef[]
  enemyTeams: EnemyTeamDef[]
  skills: SkillData[]
  items: readonly ItemData[]
  locale: Locale
  session: EditSession
  assetCatalog: AssetCatalogV1
  assetReader: EditorAssetReader
  battleSprites: readonly BattleSpriteDef[]
  onOpenSound?: (id: string) => void
  /** 资产根(外观预览加载战斗精灵;缺省不渲预览)。 */
  assetBase?: import('@type-pal/reforge').AssetBase
  /** 宿主为当前敌人准备单敌试打。 */
  onTrial?: (enemyId: string) => void
  onOpenBattleSprite?: (id: string) => void
  focusObjectId?: string
  onObjectFocus?: (id: string | undefined) => void
  onStatusNotice?: (notice: { kind: 'info' | 'error'; message: string } | undefined) => void
  referenceIndex?: ProjectReferenceIndex
  referenceStatus: EditorDerivedStatus
  getCurrentReferenceIndex: CurrentProjectReferenceIndexProvider
  onOpenReference?: (reference: ProjectReferenceEdge) => void
  onOpenEnemyTeam?: (id: string) => void
}) {
  const {
    enemies,
    enemyTeams,
    skills,
    items,
    locale,
    session,
    assetCatalog,
    assetReader,
    battleSprites,
    onOpenSound,
    assetBase,
    onOpenBattleSprite,
    focusObjectId,
    onObjectFocus,
    onStatusNotice,
    referenceIndex,
    referenceStatus,
    getCurrentReferenceIndex,
    onOpenReference,
    onOpenEnemyTeam,
  } = props
  const [filter, setFilter] = useState('')
  const [selId, setSelId] = useState(enemies[0]?.id ?? '')
  const [inspectorTab, setInspectorTab] = useState('teams')
  const [defeatedViewerOpen, setDefeatedViewerOpen] = useState(false)
  const fieldPrefix = useId()
  const appliedFocusObjectId = useRef<string | undefined>(undefined)
  const defeatedViewerTriggerRef = useRef<HTMLButtonElement>(null)
  // biome-ignore lint/correctness/useExhaustiveDependencies: source identity replaces the cache when switching project readers; the factory intentionally starts empty.
  const enemyThumbnailCache = useMemo(
    () => new EnemyBattleSpriteThumbnailCache(),
    [assetBase, assetReader],
  )
  const battleSpritesById = useMemo(
    () => new Map(battleSprites.map((definition) => [definition.id, definition])),
    [battleSprites],
  )

  useEffect(() => {
    return () => enemyThumbnailCache.clear()
  }, [enemyThumbnailCache])

  useEffect(() => {
    if (
      focusObjectId &&
      appliedFocusObjectId.current !== focusObjectId &&
      enemies.some((entry) => entry.id === focusObjectId)
    ) {
      setSelId(focusObjectId)
      appliedFocusObjectId.current = focusObjectId
    }
  }, [enemies, focusObjectId])

  const shown = useMemo(
    () =>
      enemies.filter(
        (e) => !filter || e.id.includes(filter) || lookupText(e.name, locale).includes(filter),
      ),
    [enemies, filter, locale],
  )
  const itemOptions = useMemo(
    () =>
      items.map((item) => ({
        value: item.id,
        label: lookupText(item.name, locale),
        description: item.id,
      })),
    [items, locale],
  )
  const enemy = enemies.find((e) => e.id === selId) ?? shown[0]
  // project-io 保留作者态 enemy tree；EditorState 的 EnemyDef 标注仍是既存类型债。
  const defeatedCommands = enemy?.onDefeated as unknown as AuthorEnemyDefeatedCommands | undefined
  const defeatedContextState = session.getState()
  const defeatedPresentationContext = useMemo(() => {
    return createEnemyDefeatedPresentationContext({
      items,
      locale,
      assetCatalog,
      worldVariables: defeatedContextState.worldVariables ?? {},
      actors: defeatedContextState.actors,
      scenes: defeatedContextState.scenes,
    })
  }, [
    assetCatalog,
    defeatedContextState.actors,
    defeatedContextState.scenes,
    defeatedContextState.worldVariables,
    items,
    locale,
  ])
  const enemyBattleSprite = enemy ? battleSpritesById.get(enemy.battleSprite) : undefined
  const enemyBattleSpriteRecord = enemyBattleSprite
    ? assetCatalog.assets[enemyBattleSprite.asset]
    : undefined
  const references = enemy
    ? (() => {
        const target = { kind: 'enemy', id: enemy.id } as const
        return (
          referenceIndex?.deletionImpact(target, referenceIndex.deletionScopeFor([target]))
            .blockers ?? []
        )
      })()
    : []
  const referenceReady = referenceStatus === 'current' && referenceIndex !== undefined
  const effectiveReferenceStatus =
    referenceStatus === 'current' && !referenceIndex ? 'failed' : referenceStatus
  const referencePanelState =
    effectiveReferenceStatus === 'current'
      ? references.length
        ? 'ready'
        : 'empty'
      : effectiveReferenceStatus === 'checking'
        ? 'loading'
        : effectiveReferenceStatus === 'stale'
          ? 'partial'
          : 'error'
  const nameOf = (e: EnemyDef): string => lookupText(e.name, locale)
  const teamsOfSel = useMemo(
    () => (enemy ? enemyTeams.filter((t) => t.slots.includes(enemy.id)) : []),
    [enemyTeams, enemy],
  )
  const defeatedReward = findEditableEnemyDefeatedItemReward(defeatedCommands)
  const defeatedPresentation = presentEnemyDefeatedEvents(
    defeatedCommands,
    defeatedPresentationContext,
  )
  const hasUneditableDefeatedEvents = !!defeatedCommands?.length && !defeatedReward
  const stealMode = !enemy?.steal
    ? 'none'
    : enemy.steal.itemId === '' || enemy.steal.itemId === '0'
      ? 'money'
      : 'item'

  // biome-ignore lint/correctness/useExhaustiveDependencies: selecting another enemy closes the previous enemy's viewer even though the reset value is constant.
  useEffect(() => {
    setDefeatedViewerOpen(false)
  }, [enemy?.id])

  const patchStats = (k: keyof EnemyDef['stats'], v: number | boolean): void => {
    if (!enemy) return
    session.dispatch(new UpdateEnemyCommand(enemy.id, { stats: { ...enemy.stats, [k]: v } }))
  }
  const setRules = (rules: AiRule[]): void => {
    if (!enemy) return
    session.dispatch(
      new UpdateEnemyCommand(enemy.id, {
        ai: { ...enemy.ai, rules: rules.length ? rules : undefined },
      }),
    )
  }
  const setSound = (key: keyof EnemySounds, value: AssetId | boolean | undefined): void => {
    if (!enemy) return
    const sounds = { ...enemy.sounds, [key]: value }
    if (value === undefined || value === false) delete sounds[key]
    session.dispatch(new UpdateEnemyCommand(enemy.id, { sounds }))
  }
  const setDefeatedReward = (
    next: { itemId: string; count: number; probability: number } | undefined,
  ): void => {
    if (!enemy) return
    const nextCommands = replaceEditableEnemyDefeatedItemReward(
      defeatedCommands,
      defeatedReward,
      next,
    )
    if (sameDsSerializableValue(defeatedCommands ?? [], nextCommands ?? [])) return
    session.dispatch(
      new UpdateEnemyCommand(enemy.id, {
        onDefeated: nextCommands as unknown as EnemyDef['onDefeated'],
      }),
    )
  }

  const addEnemy = (): void => {
    const defaultBattleSprite = battleSprites.find((entry) => entry.profile.kind === 'enemy')?.id
    if (!defaultBattleSprite) return
    let n = 1
    while (enemies.some((e) => e.id === `enemy-c${n}`)) n++
    const id = `enemy-c${n}`
    session.dispatch(
      new CompositeCommand('新建敌人', [
        new AddEnemyCommand(newEnemy(id, defaultBattleSprite)),
        new UpdateLocaleCommand(`name.${id}`, `新敌人 ${n}`),
      ]),
    )
    setSelId(id)
    onObjectFocus?.(id)
  }
  const removeEnemy = (): void => {
    if (!enemy) return
    if (!referenceReady) {
      onStatusNotice?.({ kind: 'info', message: '正在刷新敌人引用，暂不允许删除。' })
      return
    }
    if (references.length) {
      onStatusNotice?.({
        kind: 'error',
        message: `仍有 ${references.length} 处引用，请先从右侧处理。`,
      })
      return
    }
    if (!window.confirm(`删除敌人 ${nameOf(enemy)}(${enemy.id})？此操作可以撤销。`)) return
    const index = enemies.findIndex((entry) => entry.id === enemy.id)
    const next = enemies[index + 1] ?? enemies[index - 1]
    try {
      const changed = session.dispatch(new DeleteEnemyCommand(enemy.id, getCurrentReferenceIndex))
      if (!changed) {
        onStatusNotice?.({ kind: 'error', message: '敌人已变化，未执行删除。' })
        return
      }
      setSelId(next?.id ?? '')
      onObjectFocus?.(next?.id)
      onStatusNotice?.(undefined)
    } catch (error) {
      onStatusNotice?.({
        kind: 'error',
        message:
          error instanceof BattleDataInUseError
            ? `仍有 ${error.references.length} 处引用，无法删除。`
            : `无法检查当前敌人引用：${error instanceof Error ? error.message : String(error)}`,
      })
    }
  }

  const rules = enemy?.ai.rules ?? []
  const ruleReorderKeys = useDsReorderKeys(rules)
  const reorderRules = (intent: DsReorderIntent): boolean => {
    const next = reorderDsItems(rules, intent, 'insert', sameDsSerializableValue)
    if (next === rules) return false
    ruleReorderKeys.move(intent)
    setRules([...next])
    return true
  }
  return (
    <>
      {/* 左:标签栏 + 敌人列表 */}
      <DsCatalogWorkspace
        label="敌人目录"
        className="outliner data-outliner"
        header={
          <DsCatalogControls
            title="敌人"
            count={enemies.length}
            unit="个"
            actions={[
              {
                id: 'create-enemy',
                label: battleSprites.some((entry) => entry.profile.kind === 'enemy')
                  ? '新建敌人'
                  : '请先在战斗精灵库创建 enemy 定义',
                icon: 'add',
                disabled: !battleSprites.some((entry) => entry.profile.kind === 'enemy'),
                onClick: addEnemy,
              },
            ]}
            search={{
              'aria-label': '过滤敌人',
              placeholder: '过滤 id/名…',
              value: filter,
              onChange: (event) => setFilter(event.target.value),
            }}
          />
        }
      >
        {shown.map((e) => {
          const definition = battleSpritesById.get(e.battleSprite)
          const record = definition ? assetCatalog.assets[definition.asset] : undefined
          return (
            <DsCatalogRow
              className="enemy-catalog-row"
              key={e.id}
              selected={e.id === enemy?.id}
              leading={
                <EnemyBattleSpriteThumbnail
                  definition={definition}
                  assetBase={assetBase}
                  assetReader={assetReader}
                  revision={record?.kind === 'battle-sprite' ? record.sha256 : undefined}
                  cache={enemyThumbnailCache}
                />
              }
              title={nameOf(e)}
              meta={e.id}
              trailing={
                <span className="enemy-catalog-tags">
                  <DsTag tone={e.stats.collectValue > 0 ? 'accent' : 'neutral'}>
                    收服 +{e.stats.collectValue} 灵葫值
                  </DsTag>
                </span>
              }
              onClick={() => {
                setSelId(e.id)
                onObjectFocus?.(e.id)
              }}
            />
          )
        })}
      </DsCatalogWorkspace>

      {/* 中:敌人编辑 */}
      <DsObjectWorkspace
        as="div"
        label="敌人工作区"
        className="center canvas-wrap data-body"
        contentMode="manual"
      >
        {enemy ? (
          <>
            <DsObjectHero
              media={
                <EnemyBattleSpriteThumbnail
                  definition={enemyBattleSprite}
                  assetBase={assetBase}
                  assetReader={assetReader}
                  revision={
                    enemyBattleSpriteRecord?.kind === 'battle-sprite'
                      ? enemyBattleSpriteRecord.sha256
                      : undefined
                  }
                  cache={enemyThumbnailCache}
                  placement="hero"
                />
              }
              eyebrow="敌人"
              title={nameOf(enemy)}
              objectId={enemy.id}
              summary="统一管理战斗数值、灵葫咒收服奖励、行动规则、视觉音效、物品交互与敌队试打。"
              meta={
                <span className="enemy-hero-meta">
                  <DsTag tone={enemy.stats.collectValue > 0 ? 'accent' : 'neutral'}>
                    收服 +{enemy.stats.collectValue} 灵葫值
                  </DsTag>
                  <DsTag tone="neutral">{enemy.ai.rules?.length ?? 0} 条 AI 规则</DsTag>
                </span>
              }
              actions={
                <>
                  <DsButton
                    variant="secondary"
                    disabled={!props.onTrial}
                    onClick={() => props.onTrial?.(enemy.id)}
                    title="以当前敌人组成单敌编队，进入独立试打"
                  >
                    试打
                  </DsButton>
                  <DsButton
                    variant="danger"
                    icon="delete"
                    disabled={!referenceReady || references.length > 0}
                    title={
                      !referenceReady
                        ? '正在刷新敌人引用，暂不允许删除'
                        : references.length
                          ? `仍有 ${references.length} 处引用，请先从右侧处理`
                          : '删除敌人'
                    }
                    onClick={removeEnemy}
                  >
                    删除敌人
                  </DsButton>
                </>
              }
            />
            <DsObjectWorkspaceContent className="et-scroll battle-data-form">
              <DsWorkbenchSection title="基础" description="配置敌人的显示名称与每回合行动次数。">
                <div className="form-grid">
                  <DsField label="名字">
                    {({ id }) => (
                      <DsDraftTextInput
                        id={id}
                        draftKey={`enemy:${enemy.id}:name`}
                        syncToken={session.getHistoryVersion()}
                        value={nameOf(enemy)}
                        onCommit={(value) =>
                          session.dispatch(new UpdateLocaleCommand(enemy.name, value))
                        }
                      />
                    )}
                  </DsField>
                  <DsCheckbox
                    label="二动（一回合行动两次）"
                    checked={enemy.stats.dualMove}
                    onChange={(e) => patchStats('dualMove', e.target.checked)}
                  />
                </div>
              </DsWorkbenchSection>
              {assetBase ? (
                <DsWorkbenchSection
                  title="外观与战斗精灵"
                  description="选择敌方战斗精灵并配置待机、施法和攻击帧。"
                >
                  <EnemyAnimPreview
                    enemy={enemy}
                    definitions={battleSprites}
                    assetBase={assetBase}
                    assetReader={assetReader}
                    session={session}
                    referenceIndex={referenceIndex}
                    referenceStatus={referenceStatus}
                    getCurrentReferenceIndex={getCurrentReferenceIndex}
                    onOpenDefinition={onOpenBattleSprite}
                  />
                </DsWorkbenchSection>
              ) : null}
              <DsWorkbenchSection
                title="数值"
                description="分别配置战斗能力、常规战后结算与灵葫咒成功收服后的实际灵葫值。"
              >
                <div className="enemy-stat-layout">
                  {ENEMY_STAT_GROUPS.map((group) => (
                    <fieldset
                      className="enemy-stat-group"
                      data-enemy-stat-group={group.id}
                      key={group.id}
                    >
                      <legend>{group.label}</legend>
                      <DsNumberFieldGrid className="enemy-stat-grid">
                        {group.fields.map(({ key, label }) => {
                          const id = `${fieldPrefix}-stat-${key}`
                          return (
                            <DsDraftNumberField
                              id={id}
                              key={key}
                              label={label}
                              name={`enemy.${enemy.id}.stats.${key}`}
                              autoComplete="off"
                              monospace
                              draftKey={`enemy:${enemy.id}:stats.${key}`}
                              syncToken={session.getHistoryVersion()}
                              value={enemy.stats[key]}
                              min={key === 'collectValue' ? 0 : undefined}
                              help={
                                key === 'collectValue'
                                  ? '灵葫咒成功收服该敌人时，实际增加到全局灵葫值；0 表示不增加灵葫值。'
                                  : undefined
                              }
                              integer
                              normalize={(value) =>
                                key === 'collectValue'
                                  ? Math.max(0, Math.floor(value))
                                  : Math.floor(value)
                              }
                              onCommit={(value) => value !== undefined && patchStats(key, value)}
                            />
                          )
                        })}
                      </DsNumberFieldGrid>
                    </fieldset>
                  ))}
                </div>
              </DsWorkbenchSection>
              <DsWorkbenchSection
                title="战斗音效"
                description="配置动作声音、状态声音及施法音优先策略。"
              >
                <div className="enemy-sound-layout">
                  {ENEMY_SOUND_GROUPS.map((group) => (
                    <fieldset
                      className="enemy-sound-group"
                      data-enemy-sound-group={group.id}
                      key={group.id}
                    >
                      <legend>{group.label}</legend>
                      <div className="enemy-sound-grid">
                        {group.fields.map(({ key, label }) => {
                          const id = `${fieldPrefix}-sound-${key}`
                          return (
                            <DsField id={id} label={label} key={key}>
                              <SoundPicker
                                id={id}
                                value={enemy.sounds[key]}
                                onChange={(value) => setSound(key, value)}
                                catalog={assetCatalog}
                                reader={assetReader}
                                allowUnset
                                ariaLabel={`${label}音效`}
                                onOpenAsset={onOpenSound}
                              />
                            </DsField>
                          )
                        })}
                      </div>
                    </fieldset>
                  ))}
                  <div className="enemy-sound-option">
                    <DsCheckbox
                      checked={enemy.sounds.suppressMagicEffectSound === true}
                      onChange={(event) =>
                        setSound('suppressMagicEffectSound', event.target.checked || undefined)
                      }
                      label="施法音优先"
                    />
                    <p>播放施法音，并抑制本次技能特效音，避免两段音效重叠。</p>
                  </div>
                </div>
              </DsWorkbenchSection>
              <DsWorkbenchSection
                title="AI 规则"
                description="规则从上到下匹配首条命中项；没有命中时执行普攻。"
              >
                <DsReorderCollection
                  adoptionId="enemy/ai-rules"
                  scopeKey={`enemy:${enemy.id}:ai.rules`}
                  entries={rules.map((rule, index) => ({
                    key: ruleReorderKeys.keys[index]!,
                    label: enemyAiRuleLabel(rule),
                  }))}
                  revision={session.getHistoryVersion()}
                  onReorder={reorderRules}
                >
                  <div className="rule-row-list">
                    {rules.map((r, i) => {
                      const reorderKey = ruleReorderKeys.keys[i]!
                      return (
                        <DsReorderItem itemKey={reorderKey} key={reorderKey}>
                          <EnemyAiRuleRow
                            rule={r}
                            reorderKey={reorderKey}
                            draftScope={`enemy:${enemy.id}:ai.${reorderKey}`}
                            syncToken={session.getHistoryVersion()}
                            enemies={enemies}
                            skills={skills}
                            locale={locale}
                            onChange={(nr) => setRules(rules.map((x, j) => (j === i ? nr : x)))}
                            onDelete={() => setRules(rules.filter((_, j) => j !== i))}
                          />
                        </DsReorderItem>
                      )
                    })}
                  </div>
                </DsReorderCollection>
                <DsButton
                  variant="secondary"
                  icon="add"
                  onClick={() => setRules([...rules, { at: 'act', do: { kind: 'attack' } }])}
                >
                  加规则
                </DsButton>
              </DsWorkbenchSection>
              <DsWorkbenchSection
                title="物品交互"
                description="分别配置玩家可偷取的物品，以及敌人普攻附带的物品效果。"
              >
                <div className="enemy-item-layout">
                  <fieldset className="enemy-item-group" data-enemy-item-group="steal">
                    <legend>偷取</legend>
                    <p>明确选择不可偷取、偷取金钱或偷取物品；数量属于敌人预制。</p>
                    <DsField label="偷取内容">
                      {({ id }) => (
                        <DsSelect
                          id={id}
                          value={stealMode}
                          options={[
                            { value: 'none', label: '无' },
                            { value: 'money', label: '金钱' },
                            { value: 'item', label: '物品', disabled: itemOptions.length === 0 },
                          ]}
                          onValueChange={(mode) =>
                            session.dispatch(
                              new UpdateEnemyCommand(enemy.id, {
                                steal:
                                  mode === 'none'
                                    ? undefined
                                    : mode === 'money'
                                      ? { itemId: '0', count: enemy.steal?.count ?? 1 }
                                      : {
                                          itemId: itemOptions[0]?.value ?? '',
                                          count: enemy.steal?.count ?? 1,
                                        },
                              }),
                            )
                          }
                        />
                      )}
                    </DsField>
                    {enemy.steal ? (
                      <div className="enemy-item-fields">
                        {stealMode === 'item' ? (
                          <DsField label="物品">
                            {({ id }) => (
                              <DsSelect
                                id={id}
                                value={enemy.steal?.itemId ?? ''}
                                options={itemOptions}
                                invalid={!items.some((item) => item.id === enemy.steal?.itemId)}
                                onValueChange={(itemId) =>
                                  session.dispatch(
                                    new UpdateEnemyCommand(enemy.id, {
                                      steal: { ...enemy.steal!, itemId },
                                    }),
                                  )
                                }
                              />
                            )}
                          </DsField>
                        ) : null}
                        <DsDraftNumberField
                          label="数量"
                          name={`enemy.${enemy.id}.steal.count`}
                          min={1}
                          max={999}
                          monospace
                          draftKey={`enemy:${enemy.id}:steal.count`}
                          syncToken={session.getHistoryVersion()}
                          value={enemy.steal?.count ?? 1}
                          integer
                          normalize={(value) => integerInRange(value, 1, 999, 1)}
                          onCommit={(value) =>
                            session.dispatch(
                              new UpdateEnemyCommand(enemy.id, {
                                steal: {
                                  ...enemy.steal!,
                                  count: integerInRange(value ?? 1, 1, 999, 1),
                                },
                              }),
                            )
                          }
                        />
                      </div>
                    ) : null}
                  </fieldset>
                  <fieldset className="enemy-item-group" data-enemy-item-group="attack-effect">
                    <legend>普攻附带物品效果</legend>
                    <p>普攻命中时按物品效果结算；触发率沿用原版 1–10 判定。</p>
                    <DsCheckbox
                      label="启用附带效果"
                      checked={!!enemy.attackEquivItem}
                      disabled={!enemy.attackEquivItem && itemOptions.length === 0}
                      title={itemOptions.length ? undefined : '项目中没有可选物品'}
                      onChange={(event) =>
                        session.dispatch(
                          new UpdateEnemyCommand(enemy.id, {
                            attackEquivItem: event.target.checked
                              ? { itemId: itemOptions[0]?.value ?? '', rate: 1 }
                              : undefined,
                          }),
                        )
                      }
                    />
                    {enemy.attackEquivItem ? (
                      <div className="enemy-item-fields">
                        <DsField label="物品效果">
                          {({ id }) => (
                            <DsSelect
                              id={id}
                              value={enemy.attackEquivItem?.itemId ?? ''}
                              options={itemOptions}
                              invalid={
                                !items.some((item) => item.id === enemy.attackEquivItem?.itemId)
                              }
                              onValueChange={(itemId) =>
                                session.dispatch(
                                  new UpdateEnemyCommand(enemy.id, {
                                    attackEquivItem: { ...enemy.attackEquivItem!, itemId },
                                  }),
                                )
                              }
                            />
                          )}
                        </DsField>
                        <DsDraftNumberField
                          label="触发率（1–10）"
                          name={`enemy.${enemy.id}.attackEquivItem.rate`}
                          min={1}
                          max={10}
                          monospace
                          draftKey={`enemy:${enemy.id}:attackEquivItem.rate`}
                          syncToken={session.getHistoryVersion()}
                          value={enemy.attackEquivItem?.rate ?? 1}
                          integer
                          normalize={(value) => integerInRange(value, 1, 10, 1)}
                          onCommit={(value) =>
                            session.dispatch(
                              new UpdateEnemyCommand(enemy.id, {
                                attackEquivItem: {
                                  ...enemy.attackEquivItem!,
                                  rate: integerInRange(value ?? 1, 1, 10, 1),
                                },
                              }),
                            )
                          }
                        />
                      </div>
                    ) : null}
                  </fieldset>
                </div>
              </DsWorkbenchSection>
              <DsWorkbenchSection
                title="击败后事件"
                description="每个终局敌槽会独立执行一次；经验、金钱在“战后结算”，灵葫值只在灵葫咒成功收服时增加。"
                actions={
                  <DsButton
                    ref={defeatedViewerTriggerRef}
                    size="compact"
                    variant="secondary"
                    aria-haspopup="dialog"
                    aria-expanded={defeatedViewerOpen}
                    onClick={() => setDefeatedViewerOpen(true)}
                  >
                    查看完整事件
                  </DsButton>
                }
              >
                <p className="enemy-defeated-summary">{defeatedPresentation.compactSummary}</p>
                <DsCheckbox
                  label="击败后发放物品"
                  checked={!!defeatedReward}
                  disabled={
                    hasUneditableDefeatedEvents || (!defeatedReward && itemOptions.length === 0)
                  }
                  title={
                    hasUneditableDefeatedEvents
                      ? '当前事件不符合安全奖励模式；可查看，但不会猜测改写。'
                      : itemOptions.length
                        ? undefined
                        : '项目中没有可选物品'
                  }
                  onChange={(event) =>
                    setDefeatedReward(
                      event.target.checked
                        ? { itemId: itemOptions[0]?.value ?? '', count: 1, probability: 100 }
                        : undefined,
                    )
                  }
                />
                {defeatedReward ? (
                  <div className="enemy-reward-grid">
                    <DsField label="奖励物品">
                      {({ id }) => (
                        <DsSelect
                          id={id}
                          value={defeatedReward.itemId}
                          options={itemOptions}
                          invalid={!items.some((item) => item.id === defeatedReward.itemId)}
                          onValueChange={(itemId) =>
                            setDefeatedReward({ ...defeatedReward, itemId })
                          }
                        />
                      )}
                    </DsField>
                    <DsDraftNumberField
                      label="数量"
                      name={`enemy.${enemy.id}.onDefeated.count`}
                      min={1}
                      max={999}
                      monospace
                      draftKey={`enemy:${enemy.id}:onDefeated.count`}
                      syncToken={session.getHistoryVersion()}
                      value={defeatedReward.count}
                      integer
                      normalize={(value) => integerInRange(value, 1, 999, 1)}
                      onCommit={(value) =>
                        setDefeatedReward({
                          ...defeatedReward,
                          count: integerInRange(value ?? 1, 1, 999, 1),
                        })
                      }
                    />
                    <DsDraftNumberField
                      label="获得概率（%）"
                      help="100 表示必定获得；较低数值会保留原版的失败跳过逻辑。"
                      name={`enemy.${enemy.id}.onDefeated.probability`}
                      min={0}
                      max={100}
                      monospace
                      draftKey={`enemy:${enemy.id}:onDefeated.probability`}
                      syncToken={session.getHistoryVersion()}
                      value={defeatedReward.probability}
                      integer
                      normalize={(value) => integerInRange(value, 0, 100, 100)}
                      onCommit={(value) =>
                        setDefeatedReward({
                          ...defeatedReward,
                          probability: integerInRange(value ?? 100, 0, 100, 100),
                        })
                      }
                    />
                  </div>
                ) : (
                  <p className="enemy-reward-empty">
                    {hasUneditableDefeatedEvents
                      ? '当前事件不符合安全奖励模式；完整内容保持只读，不会被奖励表单猜测改写。'
                      : '当前敌人没有额外物品奖励。'}
                  </p>
                )}
              </DsWorkbenchSection>
            </DsObjectWorkspaceContent>
          </>
        ) : (
          <div className="insp-empty ds-empty-state--roomy">无敌人;点 ＋ 新建。</div>
        )}
      </DsObjectWorkspace>

      {enemy && defeatedViewerOpen ? (
        <DsDialog
          open
          title={`${nameOf(enemy)} · 击败后事件`}
          description="按战斗胜利后的实际执行顺序展示；分支会在当前敌槽内决定后续事件。"
          className="enemy-defeated-events-dialog"
          fallbackFocusRef={defeatedViewerTriggerRef}
          footer={
            <DsButton variant="secondary" onClick={() => setDefeatedViewerOpen(false)}>
              关闭
            </DsButton>
          }
          onClose={() => setDefeatedViewerOpen(false)}
        >
          <section
            className="enemy-defeated-events-viewer"
            aria-label="击败后事件内容"
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return
              event.preventDefault()
              setDefeatedViewerOpen(false)
            }}
          >
            <div className="enemy-defeated-events-viewer__status">
              <DsTag tone="neutral">仅查看</DsTag>
              <span>修改奖励字段后，本视图会直接从当前敌人事件重新生成。</span>
            </div>
            <EnemyDefeatedEventTree nodes={defeatedPresentation.nodes} />
          </section>
        </DsDialog>
      ) : null}

      {/* 右:敌队 / 引用 / 说明 */}
      <DsInspectorHost className="inspector inspector--tabbed">
        <div className="insp-head">
          <div className="what">敌人</div>
          <div className="who">{enemy ? nameOf(enemy) : '—'}</div>
        </div>
        <DsInspectorTabs
          id={`${fieldPrefix}-enemy-inspector`}
          label="敌人属性分区"
          activeId={inspectorTab}
          onChange={setInspectorTab}
          items={[
            {
              id: 'teams',
              label: '敌队',
              panel: (
                <DsInspectorSection title="所在敌队">
                  <p className="hint">敌队成员统一在“战斗 / 敌队”工作台编辑，避免两处阵容权威。</p>
                  {teamsOfSel.length === 0 ? <p className="hint">当前敌人不在任何敌队。</p> : null}
                  {teamsOfSel.map((candidate) => (
                    <div key={candidate.id} className="et-team-row">
                      <DsButton
                        size="compact"
                        variant="secondary"
                        icon="open"
                        onClick={() => onOpenEnemyTeam?.(candidate.id)}
                      >
                        {candidate.id}
                      </DsButton>
                      <span className="hint2">{candidate.slots.filter(Boolean).length} 名成员</span>
                    </div>
                  ))}
                </DsInspectorSection>
              ),
            },
            {
              id: 'references',
              label: '引用',
              count: referenceReady ? references.length : undefined,
              panel: (
                <DsInspectorSection
                  title="引用"
                  description="敌队槽位、其他敌人的变身或召唤目标都会阻断删除。"
                >
                  <DsReferencePanel
                    state={referencePanelState}
                    count={
                      referenceReady
                        ? { kind: 'exact', value: references.length }
                        : { kind: 'unknown' }
                    }
                    impact={{
                      kind: 'blocking',
                      description: referenceReady
                        ? references.length
                          ? '解除敌队槽位、变身或召唤目标中的引用后才能删除。'
                          : '当前敌人可以安全删除。'
                        : '引用结果尚非当前版本；刷新完成前删除已禁用。',
                    }}
                  >
                    {references.length ? (
                      <DsReferenceList>
                        {references.map((reference) => (
                          <DsReferenceRow
                            key={reference.id}
                            title={reference.source.label}
                            detail={reference.detail}
                            path={reference.where}
                            action={
                              reference.locator.kind !== 'unavailable' && onOpenReference
                                ? {
                                    label: '打开',
                                    onActivate: () => onOpenReference(reference),
                                  }
                                : undefined
                            }
                            status={
                              reference.locator.kind !== 'unavailable' && onOpenReference
                                ? undefined
                                : {
                                    label: '暂不可定位',
                                    reason:
                                      reference.locator.kind === 'unavailable'
                                        ? reference.locator.reason
                                        : '当前没有可编辑的精确位置。',
                                    tone: 'warning',
                                  }
                            }
                          />
                        ))}
                      </DsReferenceList>
                    ) : null}
                  </DsReferencePanel>
                </DsInspectorSection>
              ),
            },
            {
              id: 'help',
              label: '说明',
              panel: (
                <DsInspectorSection title="从头造新敌人">
                  <p className="hint">
                    ＋ 新建 → 改名/数值 → 配 AI 规则(变身/施法/集火都在下拉里)→ 建敌队 → **💾 保存**
                    → ⚔ 试打(试打读磁盘项目;需 reforge dev:pal 在跑,见
                    docs/engineering/guides/dev-servers.md)。
                  </p>
                </DsInspectorSection>
              ),
            },
          ]}
        />
      </DsInspectorHost>
    </>
  )
}
