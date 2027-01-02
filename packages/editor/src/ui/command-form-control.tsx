import type {
  AmbienceDef,
  AssetCatalogV1,
  ShopDef,
  TeleportOutPresentation,
  WorldVariableRegistryV1,
} from '@type-pal/content'
import type { AudioAssetReader } from '@type-pal/reforge'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import type { ScriptReferenceCatalog } from '../core/script-reference-catalog.js'
import type { AuthorFormCommand } from './command-form-contract.js'
import { Num, Row, Sel, Txt, WorldVariablePicker } from './command-form-controls.js'
import { DsSelect } from './design-system/index.js'
import { MusicPicker } from './MusicPicker.js'
import { NamedIdPicker } from './NamedIdPicker.js'
import { SoundPicker } from './SoundPicker.js'

interface ControlCommandFormProps {
  command: AuthorFormCommand<'control'>
  assetCatalog: AssetCatalogV1
  audioResolver: AudioAssetReader
  assetReader: EditorAssetReader
  ambiences?: AmbienceDef[]
  shops?: ShopDef[]
  references: ScriptReferenceCatalog
  worldVariables?: WorldVariableRegistryV1
  onOpenWorldVariable?: (id: string) => void
  onOpenSound?: (id: string) => void
  onChange: (next: AuthorFormCommand<'control'>) => void
}

export function PartyPanField({
  carryParty,
  onChange,
}: {
  carryParty?: true
  onChange: (next: true | undefined) => void
}) {
  return (
    <Row label="队伍画面">
      <DsSelect
        size="compact"
        value={carryParty ? 'carry' : 'stay'}
        options={[
          { value: 'stay', label: '留在原地' },
          { value: 'carry', label: '随镜头移动' },
        ]}
        onValueChange={(mode) => onChange(mode === 'carry' ? true : undefined)}
      />
    </Row>
  )
}

export function TeleportArrivalFields({
  arrival,
  catalog,
  reader,
  onOpenSound,
  onChange,
}: {
  arrival: TeleportOutPresentation
  catalog: AssetCatalogV1
  reader: EditorAssetReader
  onOpenSound?: (id: string) => void
  onChange: (patch: TeleportOutPresentation) => void
}) {
  return (
    <>
      <Row label="落地队形">
        <Sel
          value={arrival.gatherParty ? 'gathered' : 'default'}
          options={['default', 'gathered']}
          labels={['场景默认', '聚拢到队首']}
          onChange={(value) => onChange({ gatherParty: value === 'gathered' || undefined })}
        />
      </Row>
      <Row label="落地音效">
        <SoundPicker
          catalog={catalog}
          reader={reader}
          value={arrival.arrivalSound}
          allowUnset
          ariaLabel="落地音效"
          onChange={(arrivalSound) => onChange({ arrivalSound })}
          onOpenAsset={onOpenSound}
        />
      </Row>
    </>
  )
}

/** Edits variable, inventory, resource and camera fields within the current command draft. */
export function ControlCommandForm(props: ControlCommandFormProps) {
  const {
    command: cmd,
    assetCatalog,
    audioResolver,
    assetReader,
    ambiences,
    shops,
    references,
    worldVariables,
    onOpenWorldVariable,
    onOpenSound,
    onChange,
  } = props

  switch (cmd.kind) {
    case 'setFlag':
      return (
        <>
          <Row label="开关名">
            <WorldVariablePicker
              value={cmd.flag}
              kind="flag"
              variables={worldVariables}
              onChange={(flag) => onChange({ ...cmd, flag })}
              onOpen={onOpenWorldVariable}
            />
          </Row>
          <Row label="设为">
            <Sel
              value={cmd.value ? 'true' : 'false'}
              options={['true', 'false']}
              onChange={(v) => onChange({ ...cmd, value: v === 'true' })}
            />
          </Row>
        </>
      )
    case 'setVar':
      return (
        <>
          <Row label="变量名">
            <WorldVariablePicker
              value={cmd.var}
              kind="number"
              variables={worldVariables}
              onChange={(variable) => onChange({ ...cmd, var: variable })}
              onOpen={onOpenWorldVariable}
            />
          </Row>
          <Row label="设为">
            <Num value={cmd.value} onChange={(n) => onChange({ ...cmd, value: n })} />
          </Row>
        </>
      )
    case 'addVar':
      return (
        <>
          <Row label="变量名">
            <WorldVariablePicker
              value={cmd.var}
              kind="number"
              variables={worldVariables}
              onChange={(variable) => onChange({ ...cmd, var: variable })}
              onOpen={onOpenWorldVariable}
            />
          </Row>
          <Row label="增减">
            <Num value={cmd.delta} onChange={(delta) => onChange({ ...cmd, delta })} />
          </Row>
        </>
      )
    case 'playSound':
      return (
        <Row label="音效">
          <SoundPicker
            value={cmd.asset}
            onChange={(asset) => {
              if (asset) onChange({ ...cmd, asset })
            }}
            catalog={assetCatalog}
            reader={assetReader}
            onOpenAsset={onOpenSound}
          />
        </Row>
      )
    case 'playMusic':
      return (
        <Row label="音乐">
          <MusicPicker
            value={cmd.asset}
            onChange={(asset) => {
              if (typeof asset === 'string') onChange({ ...cmd, asset })
            }}
            catalog={assetCatalog}
            resolver={audioResolver}
          />
        </Row>
      )
    case 'openShop':
      return (
        <>
          <Row label="店铺">
            {shops?.length ? (
              <Sel
                value={String(cmd.shop)}
                options={shops.map((x) => String(x.id))}
                labels={shops.map((x) => `店 ${x.id}(${x.items.length} 货)`)}
                onChange={(v) => onChange({ ...cmd, shop: Number(v) })}
              />
            ) : (
              <Num value={cmd.shop} onChange={(n) => onChange({ ...cmd, shop: n })} />
            )}
          </Row>
          <Row label="模式">
            <Sel
              value={cmd.mode}
              options={['buy', 'sell']}
              labels={['买(店铺货单)', '卖(当铺收购)']}
              onChange={(v) => onChange({ ...cmd, mode: v })}
            />
          </Row>
        </>
      )
    case 'setAmbience':
      return (
        <>
          <Row label="氛围">
            {ambiences?.length ? (
              <NamedIdPicker
                value={cmd.ambience}
                choices={references.choices('ambience')}
                kindLabel="氛围"
                inputName="script-ambience"
                onChange={(ambience) => onChange({ ...cmd, ambience })}
              />
            ) : (
              <Txt value={cmd.ambience} onChange={(s) => onChange({ ...cmd, ambience: s })} />
            )}
          </Row>
          <Row label="渐变等待（毫秒）">
            <Num
              value={cmd.fadeMs ?? 0}
              onChange={(ms) =>
                onChange(
                  ms > 0 ? { ...cmd, fadeMs: ms } : { kind: 'setAmbience', ambience: cmd.ambience },
                )
              }
            />
            <span>填 0 时按默认速度切换，剧情同时继续。</span>
          </Row>
        </>
      )
    case 'giveMoney':
      return (
        <Row label="增减钱">
          <Num value={cmd.delta} onChange={(n) => onChange({ ...cmd, delta: n })} />
        </Row>
      )
    case 'learnSkill':
      return (
        <>
          <Row label="原版角色槽位">
            <Num value={cmd.role} onChange={(role) => onChange({ ...cmd, role })} />
          </Row>
          <Row label="仙术">
            <NamedIdPicker
              value={cmd.skill}
              choices={references.choices('skill')}
              kindLabel="仙术"
              inputName="script-skill"
              onChange={(skill) => onChange({ ...cmd, skill })}
            />
          </Row>
          <p className="cf-warn">
            角色仍使用原版数字槽位；它不是新项目可用的稳定角色引用，已纳入脚本模型现代化整改。
          </p>
        </>
      )
    case 'giveItem':
    case 'loseItem':
      return (
        <>
          <Row label="物品">
            <NamedIdPicker
              value={cmd.itemId}
              choices={references.choices('item')}
              kindLabel="物品"
              inputName="script-item"
              onChange={(itemId) => onChange({ ...cmd, itemId })}
            />
          </Row>
          <Row label="数量">
            <Num
              value={cmd.count ?? 1}
              onChange={(n) => onChange({ ...cmd, count: n > 1 ? n : undefined })}
            />
          </Row>
        </>
      )
    case 'cameraPan':
      return (
        <>
          <Row label="dx">
            <Num value={cmd.dx} onChange={(n) => onChange({ ...cmd, dx: n })} />
          </Row>
          <Row label="dy">
            <Num value={cmd.dy} onChange={(n) => onChange({ ...cmd, dy: n })} />
          </Row>
          <Row label="帧数">
            <Num value={cmd.frames} onChange={(n) => onChange({ ...cmd, frames: n })} />
          </Row>
          <Row label="镜头起步">
            <DsSelect
              size="compact"
              value={cmd.startImmediately ? 'current' : 'next'}
              options={[
                { value: 'next', label: '下一运行帧' },
                { value: 'current', label: '与场景动作同帧' },
              ]}
              onValueChange={(mode) =>
                onChange({ ...cmd, startImmediately: mode === 'current' ? true : undefined })
              }
            />
          </Row>
        </>
      )
    case 'clearDialog':
      return (
        <Row label="清屏后队伍">
          <Sel
            value={cmd.settleParty ? 'stop' : 'keep'}
            options={['keep', 'stop']}
            labels={['保持原姿势', '原地站定']}
            onChange={(value) => onChange({ ...cmd, settleParty: value === 'stop' || undefined })}
          />
        </Row>
      )
  }
}
