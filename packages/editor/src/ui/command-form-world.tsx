import type {
  AssetCatalogV1,
  BattleSpriteDef,
  Facing,
  GridPos,
  LoadSceneCommand,
  SceneDef,
  SceneTransitionProfile,
  WalkSpeed,
} from '@type-pal/content'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import { BattleSpritePicker } from './BattleSpritePicker.js'
import type { AuthorFormCommand } from './command-form-contract.js'
import { Num, Row, Sel, Txt } from './command-form-controls.js'
import { DsButton, DsSelect, DsTextInput } from './design-system/index.js'
import { ImageAssetPicker } from './ImageAssetPicker.js'
import { NamedIdPicker } from './NamedIdPicker.js'

const FACINGS: Facing[] = ['down', 'left', 'up', 'right']
const SPEEDS: WalkSpeed[] = ['slow', 'normal', 'fast', 'run']

type LoadSceneTarget =
  | { mode: 'default' }
  | { mode: 'current' }
  | { mode: 'entry'; entryId: string }
  | { mode: 'pos'; pos: GridPos }

function makeLoadScene(
  scene: string,
  target: LoadSceneTarget,
  facing?: Facing,
  transition?: SceneTransitionProfile,
): LoadSceneCommand {
  const facingPatch = facing ? { facing } : {}
  const transitionPatch = transition ? { transition } : {}
  if (target.mode === 'entry')
    return { kind: 'loadScene', scene, entryId: target.entryId, ...facingPatch, ...transitionPatch }
  if (target.mode === 'pos')
    return { kind: 'loadScene', scene, pos: { ...target.pos }, ...facingPatch, ...transitionPatch }
  if (target.mode === 'current')
    return { kind: 'loadScene', scene, pos: 'current', ...facingPatch, ...transitionPatch }
  return { kind: 'loadScene', scene, ...facingPatch, ...transitionPatch }
}

function retargetLoadScene(command: LoadSceneCommand, scene: string): LoadSceneCommand {
  return makeLoadScene(scene, { mode: 'default' }, command.facing, command.transition)
}

interface WorldCommandFormProps {
  command: AuthorFormCommand<'world'>
  scenes: readonly SceneDef[]
  battleSprites: readonly BattleSpriteDef[]
  assetCatalog: AssetCatalogV1
  assetReader: EditorAssetReader
  references: ScriptReferenceCatalog
  onOpenImage?: (id: string) => void
  onOpenBattleSprite?: (id: string) => void
  onChange: (next: AuthorFormCommand<'world'>) => void
}

/** Entity commands keep their full addresses in the canonical editor. This form edits party, screen and scene fields. */
export function WorldCommandForm(props: WorldCommandFormProps) {
  const {
    command: cmd,
    scenes,
    battleSprites,
    assetCatalog,
    assetReader,
    references,
    onOpenImage,
    onOpenBattleSprite,
    onChange,
  } = props

  switch (cmd.kind) {
    case 'wait':
      return (
        <Row label="毫秒">
          <Num value={cmd.ms} onChange={(n) => onChange({ ...cmd, ms: n })} step={40} />
        </Row>
      )
    case 'fade':
      return (
        <>
          <Row label="方向">
            <Sel
              value={cmd.dir}
              options={['in', 'out'] as const}
              onChange={(v) => onChange({ ...cmd, dir: v })}
            />
          </Row>
          <Row label="毫秒">
            <Num value={cmd.ms ?? 300} onChange={(n) => onChange({ ...cmd, ms: n })} step={60} />
          </Row>
        </>
      )
    case 'holdScreen':
      return (
        <>
          <Row label="画面状态">
            <span className="hint2">保持黑屏，直到配对的恢复指令</span>
          </Row>
          <Row label="事务">
            <DsTextInput size="compact" monospace value={cmd.token} readOnly />
          </Row>
        </>
      )
    case 'revealScreen':
      return (
        <>
          <Row label="画面状态">
            <span className="hint2">
              {cmd.ditherMs === undefined
                ? '恢复配对黑屏事务'
                : `逐像素恢复 · ${cmd.ditherMs} 毫秒`}
            </span>
          </Row>
          <Row label="事务">
            <DsTextInput size="compact" monospace value={cmd.token} readOnly />
          </Row>
        </>
      )
    case 'ditherScreen':
      return (
        <Row label="毫秒">
          <Num value={cmd.ms ?? 720} onChange={(n) => onChange({ ...cmd, ms: n })} step={10} />
        </Row>
      )
    case 'teleportParty':
      return (
        <>
          <Row label="col">
            <Num
              value={cmd.pos.col}
              onChange={(n) => onChange({ ...cmd, pos: { ...cmd.pos, col: n } })}
            />
          </Row>
          <Row label="row">
            <Num
              value={cmd.pos.row}
              onChange={(n) => onChange({ ...cmd, pos: { ...cmd.pos, row: n } })}
            />
          </Row>
          <Row label="朝向">
            <Sel
              value={cmd.facing ?? 'down'}
              options={FACINGS}
              onChange={(v) => onChange({ ...cmd, facing: v })}
            />
          </Row>
        </>
      )
    case 'setPartyFacing':
      return (
        <>
          <Row label="朝向">
            <Sel
              value={cmd.facing}
              options={FACINGS}
              onChange={(v) => onChange({ ...cmd, facing: v })}
            />
          </Row>
          <Row label="姿势帧">
            <Num
              value={cmd.gesture ?? 0}
              onChange={(n) => onChange({ ...cmd, gesture: n > 0 ? n : undefined })}
            />
          </Row>
        </>
      )
    case 'moveParty':
      return (
        <>
          <Row label="col">
            <Num
              value={cmd.to.col}
              onChange={(n) => onChange({ ...cmd, to: { ...cmd.to, col: n } })}
            />
          </Row>
          <Row label="row">
            <Num
              value={cmd.to.row}
              onChange={(n) => onChange({ ...cmd, to: { ...cmd.to, row: n } })}
            />
          </Row>
          <Row label="速度">
            <Sel
              value={cmd.speed}
              options={SPEEDS}
              onChange={(v) => onChange({ ...cmd, speed: v })}
            />
          </Row>
        </>
      )
    case 'nudgeParty':
      return (
        <>
          <Row label="dx(px)">
            <Num value={cmd.dx} onChange={(n) => onChange({ ...cmd, dx: n })} />
          </Row>
          <Row label="dy(px)">
            <Num value={cmd.dy} onChange={(n) => onChange({ ...cmd, dy: n })} />
          </Row>
          <Row label="层号">
            <Num value={cmd.layer ?? 0} onChange={(n) => onChange({ ...cmd, layer: n })} />
          </Row>
          <Row label="朝向">
            <DsSelect
              size="compact"
              value={cmd.facing ?? ''}
              options={[
                { value: '', label: '保持' },
                ...FACINGS.map((facing) => ({ value: facing, label: facing })),
              ]}
              onValueChange={(value) => {
                const facing = FACINGS.find((option) => option === value)
                onChange({ ...cmd, facing })
              }}
            />
          </Row>
        </>
      )
    case 'setActorSprite':
    case 'setActorAppearance': {
      const actorChoices = references.choices('actor')
      const spriteChoices = references.choices('sprite')
      const actorField = (
        <Row label="角色">
          {actorChoices.length ? (
            <NamedIdPicker
              value={cmd.actor}
              choices={actorChoices}
              kindLabel="角色"
              inputName="script-actor"
              onChange={(actor) => onChange({ ...cmd, actor })}
            />
          ) : (
            <Txt value={cmd.actor} onChange={(actor) => onChange({ ...cmd, actor })} />
          )}
        </Row>
      )
      if (cmd.kind === 'setActorSprite')
        return (
          <>
            {actorField}
            <Row label="大世界精灵">
              {spriteChoices.length ? (
                <NamedIdPicker
                  value={cmd.sprite}
                  choices={spriteChoices}
                  kindLabel="大世界精灵"
                  inputName="script-world-sprite"
                  onChange={(sprite) => onChange({ ...cmd, sprite })}
                />
              ) : (
                <Txt value={cmd.sprite} onChange={(sprite) => onChange({ ...cmd, sprite })} />
              )}
            </Row>
          </>
        )
      return (
        <>
          {actorField}
          <Row label="大世界精灵">
            {cmd.spriteId !== undefined && spriteChoices.length ? (
              <span className="cf-ref-row">
                <NamedIdPicker
                  value={cmd.spriteId}
                  choices={spriteChoices}
                  kindLabel="大世界精灵"
                  inputName="script-world-sprite"
                  onChange={(spriteId) => onChange({ ...cmd, spriteId })}
                />
                <DsButton
                  size="compact"
                  variant="quiet"
                  onClick={() => onChange({ ...cmd, spriteId: undefined })}
                >
                  不修改
                </DsButton>
              </span>
            ) : (
              <DsSelect
                size="compact"
                value={cmd.spriteId ?? ''}
                options={[
                  { value: '', label: '不修改' },
                  ...spriteChoices.map((sprite) => ({
                    value: sprite.id,
                    label: `${sprite.name}（${sprite.id}）`,
                  })),
                ]}
                onValueChange={(spriteId) => onChange({ ...cmd, spriteId: spriteId || undefined })}
              />
            )}
          </Row>
          <Row label="对话立绘">
            <ImageAssetPicker
              value={cmd.portrait}
              kind="portrait"
              catalog={assetCatalog}
              reader={assetReader}
              allowUnset
              showThumbnail={false}
              ariaLabel="角色形象切换立绘"
              onOpenAsset={onOpenImage}
              onChange={(portrait) => onChange({ ...cmd, portrait })}
            />
          </Row>
          <Row label="战斗形象">
            <BattleSpritePicker
              value={cmd.battleSprite}
              definitions={battleSprites}
              kind="player-fighter"
              allowUnset
              onChange={(battleSprite) =>
                onChange({ ...cmd, battleSprite: battleSprite || undefined })
              }
              onOpenDefinition={onOpenBattleSprite}
              ariaLabel="剧情角色战斗形象"
            />
          </Row>
        </>
      )
    }
    case 'loadScene': {
      const target = scenes.find((s) => s.id === cmd.scene)
      const entries = Object.entries(target?.entries ?? {})
      const placement: LoadSceneTarget = cmd.entryId
        ? { mode: 'entry', entryId: cmd.entryId }
        : cmd.pos === 'current'
          ? { mode: 'current' }
          : cmd.pos
            ? { mode: 'pos', pos: cmd.pos }
            : { mode: 'default' }
      const coordinates = placement.mode === 'pos' ? placement.pos : undefined
      const rebuild = (targetMode: LoadSceneTarget) =>
        makeLoadScene(cmd.scene, targetMode, cmd.facing, cmd.transition)
      return (
        <>
          <Row label="目标场景">
            <DsSelect
              size="compact"
              value={cmd.scene}
              options={[
                ...(!target ? [{ value: cmd.scene, label: `${cmd.scene} (不在索引)` }] : []),
                ...scenes.map((sceneOption) => ({
                  value: sceneOption.id,
                  label: sceneOption.id,
                })),
              ]}
              onValueChange={(sceneId) => onChange(retargetLoadScene(cmd, sceneId))}
            />
          </Row>
          <Row label="落点">
            <DsSelect
              aria-label="落点模式"
              size="compact"
              value={placement.mode}
              options={[
                { value: 'default', label: '默认落点' },
                { value: 'entry', label: '命名落点', disabled: !entries.length },
                { value: 'pos', label: '临时坐标' },
                { value: 'current', label: '沿用当前脚点' },
              ]}
              onValueChange={(mode) => {
                if (mode === 'default' || mode === 'current') onChange(rebuild({ mode }))
                if (mode === 'entry' && entries[0])
                  onChange(rebuild({ mode, entryId: entries[0][0] }))
                if (mode === 'pos')
                  onChange(
                    rebuild({ mode, pos: target?.entry.pos ?? { col: 0, row: 0, height: 0 } }),
                  )
              }}
            />
          </Row>
          {cmd.entryId && (
            <Row label="命名落点">
              <DsSelect
                size="compact"
                value={cmd.entryId}
                options={[
                  ...(!entries.some(([id]) => id === cmd.entryId)
                    ? [{ value: cmd.entryId, label: `${cmd.entryId} (缺失)` }]
                    : []),
                  ...entries.map(([id, entry]) => ({
                    value: id,
                    label: `${entry.label || id} · ${id} (${entry.pos.col},${entry.pos.row},h${entry.pos.height ?? 0})`,
                  })),
                ]}
                onValueChange={(entryId) => onChange(rebuild({ mode: 'entry', entryId }))}
              />
            </Row>
          )}
          {coordinates && (
            <Row label="col / row / h">
              <Num
                value={coordinates.col}
                onChange={(n) =>
                  onChange(rebuild({ mode: 'pos', pos: { ...coordinates, col: n } }))
                }
              />
              <Num
                value={coordinates.row}
                onChange={(n) =>
                  onChange(rebuild({ mode: 'pos', pos: { ...coordinates, row: n } }))
                }
              />
              <Num
                value={coordinates.height ?? 0}
                onChange={(n) =>
                  onChange(rebuild({ mode: 'pos', pos: { ...coordinates, height: n } }))
                }
              />
            </Row>
          )}
          <Row label="朝向">
            <DsSelect
              size="compact"
              value={cmd.facing ?? ''}
              options={[
                { value: '', label: '(保持)' },
                ...FACINGS.map((facing) => ({ value: facing, label: facing })),
              ]}
              onValueChange={(value) => {
                const facing = FACINGS.find((option) => option === value)
                onChange(makeLoadScene(cmd.scene, placement, facing, cmd.transition))
              }}
            />
          </Row>
          <Row label="画面过渡">
            <span className="hint2">
              {cmd.transition?.kind === 'source'
                ? `源时序：淡出 ${cmd.transition.outMs}ms / 淡入 ${cmd.transition.inMs}ms`
                : '现代过渡：淡出 260ms / 淡入 260ms'}
            </span>
            {cmd.transition?.kind === 'source' && (
              <DsButton
                size="compact"
                variant="secondary"
                onClick={() => onChange({ ...cmd, transition: undefined })}
              >
                改用现代过渡
              </DsButton>
            )}
          </Row>
        </>
      )
    }
  }
}
