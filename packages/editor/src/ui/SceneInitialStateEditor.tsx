import type { ActorDef, GridPos, Locale, SceneDef, SpriteDef } from '@type-pal/content'
import { deriveEntityLifecycleGates } from '@type-pal/reforge/entity-lifecycle'
import { entityDisplayName } from '../core/entity-display.js'
import type {
  PreviewEntityState,
  PreviewPlayerStart,
  ScriptPreviewState,
} from '../core/script-preview-library.js'
import {
  DsButton,
  DsDraftNumberInput,
  DsInspectorSection,
  DsPropertyGrid,
  DsPropertyRow,
  DsSelect,
} from './design-system/index.js'
import { ENTITY_FACING_OPTIONS } from './EntityFacingHelp.js'

export function previewEntityName(
  entity: { id: string; label?: string; actor?: string; pos: GridPos },
  actors: Record<string, ActorDef>,
  locale: Locale,
): string {
  return entity.label || (entity.actor && actors[entity.actor])
    ? entityDisplayName(entity, actors, locale)
    : `未命名对象 · ${entity.id}`
}

export function PreviewPlayerStartInspector(props: {
  player?: PreviewPlayerStart
  sceneEntry: PreviewPlayerStart
  sprites: readonly SpriteDef[]
  draftKey: string
  revision: string
  onChange(player?: PreviewPlayerStart): void
}) {
  const { player, sceneEntry, sprites, draftKey, revision, onChange } = props
  return (
    <DsInspectorSection title="预览玩家起点" description="脚本预览从该场景起播时使用。">
      <DsPropertyGrid>
        <DsPropertyRow label="落点来源">
          <DsSelect
            aria-label="预览玩家落点来源"
            size="compact"
            value={player ? 'custom' : 'scene'}
            options={[
              { value: 'scene', label: '场景落点' },
              { value: 'custom', label: '指定落点' },
            ]}
            onValueChange={(value) =>
              onChange(
                value === 'custom'
                  ? { pos: { ...sceneEntry.pos }, facing: sceneEntry.facing }
                  : undefined,
              )
            }
          />
        </DsPropertyRow>
        {player ? (
          <>
            {(['col', 'row', 'height'] as const).map((axis) => {
              const label = { col: '列坐标', row: '行坐标', height: '高度' }[axis]
              return (
                <DsPropertyRow key={axis} label={label}>
                  <DsDraftNumberInput
                    aria-label={`预览玩家${label}`}
                    size="compact"
                    draftKey={`${draftKey}:${axis}`}
                    syncToken={revision}
                    step={axis === 'height' ? 1 : 0.5}
                    value={player.pos[axis]}
                    onCommit={(value) => {
                      if (value !== undefined)
                        onChange({ ...player, pos: { ...player.pos, [axis]: value } })
                    }}
                  />
                </DsPropertyRow>
              )
            })}
            <DsPropertyRow label="朝向">
              <DsSelect
                aria-label="预览玩家朝向"
                size="compact"
                value={player.facing}
                options={ENTITY_FACING_OPTIONS}
                onValueChange={(value) => {
                  const facing = ENTITY_FACING_OPTIONS.find(
                    (option) => option.value === value,
                  )?.value
                  if (facing) onChange({ ...player, facing })
                }}
              />
            </DsPropertyRow>
            <DsPropertyRow label="造型">
              <DsSelect
                aria-label="预览玩家造型"
                size="compact"
                value={player.spriteId ?? ''}
                options={[
                  { value: '', label: '角色默认造型' },
                  ...sprites.map(({ id, label }) => ({ value: id, label: `${label}（${id}）` })),
                ]}
                onValueChange={(spriteId) => {
                  const { spriteId: _previous, ...start } = player
                  onChange(spriteId ? { ...start, spriteId } : start)
                }}
              />
            </DsPropertyRow>
            <DsPropertyRow label="定帧偏移">
              <DsDraftNumberInput
                aria-label="预览玩家定帧偏移"
                size="compact"
                draftKey={`${draftKey}:frame`}
                syncToken={revision}
                allowEmpty
                placeholder="默认站立帧"
                value={player.frame}
                min={0}
                max={Number.MAX_SAFE_INTEGER}
                step={1}
                integer
                onCommit={(frame) => {
                  const { frame: _previous, ...start } = player
                  onChange(frame === undefined ? start : { ...start, frame })
                }}
              />
            </DsPropertyRow>
          </>
        ) : null}
      </DsPropertyGrid>
    </DsInspectorSection>
  )
}

export function SceneInitialStateInspector(props: {
  state?: ScriptPreviewState
  sceneId: string
  entity?: SceneDef['entities'][number]
  entityId?: string
  actorsById: Record<string, ActorDef>
  locale: Locale
  revision: string | number
  onChange(entry: PreviewEntityState): void
  onRemove(entityId: string): void
}) {
  const { state, entity, entityId } = props
  const entry = state?.scenes
    .find((slice) => slice.sceneId === props.sceneId)
    ?.entities.find((e) => e.entityId === entityId)
  if (!state)
    return (
      <DsInspectorSection title="初始状态" description="先在初始状态库中新建或选择一份状态。">
        <span />
      </DsInspectorSection>
    )
  if (!entity)
    return (
      <DsInspectorSection
        title={state.name}
        description={
          entityId ? '此角色或物件已不存在。' : '在角色与物件列表或画布选择一个角色或物件。'
        }
      >
        {entityId ? <DsButton onClick={() => props.onRemove(entityId)}>移出状态</DsButton> : null}
      </DsInspectorSection>
    )
  const name = previewEntityName(entity, props.actorsById, props.locale)
  const prefix = `initial-state:${state.id}:${props.sceneId}:${entity.id}`
  const change = (patch: Partial<PreviewEntityState>) => {
    const next = { ...entry, entityId: entity.id, ...patch }
    for (const key of Object.keys(next) as (keyof PreviewEntityState)[])
      if (next[key] === undefined) delete next[key]
    props.onChange(next)
  }
  const pos = entry?.pos ?? entity.pos
  const scriptGates =
    entry?.entityState === undefined
      ? undefined
      : deriveEntityLifecycleGates({ entityState: entry.entityState })
  const hidden = scriptGates ? !scriptGates.visible : entry?.hidden
  const collide = scriptGates ? scriptGates.collidable : entry?.collide
  return (
    <>
      <DsInspectorSection
        title="预览初始状态"
        description={`${state.name} / ${name}${entry ? '' : ' · 沿用场景默认状态'}`}
      >
        {entry ? (
          <DsPropertyGrid>
            {(['col', 'row', 'height'] as const).map((axis) => {
              const label = { col: '列坐标', row: '行坐标', height: '高度' }[axis]
              return (
                <DsPropertyRow key={axis} label={label}>
                  <DsDraftNumberInput
                    aria-label={`初始${label}`}
                    size="compact"
                    draftKey={`${prefix}:${axis}`}
                    syncToken={props.revision}
                    step={axis === 'height' ? 1 : 0.5}
                    value={pos[axis]}
                    onCommit={(value) => {
                      if (value !== undefined) change({ pos: { ...pos, [axis]: value } })
                    }}
                  />
                </DsPropertyRow>
              )
            })}
            {!('zone' in entity) ? (
              <DsPropertyRow label="朝向">
                <DsSelect
                  aria-label="初始朝向"
                  size="compact"
                  value={entry.facing ?? 'inherit'}
                  options={[
                    { value: 'inherit', label: '场景默认' },
                    { value: 'up', label: '上' },
                    { value: 'down', label: '下' },
                    { value: 'left', label: '左' },
                    { value: 'right', label: '右' },
                  ]}
                  onValueChange={(value) =>
                    change({
                      facing:
                        value === 'up' || value === 'down' || value === 'left' || value === 'right'
                          ? value
                          : undefined,
                    })
                  }
                />
              </DsPropertyRow>
            ) : null}
            {!('zone' in entity) ? (
              <DsPropertyRow label="定帧偏移">
                <DsDraftNumberInput
                  aria-label="初始定帧偏移"
                  size="compact"
                  draftKey={`${prefix}:frame`}
                  syncToken={props.revision}
                  allowEmpty
                  placeholder="默认站立帧"
                  value={entry.frame}
                  min={0}
                  max={Number.MAX_SAFE_INTEGER}
                  step={1}
                  integer
                  onCommit={(frame) => change({ frame })}
                />
              </DsPropertyRow>
            ) : null}
            <DsPropertyRow label="脚本状态值" help="供分支条件读取，并决定显隐与碰撞。">
              <DsDraftNumberInput
                aria-label="初始脚本状态值"
                size="compact"
                draftKey={`${prefix}:entity-state`}
                syncToken={props.revision}
                allowEmpty
                placeholder="未设定"
                value={entry.entityState}
                min={Number.MIN_SAFE_INTEGER}
                max={Number.MAX_SAFE_INTEGER}
                step={1}
                integer
                onCommit={(entityState) => change({ entityState })}
              />
            </DsPropertyRow>
            <DsPropertyRow label="显示">
              <DsSelect
                disabled={scriptGates !== undefined}
                aria-label="初始显隐"
                size="compact"
                value={hidden === undefined ? 'inherit' : hidden ? 'hidden' : 'visible'}
                options={[
                  { value: 'inherit', label: `场景默认（${entity.hidden ? '隐藏' : '显示'}）` },
                  { value: 'visible', label: '显示' },
                  { value: 'hidden', label: '隐藏' },
                ]}
                onValueChange={(value) =>
                  change({ hidden: value === 'inherit' ? undefined : value === 'hidden' })
                }
              />
            </DsPropertyRow>
            <DsPropertyRow label="碰撞">
              <DsSelect
                disabled={scriptGates !== undefined}
                aria-label="初始碰撞"
                size="compact"
                value={collide === undefined ? 'inherit' : String(collide)}
                options={[
                  { value: 'inherit', label: `场景默认（${entity.collide ? '挡路' : '不挡路'}）` },
                  { value: 'true', label: '挡路' },
                  { value: 'false', label: '不挡路' },
                ]}
                onValueChange={(value) =>
                  change({ collide: value === 'inherit' ? undefined : value === 'true' })
                }
              />
            </DsPropertyRow>
            <DsPropertyRow label="画序偏置">
              <DsDraftNumberInput
                aria-label="初始画序偏置"
                size="compact"
                draftKey={`${prefix}:zBias`}
                syncToken={props.revision}
                allowEmpty
                placeholder={`默认 ${entity.zBias ?? 0}`}
                value={entry.zBias}
                step={1}
                onCommit={(zBias) => change({ zBias })}
              />
            </DsPropertyRow>
          </DsPropertyGrid>
        ) : (
          <DsButton onClick={() => props.onChange({ entityId: entity.id })}>
            加入此初始状态
          </DsButton>
        )}
      </DsInspectorSection>
      {entry ? (
        <DsInspectorSection
          title="配置操作"
          description="这些属性只用于预览，不修改场景里的默认站位。"
        >
          <div className="initial-state-actions">
            <DsButton
              size="compact"
              variant="secondary"
              onClick={() => props.onChange({ entityId: entity.id })}
            >
              恢复场景默认
            </DsButton>
            <DsButton size="compact" variant="quiet" onClick={() => props.onRemove(entity.id)}>
              移出状态
            </DsButton>
          </div>
        </DsInspectorSection>
      ) : null}
    </>
  )
}
