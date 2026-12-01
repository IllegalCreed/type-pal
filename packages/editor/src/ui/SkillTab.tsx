/** 效果列表保持作者顺序。技能试放由宿主创建独立战斗会话。 */

import type {
  AssetCatalogV1,
  BattleSpriteDef,
  ItemData,
  SkillData,
  SkillEffect,
  SkillExecutionOverride,
  StatusId,
} from '@type-pal/content'
import { ENEMY_RUNTIME_SKILL_EFFECT_KINDS } from '@type-pal/content'
import type { AssetBase } from '@type-pal/reforge'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import {
  AddSkillCommand,
  BattleDataInUseError,
  DeleteSkillCommand,
  UpdateSkillCommand,
} from '../core/commands.js'
import type { EditSession } from '../core/edit-session.js'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { EditorDerivedStatus } from '../core/editor-derived-contract.js'
import type { ProjectReferenceEdge, ProjectReferenceIndex } from '../core/project-reference.js'
import type { CurrentProjectReferenceIndexProvider } from '../core/project-reference-adapters.js'
import { BattleSpriteInlinePreview } from './BattleSpriteInlinePreview.js'
import { BattleSpritePicker } from './BattleSpritePicker.js'
import {
  DsButton,
  DsCheckbox,
  DsDraftNumberField,
  DsDraftNumberInput,
  DsDraftTextAreaField,
  DsDraftTextField,
  DsDraftTextInput,
  DsField,
  DsIconButton,
  DsSelect,
  DsSelectField,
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
  DsWorkbenchSection,
} from './design-system/index.js'
import {
  DsReorderCollection,
  type DsReorderIntent,
  reorderDsItems,
  sameDsSerializableValue,
  useDsReorderKeys,
} from './design-system/reorder.js'
import {
  EffectEditorCard,
  EffectEditorChain,
  type EffectEditorPreview,
} from './EffectEditorCard.js'
import { NamedIdPicker } from './NamedIdPicker.js'
import { SkillAnimationEditor } from './SkillAnimationEditor.js'
import { SoundPicker } from './SoundPicker.js'

type SkillInspectorTab = 'references' | 'help'
type SkillStatusNotice = { kind: 'info' | 'error'; message: string } | undefined

const TARGETS: { v: SkillData['target']; label: string }[] = [
  { v: 'oneEnemy', label: '单敌' },
  { v: 'allEnemies', label: '全体敌' },
  { v: 'oneAlly', label: '单队友' },
  { v: 'allAllies', label: '全队' },
  { v: 'self', label: '自身' },
]
const STATUS: { v: StatusId; label: string }[] = [
  { v: 'confused', label: '混乱' },
  { v: 'paralyzed', label: '定身' },
  { v: 'sleep', label: '睡眠' },
  { v: 'silence', label: '沉默' },
  { v: 'puppet', label: '傀儡' },
  { v: 'bravery', label: '神勇' },
  { v: 'protect', label: '护体' },
  { v: 'haste', label: '加速' },
  { v: 'dualAttack', label: '连击' },
]
const ELEMENTS = ['无', '风', '雷', '水', '火', '土', '毒']
const EFFECT_KINDS: { v: SkillEffect['kind']; label: string }[] = [
  { v: 'damage', label: '伤害' },
  { v: 'healHp', label: '回体力' },
  { v: 'healMp', label: '回真气' },
  { v: 'revive', label: '复活' },
  { v: 'applyStatus', label: '上状态' },
  { v: 'removeStatus', label: '解状态' },
  { v: 'applyPoison', label: '下毒' },
  { v: 'curePoison', label: '解毒' },
  { v: 'buffStat', label: '属性增益' },
  { v: 'gate', label: '条件门' },
  { v: 'instantKill', label: '即死' },
  { v: 'resourceDelta', label: '直接增减资源' },
  { v: 'steal', label: '偷窃' },
  { v: 'collectTreasure', label: '收宝' },
  { v: 'summon', label: '召唤' },
  { v: 'trance', label: '变身' },
  { v: 'fleeBattle', label: '脱离战斗' },
  { v: 'moneyDamage', label: '金钱伤害' },
]
const ENEMY_EFFECT_KINDS = new Set<SkillEffect['kind']>(ENEMY_RUNTIME_SKILL_EFFECT_KINDS)

/** kind 切换的缺省效果体。 */
function defaultEffect(
  kind: SkillEffect['kind'],
  battleSprites: readonly BattleSpriteDef[],
): SkillEffect {
  switch (kind) {
    case 'damage':
      return { kind, power: 10, elemental: 0 }
    case 'healHp':
      return { kind, amount: 50 }
    case 'healMp':
      return { kind, amount: 20 }
    case 'revive':
      return { kind, hpPercent: 10 }
    case 'applyStatus':
      return { kind, status: 'sleep', turns: 3 }
    case 'removeStatus':
      return { kind, statuses: [] }
    case 'applyPoison':
      return { kind, poisonId: '' }
    case 'curePoison':
      return { kind }
    case 'buffStat':
      return { kind, stat: 'attack', percent: 50, duration: 'battle' }
    case 'gate':
      return { kind, chance: 50 }
    case 'instantKill':
      return { kind }
    case 'resourceDelta':
      return { kind, resource: 'hp', delta: -1 }
    case 'steal':
      return { kind, rate: 50 }
    case 'collectTreasure':
      return { kind }
    case 'summon':
    case 'trance': {
      const profileKind = kind === 'summon' ? 'summon' : 'player-fighter'
      const definition = battleSprites.find((entry) => entry.profile.kind === profileKind)
      if (!definition) throw new Error(`请先在战斗精灵库创建 ${profileKind} 定义`)
      return { kind, battleSprite: definition.id }
    }
    case 'fleeBattle':
      return { kind }
    case 'moneyDamage':
      return { kind, maxSpend: 5000, num: 2, den: 5, elemental: 0 }
  }
}

function commitEffectKind(
  value: string,
  battleSprites: readonly BattleSpriteDef[],
  updateEffect: (effect: SkillEffect) => void,
  onStatusNotice?: (notice: SkillStatusNotice) => void,
): void {
  const kind = EFFECT_KINDS.find((choice) => choice.v === value)?.v
  if (!kind) return
  try {
    updateEffect(defaultEffect(kind, battleSprites))
    onStatusNotice?.(undefined)
  } catch (reason) {
    onStatusNotice?.({
      kind: 'error',
      message: reason instanceof Error ? reason.message : String(reason),
    })
  }
}

function SkillEffectNumber(props: {
  id?: string
  value: number | undefined
  draftScope: string
  syncToken: number
  onCommit: (value: number | undefined) => void
  placeholder?: string
  width?: number
  ariaLabel?: string
  integer?: boolean
}) {
  return (
    <span className="skill-number-control" style={props.width ? { width: props.width } : undefined}>
      <DsDraftNumberInput
        id={props.id}
        size="compact"
        monospace
        aria-label={props.ariaLabel}
        integer={props.integer}
        validate={
          props.integer
            ? (value) => (Number.isSafeInteger(value) ? undefined : '请输入安全整数。')
            : undefined
        }
        enforceRange={false}
        draftKey={`${props.draftScope}:${props.id ?? props.ariaLabel ?? 'number'}`}
        syncToken={props.syncToken}
        value={props.value}
        allowEmpty
        placeholder={props.placeholder}
        onCommit={props.onCommit}
      />
    </span>
  )
}

function EffectField(props: {
  label: string
  help?: string
  wide?: boolean
  children: (id: string) => ReactNode
}) {
  return (
    <DsField
      label={props.label}
      help={props.help}
      className={props.wide ? 'skill-effect-field skill-effect-field--wide' : 'skill-effect-field'}
    >
      {({ id }) => props.children(id)}
    </DsField>
  )
}

/** 单条效果的分支字段。 */
function SkillEffectFields(props: {
  effect: SkillEffect
  draftScope: string
  syncToken: number
  onChange: (next: SkillEffect) => void
  assetCatalog: AssetCatalogV1
  assetReader: EditorAssetReader
  battleSprites: readonly BattleSpriteDef[]
  onOpenSound?: (id: string) => void
  onOpenBattleSprite?: (id: string) => void
}) {
  const {
    effect,
    draftScope,
    syncToken,
    onChange,
    assetCatalog,
    assetReader,
    battleSprites,
    onOpenSound,
    onOpenBattleSprite,
  } = props
  switch (effect.kind) {
    case 'damage':
      return (
        <>
          <EffectField label="威力">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.power}
                onCommit={(n) => onChange({ ...effect, power: n ?? 0 })}
              />
            )}
          </EffectField>
          <EffectField label="五行">
            {(id) => (
              <DsSelect
                id={id}
                size="compact"
                value={String(effect.elemental)}
                onValueChange={(value) => onChange({ ...effect, elemental: Number(value) })}
                options={ELEMENTS.map((label, index) => ({
                  value: String(index),
                  label,
                }))}
              />
            )}
          </EffectField>
        </>
      )
    case 'resourceDelta':
      return (
        <>
          <EffectField label="资源">
            {(id) => (
              <DsSelect
                id={id}
                size="compact"
                value={effect.resource}
                onValueChange={(resource) =>
                  onChange({ ...effect, resource: resource as 'hp' | 'mp' })
                }
                options={[
                  { value: 'hp', label: '体力' },
                  { value: 'mp', label: '真气' },
                ]}
              />
            )}
          </EffectField>
          <EffectField label="增减">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.delta}
                onCommit={(delta) => onChange({ ...effect, delta: delta ?? 0 })}
              />
            )}
          </EffectField>
        </>
      )
    case 'healHp':
    case 'healMp':
      return (
        <EffectField label="量">
          {(id) => (
            <SkillEffectNumber
              draftScope={draftScope}
              syncToken={syncToken}
              id={id}
              value={effect.amount}
              onCommit={(n) => onChange({ ...effect, amount: n ?? 0 })}
            />
          )}
        </EffectField>
      )
    case 'revive':
      return (
        <EffectField label="回 max%">
          {(id) => (
            <SkillEffectNumber
              draftScope={draftScope}
              syncToken={syncToken}
              id={id}
              value={effect.hpPercent}
              onCommit={(n) => onChange({ ...effect, hpPercent: n ?? 0 })}
            />
          )}
        </EffectField>
      )
    case 'applyStatus':
      return (
        <>
          <EffectField label="状态">
            {(id) => (
              <DsSelect
                id={id}
                size="compact"
                value={effect.status}
                onValueChange={(status) => onChange({ ...effect, status: status as StatusId })}
                options={STATUS.map((status) => ({ value: status.v, label: status.label }))}
              />
            )}
          </EffectField>
          <EffectField label="回合">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.turns}
                onCommit={(n) => onChange({ ...effect, turns: n ?? 1 })}
              />
            )}
          </EffectField>
        </>
      )
    case 'removeStatus':
      return (
        <span className="ef-status-set">
          {STATUS.map((s) => (
            <DsCheckbox
              key={s.v}
              size="compact"
              label={s.label}
              checked={effect.statuses.includes(s.v)}
              onChange={(ev) =>
                onChange({
                  ...effect,
                  statuses: ev.target.checked
                    ? [...effect.statuses, s.v]
                    : effect.statuses.filter((x) => x !== s.v),
                })
              }
            />
          ))}
        </span>
      )
    case 'applyPoison':
      return (
        <EffectField label="毒 id">
          {(id) => (
            <DsDraftTextInput
              id={id}
              size="compact"
              draftKey={`${draftScope}:poisonId`}
              syncToken={syncToken}
              value={effect.poisonId}
              onCommit={(value) => onChange({ ...effect, poisonId: value })}
            />
          )}
        </EffectField>
      )
    case 'curePoison':
      return (
        <>
          <EffectField label="可解度">
            {(id) => (
              <DsSelect
                id={id}
                size="compact"
                value={effect.curesTier ?? ''}
                onValueChange={(curesTier) =>
                  onChange({
                    ...effect,
                    curesTier: (curesTier || undefined) as typeof effect.curesTier,
                  })
                }
                options={[
                  { value: '', label: '(按毒 id)' },
                  { value: 'common', label: '常规(灵血咒)' },
                  { value: 'severe', label: '六大毒(复活类)' },
                ]}
              />
            )}
          </EffectField>
          <EffectField label="指定毒">
            {(id) => (
              <DsDraftTextInput
                id={id}
                size="compact"
                draftKey={`${draftScope}:poisonId`}
                syncToken={syncToken}
                value={effect.poisonId ?? ''}
                placeholder="(任意)"
                onCommit={(value) => onChange({ ...effect, poisonId: value || undefined })}
              />
            )}
          </EffectField>
        </>
      )
    case 'buffStat':
      return (
        <>
          <EffectField label="属性">
            {(id) => (
              <DsSelect
                id={id}
                size="compact"
                value={effect.stat}
                onValueChange={(stat) => onChange({ ...effect, stat: stat as typeof effect.stat })}
                options={[
                  { value: 'attack', label: '武术' },
                  { value: 'defense', label: '防御' },
                  { value: 'magic', label: '灵力' },
                  { value: 'dexterity', label: '身法' },
                ]}
              />
            )}
          </EffectField>
          <EffectField label="+%">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.percent}
                onCommit={(n) => onChange({ ...effect, percent: n ?? 0 })}
              />
            )}
          </EffectField>
          <EffectField label="持续">
            {(id) => (
              <DsSelect
                id={id}
                size="compact"
                value={effect.duration === 'battle' ? 'battle' : 'turns'}
                onValueChange={(duration) =>
                  onChange({ ...effect, duration: duration === 'battle' ? 'battle' : 3 })
                }
                options={[
                  { value: 'battle', label: '整场' },
                  { value: 'turns', label: 'N 回合' },
                ]}
              />
            )}
          </EffectField>
          {effect.duration !== 'battle' && (
            <SkillEffectNumber
              draftScope={draftScope}
              syncToken={syncToken}
              value={effect.duration}
              ariaLabel="持续回合数"
              onCommit={(n) => onChange({ ...effect, duration: n ?? 3 })}
            />
          )}
        </>
      )
    case 'gate':
      return (
        <>
          <EffectField label="概率%">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.chance}
                onCommit={(n) => onChange({ ...effect, chance: n })}
                placeholder="(无)"
              />
            )}
          </EffectField>
          <EffectField label="HP≤%">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.hpAtMostPercent}
                onCommit={(n) => onChange({ ...effect, hpAtMostPercent: n })}
                placeholder="(无)"
              />
            )}
          </EffectField>
          <DsCheckbox
            size="compact"
            label="灵抗掷"
            checked={effect.magicResist === true}
            onChange={(ev) => onChange({ ...effect, magicResist: ev.target.checked || undefined })}
          />
        </>
      )
    case 'steal':
      return (
        <EffectField label="成功率">
          {(id) => (
            <SkillEffectNumber
              draftScope={draftScope}
              syncToken={syncToken}
              id={id}
              value={effect.rate}
              onCommit={(n) => onChange({ ...effect, rate: n ?? 0 })}
            />
          )}
        </EffectField>
      )
    case 'summon':
      return (
        <>
          <EffectField label="召唤形象" wide>
            {(id) => (
              <BattleSpritePicker
                id={id}
                size="compact"
                value={effect.battleSprite}
                definitions={battleSprites}
                kind="summon"
                onChange={(battleSprite) => onChange({ ...effect, battleSprite })}
                onOpenDefinition={onOpenBattleSprite}
              />
            )}
          </EffectField>
          <DsNumberFieldGrid className="skill-effect-field--wide">
            <EffectField label="本体横向偏移" help="像素，向右为正">
              {(id) => (
                <SkillEffectNumber
                  draftScope={draftScope}
                  syncToken={syncToken}
                  id={id}
                  value={effect.xOffset}
                  onCommit={(xOffset) => onChange({ ...effect, xOffset })}
                  integer
                  placeholder="0"
                />
              )}
            </EffectField>
            <EffectField label="本体纵向偏移" help="像素，向下为正">
              {(id) => (
                <SkillEffectNumber
                  draftScope={draftScope}
                  syncToken={syncToken}
                  id={id}
                  value={effect.yOffset}
                  onCommit={(yOffset) => onChange({ ...effect, yOffset })}
                  integer
                  placeholder="0"
                />
              )}
            </EffectField>
            <EffectField label="现身帧速">
              {(id) => (
                <SkillEffectNumber
                  draftScope={draftScope}
                  syncToken={syncToken}
                  id={id}
                  value={effect.speed}
                  onCommit={(n) => onChange({ ...effect, speed: n ?? undefined })}
                  placeholder="0"
                />
              )}
            </EffectField>
            <EffectField label="背景染色" help="负数调暗，正数调亮，0 表示不染色">
              {(id) => (
                <SkillEffectNumber
                  draftScope={draftScope}
                  syncToken={syncToken}
                  id={id}
                  value={effect.tint}
                  onCommit={(n) => onChange({ ...effect, tint: n ?? undefined })}
                  placeholder="0"
                />
              )}
            </EffectField>
          </DsNumberFieldGrid>
          <EffectField label="现身音效" wide>
            {(id) => (
              <SoundPicker
                id={id}
                size="compact"
                value={effect.sound}
                onChange={(sound) => onChange({ ...effect, sound })}
                catalog={assetCatalog}
                reader={assetReader}
                allowUnset
                onOpenAsset={onOpenSound}
              />
            )}
          </EffectField>
        </>
      )
    case 'trance':
      return (
        <EffectField label="变身形象">
          {(id) => (
            <BattleSpritePicker
              id={id}
              size="compact"
              value={effect.battleSprite}
              definitions={battleSprites}
              kind="player-fighter"
              onChange={(battleSprite) => onChange({ ...effect, battleSprite })}
              onOpenDefinition={onOpenBattleSprite}
            />
          )}
        </EffectField>
      )
    case 'moneyDamage':
      return (
        <>
          <EffectField label="消耗上限" help="消耗为当前金钱与此上限的较小值">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.maxSpend}
                onCommit={(n) => onChange({ ...effect, maxSpend: n ?? 5000 })}
              />
            )}
          </EffectField>
          <EffectField label="分子" help="基伤 = 消耗 × 分子 ÷ 分母">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.num}
                onCommit={(n) => onChange({ ...effect, num: n ?? 1 })}
                width={48}
              />
            )}
          </EffectField>
          <EffectField label="分母">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.den}
                onCommit={(n) => onChange({ ...effect, den: n ?? 1 })}
                width={48}
              />
            )}
          </EffectField>
          <EffectField label="五灵">
            {(id) => (
              <SkillEffectNumber
                draftScope={draftScope}
                syncToken={syncToken}
                id={id}
                value={effect.elemental}
                onCommit={(n) => onChange({ ...effect, elemental: n ?? 0 })}
                width={48}
              />
            )}
          </EffectField>
        </>
      )
    default:
      return <span className="hint2">此效果无需设置参数</span>
  }
}

function effectPreview(props: {
  effect: SkillEffect
  assetBase: AssetBase
  assetReader: EditorAssetReader
  battleSprites: readonly BattleSpriteDef[]
}): EffectEditorPreview | undefined {
  const { effect, assetBase, assetReader, battleSprites } = props
  if (effect.kind === 'summon') {
    const frameMs = ((effect.speed ?? 0) + 5) * 10
    return {
      label: '召唤形象预览',
      content: (
        <BattleSpriteInlinePreview
          assetBase={assetBase}
          definition={battleSprites.find((entry) => entry.id === effect.battleSprite)}
          assetReader={assetReader}
          expected="summon"
          playAllFrames
          frameMs={frameMs > 0 ? frameMs : 50}
        />
      ),
    }
  }
  if (effect.kind === 'trance') {
    return {
      label: '变身形象预览',
      content: (
        <BattleSpriteInlinePreview
          assetBase={assetBase}
          definition={battleSprites.find((entry) => entry.id === effect.battleSprite)}
          assetReader={assetReader}
          expected="player-fighter"
        />
      ),
    }
  }
  return undefined
}

function ExecutionOverrideEditor(props: {
  side: 'player' | 'enemy'
  draftScope: string
  syncToken: number
  override: SkillExecutionOverride
  fallbackAnimation: SkillData['animation']
  onChange: (next: SkillExecutionOverride) => void
  assetCatalog: AssetCatalogV1
  assetReader: EditorAssetReader
  assetBase: AssetBase
  battleSprites: readonly BattleSpriteDef[]
  onOpenSound?: (id: string) => void
  onOpenBattleSprite?: (id: string) => void
  onStatusNotice?: (notice: SkillStatusNotice) => void
}) {
  const {
    side,
    draftScope,
    syncToken,
    override,
    fallbackAnimation,
    onChange,
    assetCatalog,
    assetReader,
    assetBase,
    battleSprites,
    onOpenSound,
    onOpenBattleSprite,
    onStatusNotice,
  } = props
  const availableEffectKinds =
    side === 'enemy' ? EFFECT_KINDS.filter((kind) => ENEMY_EFFECT_KINDS.has(kind.v)) : EFFECT_KINDS
  const effects = override.effects ?? []
  const reorderKeys = useDsReorderKeys(effects, (effect) => JSON.stringify(effect))
  const setEffects = (next: SkillEffect[]): void =>
    onChange({ ...override, effects: next.length ? next : undefined })
  const setEffect = (index: number, next: SkillEffect): void => {
    const updated = [...effects]
    updated[index] = next
    setEffects(updated)
  }
  const reorderEffects = (intent: DsReorderIntent): boolean => {
    const next = reorderDsItems(effects, intent, 'insert', sameDsSerializableValue)
    if (next === effects) return false
    reorderKeys.move(intent)
    setEffects([...next])
    return true
  }
  const prepare = override.prepare?.find((entry) => entry.kind === 'remainingResourceDamage')
  const setPrepare = (enabled: boolean, multiplier = prepare?.multiplier ?? 8): void => {
    onChange({
      ...override,
      prepare: enabled
        ? [{ kind: 'remainingResourceDamage', resource: 'mp', multiplier, consume: 'all' }]
        : undefined,
    })
  }
  return (
    <EffectEditorChain
      family="skill/execution-effects"
      label={`${side === 'player' ? '玩家' : '敌人'}施法分支效果`}
      dataSide={side}
    >
      <div className="item-effect-subhead">
        <strong>{side === 'player' ? '玩家施法时' : '敌人施法时'}</strong>
        <span className="hint2">只覆盖本次施法；未设置的部分沿用上方公共定义</span>
      </div>
      {side === 'player' && (
        <div className="skill-execution-prepare">
          <DsCheckbox
            size="compact"
            label="施法前按剩余真气扣体力"
            checked={Boolean(prepare)}
            onChange={(event) => setPrepare(event.target.checked)}
          />
          {prepare && (
            <EffectField label="倍率">
              {(id) => (
                <SkillEffectNumber
                  draftScope={`${draftScope}:prepare`}
                  syncToken={syncToken}
                  id={id}
                  value={prepare.multiplier}
                  onCommit={(value) => setPrepare(true, value ?? 0)}
                  placeholder="8"
                />
              )}
            </EffectField>
          )}
        </div>
      )}
      <div className="item-effect-subhead">
        <span>分支效果</span>
        <DsButton
          data-effect-editor-add="true"
          variant="secondary"
          icon="add"
          onClick={() => setEffects([...effects, defaultEffect('damage', battleSprites)])}
        >
          添加分支效果
        </DsButton>
      </div>
      {effects.length > 0 ? (
        <DsReorderCollection
          adoptionId="skill/execution-effects"
          scopeKey={`${draftScope}:effects`}
          entries={effects.map((effect, index) => ({
            key: reorderKeys.keys[index]!,
            label:
              availableEffectKinds.find((kind) => kind.v === effect.kind)?.label ?? effect.kind,
          }))}
          revision={syncToken}
          onReorder={reorderEffects}
        >
          <ol className="effect-editor-list skill-effect-chain" data-skill-effect-chain={side}>
            {effects.map((effect, index) => {
              const reorderKey = reorderKeys.keys[index]!
              return (
                <EffectEditorCard
                  key={reorderKey}
                  itemKey={reorderKey}
                  label={`效果 ${index + 1}`}
                  density="compact"
                  effectKind={effect.kind}
                  kindControl={
                    <DsSelect
                      size="compact"
                      aria-label={`效果 ${index + 1} 类型`}
                      value={effect.kind}
                      onValueChange={(kind) =>
                        commitEffectKind(
                          kind,
                          battleSprites,
                          (next) => setEffect(index, next),
                          onStatusNotice,
                        )
                      }
                      options={availableEffectKinds.map((kind) => ({
                        value: kind.v,
                        label: kind.label,
                      }))}
                    />
                  }
                  preview={effectPreview({ effect, assetBase, assetReader, battleSprites })}
                  fieldsLayout="skill"
                  onRemove={() => {
                    reorderKeys.remove(index)
                    setEffects(effects.filter((_, row) => row !== index))
                  }}
                >
                  <SkillEffectFields
                    effect={effect}
                    draftScope={`${draftScope}:effects.${reorderKey}`}
                    syncToken={syncToken}
                    onChange={(next) => setEffect(index, next)}
                    assetCatalog={assetCatalog}
                    assetReader={assetReader}
                    battleSprites={battleSprites}
                    onOpenSound={onOpenSound}
                    onOpenBattleSprite={onOpenBattleSprite}
                  />
                </EffectEditorCard>
              )
            })}
          </ol>
        </DsReorderCollection>
      ) : (
        <div className="skill-effect-empty">尚未配置分支效果。</div>
      )}
      <div className="item-effect-subhead">
        <DsCheckbox
          size="compact"
          label="覆写这次施法动画"
          checked={Boolean(override.animation)}
          onChange={(event) =>
            onChange({
              ...override,
              animation: event.target.checked ? structuredClone(fallbackAnimation) : undefined,
            })
          }
        />
      </div>
      {override.animation && (
        <SkillAnimationEditor
          animation={override.animation}
          onChange={(animation) => onChange({ ...override, animation })}
          assetCatalog={assetCatalog}
          assetReader={assetReader}
          assetBase={assetBase}
          onOpenSound={onOpenSound}
          draftScope={`${draftScope}:animation`}
          syncToken={syncToken}
        />
      )}
    </EffectEditorChain>
  )
}

export function SkillTab(props: {
  skills: SkillData[]
  items: readonly ItemData[]
  session: EditSession
  assetBase: AssetBase
  assetCatalog: AssetCatalogV1
  assetReader: EditorAssetReader
  battleSprites: readonly BattleSpriteDef[]
  onOpenSound?: (id: string) => void
  onOpenBattleSprite?: (id: string) => void
  focusObjectId?: string
  onObjectFocus?: (id: string | undefined) => void
  onStatusNotice?: (notice: SkillStatusNotice) => void
  referenceIndex?: ProjectReferenceIndex
  referenceStatus: EditorDerivedStatus
  getCurrentReferenceIndex: CurrentProjectReferenceIndexProvider
  onOpenReference?: (reference: ProjectReferenceEdge) => void
  onTrial?: (skillId: string) => void
}) {
  const {
    skills,
    items,
    session,
    assetBase,
    assetCatalog,
    assetReader,
    battleSprites,
    onOpenSound,
    onOpenBattleSprite,
    focusObjectId,
    onObjectFocus,
    onStatusNotice,
    referenceIndex,
    referenceStatus,
    getCurrentReferenceIndex,
    onOpenReference,
  } = props
  const [filter, setFilter] = useState('')
  const [selId, setSelId] = useState(skills[0]?.id ?? '')
  const [inspectorTab, setInspectorTab] = useState<SkillInspectorTab>('references')
  const appliedFocusObjectId = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (
      focusObjectId &&
      appliedFocusObjectId.current !== focusObjectId &&
      skills.some((entry) => entry.id === focusObjectId)
    ) {
      setSelId(focusObjectId)
      appliedFocusObjectId.current = focusObjectId
    }
  }, [focusObjectId, skills])
  const shown = useMemo(
    () => skills.filter((s) => !filter || s.id.includes(filter) || s.name.includes(filter)),
    [skills, filter],
  )
  const skill = skills.find((s) => s.id === selId) ?? shown[0]
  const effectReorderKeys = useDsReorderKeys(skill?.effects ?? [], (effect) =>
    JSON.stringify(effect),
  )
  const references = skill
    ? (() => {
        const target = { kind: 'skill', id: skill.id } as const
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
  const patch = (p: Partial<Omit<SkillData, 'id'>>): void => {
    if (skill) session.dispatch(new UpdateSkillCommand(skill.id, p))
  }
  const setCostItems = (entries: NonNullable<SkillData['cost']['items']>): void => {
    if (!skill) return
    const cost = { ...skill.cost }
    if (entries.length) cost.items = entries
    else delete cost.items
    patch({ cost })
  }
  const setEffect = (i: number, next: SkillEffect): void => {
    if (!skill) return
    const effects = [...skill.effects]
    effects[i] = next
    patch({ effects })
  }
  const reorderEffects = (intent: DsReorderIntent): boolean => {
    if (!skill) return false
    const effects = reorderDsItems(skill.effects, intent, 'insert', sameDsSerializableValue)
    if (effects === skill.effects) return false
    effectReorderKeys.move(intent)
    patch({ effects: [...effects] })
    return true
  }
  const setExecution = (
    side: 'player' | 'enemy',
    override: SkillExecutionOverride | undefined,
  ): void => {
    if (!skill) return
    const execution = { ...(skill.execution ?? {}) }
    if (override) execution[side] = override
    else delete execution[side]
    patch({ execution: Object.keys(execution).length ? execution : undefined })
  }
  const removeSkill = (): void => {
    if (!skill) return
    if (!referenceReady) {
      onStatusNotice?.({ kind: 'info', message: '正在刷新技能引用，暂不允许删除。' })
      return
    }
    if (references.length) {
      onStatusNotice?.({
        kind: 'error',
        message: `仍有 ${references.length} 处引用，请先从右侧引用列表处理。`,
      })
      return
    }
    if (!window.confirm(`删除技能 ${skill.name}(${skill.id})？此操作可以撤销。`)) return
    const index = skills.findIndex((entry) => entry.id === skill.id)
    const next = skills[index + 1] ?? skills[index - 1]
    try {
      const changed = session.dispatch(new DeleteSkillCommand(skill.id, getCurrentReferenceIndex))
      if (!changed) {
        onStatusNotice?.({ kind: 'error', message: '技能已变化，未执行删除。' })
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
            : error instanceof Error
              ? error.message
              : String(error),
      })
    }
  }
  const addSkill = (): void => {
    const name = window.prompt('新技能名字:', '')?.trim()
    if (!name) return
    let n = 1000
    while (skills.some((entry) => entry.id === String(n))) n++
    session.dispatch(new AddSkillCommand(String(n), name))
    setSelId(String(n))
    onObjectFocus?.(String(n))
  }
  return (
    <>
      <DsCatalogWorkspace
        label="技能目录"
        className="outliner data-outliner"
        header={
          <DsCatalogControls
            title="技能"
            count={skills.length}
            unit="项"
            actions={[{ id: 'create-skill', label: '新建技能', icon: 'add', onClick: addSkill }]}
            search={{
              'aria-label': '过滤技能',
              placeholder: '过滤 id/名…',
              value: filter,
              onChange: (event) => setFilter(event.target.value),
            }}
          />
        }
      >
        {shown.map((s) => (
          <DsCatalogRow
            key={s.id}
            selected={s.id === skill?.id}
            title={s.name}
            meta={s.id}
            onClick={() => {
              setSelId(s.id)
              onObjectFocus?.(s.id)
            }}
          />
        ))}
      </DsCatalogWorkspace>
      <DsObjectWorkspace
        as="div"
        label="技能工作区"
        className="canvas-wrap data-body"
        contentMode="manual"
      >
        {skill ? (
          <>
            <DsObjectHero
              eyebrow="技能"
              title={skill.name}
              objectId={skill.id}
              summary="管理施法目标、消耗、有序效果链、动画与玩家/敌人施法分支。"
              meta={
                <DsTag tone="neutral">
                  {TARGETS.find((target) => target.v === skill.target)?.label ?? skill.target}
                </DsTag>
              }
              actions={
                <>
                  <DsButton
                    variant="secondary"
                    title="选择试打方案，仅本场加入当前技能，不读写正常游戏存档"
                    disabled={!props.onTrial}
                    onClick={() => props.onTrial?.(skill.id)}
                  >
                    战斗中试放
                  </DsButton>
                  <DsButton
                    variant="danger"
                    icon="delete"
                    disabled={!referenceReady || references.length > 0}
                    title={
                      !referenceReady
                        ? '正在刷新技能引用，暂不允许删除'
                        : references.length
                          ? `仍有 ${references.length} 处引用，请先从右侧处理`
                          : '删除技能'
                    }
                    onClick={removeSkill}
                  >
                    删除技能
                  </DsButton>
                </>
              }
            />
            <DsObjectWorkspaceContent className="et-scroll battle-data-form">
              <DsWorkbenchSection
                title="基础"
                description="配置施法目标、资源消耗、战外可用性与玩家可见说明。"
              >
                <div className="battle-data-grid">
                  <DsDraftTextField
                    label="名字"
                    draftKey={`skill:${skill.id}:name`}
                    syncToken={session.getHistoryVersion()}
                    value={skill.name}
                    onCommit={(value) => patch({ name: value })}
                  />
                  <DsSelectField
                    label="目标"
                    value={skill.target}
                    onValueChange={(target) => patch({ target: target as SkillData['target'] })}
                    options={TARGETS.map((target) => ({
                      value: target.v,
                      label: target.label,
                    }))}
                  />
                  <DsNumberFieldGrid className="battle-data-number-fields">
                    <DsDraftNumberField
                      label="耗真气"
                      draftKey={`skill:${skill.id}:cost.mp`}
                      syncToken={session.getHistoryVersion()}
                      monospace
                      value={skill.cost.mp}
                      allowEmpty
                      placeholder="0"
                      onCommit={(value) =>
                        patch({
                          cost: {
                            ...skill.cost,
                            mp: value,
                          },
                        })
                      }
                    />
                    <DsDraftNumberField
                      label="耗体力"
                      draftKey={`skill:${skill.id}:cost.stamina`}
                      syncToken={session.getHistoryVersion()}
                      monospace
                      value={skill.cost.stamina}
                      allowEmpty
                      placeholder="0"
                      onCommit={(value) =>
                        patch({
                          cost: {
                            ...skill.cost,
                            stamina: value,
                          },
                        })
                      }
                    />
                    <DsDraftNumberField
                      label="耗金钱"
                      draftKey={`skill:${skill.id}:cost.money`}
                      syncToken={session.getHistoryVersion()}
                      monospace
                      value={skill.cost.money}
                      allowEmpty
                      placeholder="0"
                      onCommit={(value) =>
                        patch({
                          cost: {
                            ...skill.cost,
                            money: value,
                          },
                        })
                      }
                    />
                    <DsDraftNumberField
                      label="一生限用"
                      draftKey={`skill:${skill.id}:lifetimeLimit`}
                      syncToken={session.getHistoryVersion()}
                      title="一生/全周目限用次数，达到后从角色习得列表移除并提示用尽；留空 = 不限（酒神 9 次）"
                      monospace
                      min={1}
                      max={Number.MAX_SAFE_INTEGER}
                      integer
                      step={1}
                      value={skill.lifetimeLimit}
                      allowEmpty
                      placeholder="不限"
                      onCommit={(value) => patch({ lifetimeLimit: value })}
                    />
                  </DsNumberFieldGrid>
                  <DsCheckbox
                    label="战外可用"
                    checked={skill.usableOutsideBattle}
                    onChange={(e) => patch({ usableOutsideBattle: e.target.checked })}
                  />
                </div>
                <div className="skill-cost-items item-amount-list">
                  <div className="item-effect-subhead">
                    <span>消耗物品</span>
                    <DsButton
                      data-ds-add-picker-deferred="skill/cost-items-append-default"
                      variant="secondary"
                      icon="add"
                      aria-label="添加消耗物品"
                      disabled={
                        !items.some(
                          (item) =>
                            !(skill.cost.items ?? []).some((entry) => entry.itemId === item.id),
                        )
                      }
                      onClick={() => {
                        const current = skill.cost.items ?? []
                        const firstUnused = items.find(
                          (item) => !current.some((entry) => entry.itemId === item.id),
                        )
                        if (firstUnused)
                          setCostItems([...current, { itemId: firstUnused.id, amount: 1 }])
                      }}
                    >
                      添加消耗物品
                    </DsButton>
                  </div>
                  {(skill.cost.items ?? []).map((entry, index, entries) => {
                    const usedByOtherRows = new Set(
                      entries
                        .filter((_, otherIndex) => otherIndex !== index)
                        .map((other) => other.itemId),
                    )
                    const choices = items.filter(
                      (item) => item.id === entry.itemId || !usedByOtherRows.has(item.id),
                    )
                    return (
                      <div
                        className="item-amount-row skill-cost-item-row"
                        key={`${skill.id}-${entry.itemId}-${index}`}
                      >
                        <NamedIdPicker
                          size="compact"
                          value={entry.itemId}
                          choices={choices}
                          kindLabel="物品"
                          inputName={`skill-${skill.id}-cost-item-${index}`}
                          onChange={(itemId) => {
                            const next = [...entries]
                            next[index] = { ...entry, itemId }
                            setCostItems(next)
                          }}
                        />
                        <DsDraftNumberInput
                          size="compact"
                          monospace
                          min={1}
                          step={1}
                          integer
                          normalize={(value) => Math.max(1, Math.trunc(value))}
                          draftKey={`skill:${skill.id}:cost.items.${index}.amount`}
                          syncToken={session.getHistoryVersion()}
                          aria-label={`消耗物品数量 ${index + 1}`}
                          value={entry.amount}
                          onCommit={(amount) => {
                            if (amount === undefined) return
                            const next = [...entries]
                            next[index] = { ...entry, amount }
                            setCostItems(next)
                          }}
                        />
                        <DsIconButton
                          size="compact"
                          variant="danger"
                          icon="delete"
                          label={`删除消耗物品 ${index + 1}`}
                          onClick={() => setCostItems(entries.filter((_, row) => row !== index))}
                        />
                      </div>
                    )
                  })}
                </div>
                <DsDraftTextAreaField
                  fieldClassName="skill-description-field"
                  label="说明"
                  draftKey={`skill:${skill.id}:desc`}
                  syncToken={session.getHistoryVersion()}
                  value={skill.desc}
                  onCommit={(value) => patch({ desc: value })}
                  spellCheck={false}
                />
              </DsWorkbenchSection>

              <DsWorkbenchSection
                title="效果链"
                description="效果按顺序执行；「条件门」失败会截断其后的效果（与原版 jump-on-fail 同构）。"
              >
                <EffectEditorChain family="skill/base-effects" label="技能基础效果">
                  {skill.effects.length > 0 ? (
                    <DsReorderCollection
                      adoptionId="skill/base-effects"
                      scopeKey={`skill:${skill.id}:effects`}
                      entries={skill.effects.map((effect, index) => ({
                        key: effectReorderKeys.keys[index]!,
                        label:
                          EFFECT_KINDS.find((kind) => kind.v === effect.kind)?.label ?? effect.kind,
                      }))}
                      revision={session.getHistoryVersion()}
                      onReorder={reorderEffects}
                    >
                      <ol
                        className="effect-editor-list skill-effect-chain"
                        data-skill-effect-chain="base"
                      >
                        {skill.effects.map((e, i) => {
                          const reorderKey = effectReorderKeys.keys[i]!
                          return (
                            <EffectEditorCard
                              key={reorderKey}
                              itemKey={reorderKey}
                              label={`效果 ${i + 1}`}
                              density="compact"
                              effectKind={e.kind}
                              kindControl={
                                <DsSelect
                                  size="compact"
                                  aria-label={`效果 ${i + 1} 类型`}
                                  value={e.kind}
                                  options={EFFECT_KINDS.map((kind) => ({
                                    value: kind.v,
                                    label: kind.label,
                                  }))}
                                  onValueChange={(kind) =>
                                    commitEffectKind(
                                      kind,
                                      battleSprites,
                                      (next) => setEffect(i, next),
                                      onStatusNotice,
                                    )
                                  }
                                />
                              }
                              preview={effectPreview({
                                effect: e,
                                assetBase,
                                assetReader,
                                battleSprites,
                              })}
                              fieldsLayout="skill"
                              onRemove={() => {
                                effectReorderKeys.remove(i)
                                patch({
                                  effects: skill.effects.filter((_, index) => index !== i),
                                })
                              }}
                            >
                              <SkillEffectFields
                                effect={e}
                                draftScope={`skill:${skill.id}:effects.${reorderKey}`}
                                syncToken={session.getHistoryVersion()}
                                onChange={(next) => setEffect(i, next)}
                                assetCatalog={assetCatalog}
                                assetReader={assetReader}
                                battleSprites={battleSprites}
                                onOpenSound={onOpenSound}
                                onOpenBattleSprite={onOpenBattleSprite}
                              />
                            </EffectEditorCard>
                          )
                        })}
                      </ol>
                    </DsReorderCollection>
                  ) : (
                    <div className="skill-effect-empty">尚未配置技能效果。</div>
                  )}
                  <DsButton
                    data-effect-editor-add="true"
                    variant="secondary"
                    icon="add"
                    className="skill-effect-chain__add"
                    onClick={() =>
                      patch({ effects: [...skill.effects, defaultEffect('damage', battleSprites)] })
                    }
                  >
                    添加效果
                  </DsButton>
                </EffectEditorChain>
              </DsWorkbenchSection>

              <DsWorkbenchSection
                title="动画"
                description="配置 FIRE 特效参数；右侧预览会随参数实时更新。"
              >
                <SkillAnimationEditor
                  animation={skill.animation}
                  onChange={(animation) => patch({ animation })}
                  assetCatalog={assetCatalog}
                  assetReader={assetReader}
                  assetBase={assetBase}
                  onOpenSound={onOpenSound}
                  draftScope={`skill:${skill.id}:animation`}
                  syncToken={session.getHistoryVersion()}
                />
              </DsWorkbenchSection>

              <DsWorkbenchSection
                title="施法分支"
                description="仅用于区分玩家和敌人施法；不设置时沿用公共效果和动画。"
              >
                {(['player', 'enemy'] as const).map((side) => {
                  const override = skill.execution?.[side]
                  return override ? (
                    <div key={side} className="section-subpanel">
                      <ExecutionOverrideEditor
                        side={side}
                        draftScope={`skill:${skill.id}:execution.${side}`}
                        syncToken={session.getHistoryVersion()}
                        override={override}
                        fallbackAnimation={skill.animation}
                        onChange={(next) => setExecution(side, next)}
                        assetCatalog={assetCatalog}
                        assetReader={assetReader}
                        assetBase={assetBase}
                        battleSprites={battleSprites}
                        onOpenSound={onOpenSound}
                        onOpenBattleSprite={onOpenBattleSprite}
                        onStatusNotice={onStatusNotice}
                      />
                      <DsButton
                        variant="danger"
                        icon="delete"
                        onClick={() => setExecution(side, undefined)}
                      >
                        删除{side === 'player' ? '玩家' : '敌人'}分支
                      </DsButton>
                    </div>
                  ) : (
                    <DsButton
                      key={side}
                      variant="secondary"
                      icon="add"
                      onClick={() => setExecution(side, { effects: [] })}
                    >
                      添加{side === 'player' ? '玩家' : '敌人'}施法分支
                    </DsButton>
                  )
                })}
              </DsWorkbenchSection>
            </DsObjectWorkspaceContent>
          </>
        ) : (
          <div className="insp-empty ds-empty-state--roomy">无技能</div>
        )}
      </DsObjectWorkspace>
      <DsInspectorHost className="inspector inspector--tabbed battle-data-inspector">
        <div className="insp-head">
          <div className="what">技能</div>
          <div className="who">{skill?.name ?? '未选择'}</div>
        </div>
        <DsInspectorTabs
          id="skill-inspector"
          label="技能检查器"
          activeId={inspectorTab}
          onChange={(id) => setInspectorTab(id as SkillInspectorTab)}
          items={[
            {
              id: 'references',
              label: '引用',
              count: referenceReady ? references.length : undefined,
              panel: (
                <DsInspectorSection
                  title="引用"
                  description="删除会被任何角色、道具、敌人或开局配置中的引用阻断。"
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
                          ? '解除角色、道具、敌人或开局配置中的引用后才能删除。'
                          : '当前技能可以安全删除。'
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
                <DsInspectorSection title="编辑说明">
                  <p className="insp-hint">
                    全字段即改即生效（⌘Z 可回）。效果链有序，「条件门」失败会截断其后。
                    升级习得在「角色」页管理，敌人施法在「敌人」页管理。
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
