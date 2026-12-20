import {
  type ActorDef,
  type AssetCatalogV1,
  findAssetRecord,
  type ItemData,
} from '@type-pal/content'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import { ImageAssetThumbnail } from './ImageAssetPicker.js'

export function itemPickerText(item: ItemData) {
  const abilities = [
    item.equip ? '装备' : '',
    item.use ? '使用' : '',
    item.throw ? '投掷' : '',
  ].filter(Boolean)
  const ability = abilities.length ? abilities.join(' / ') : undefined
  // 只显示最末一条非空说明，较早的文字和能力仍可检索。
  const lines = item.desc ?? []
  let description = ability ?? '暂无说明'
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!.trim()
    if (line) {
      description = line
      break
    }
  }
  return { ability, description, searchText: ability ? [...lines, ability] : lines }
}

function ThumbnailFallback(props: { label: '无图' | '缺图'; ariaLabel: string }) {
  return (
    <span
      className="ds-add-picker-option__thumbnail ds-add-picker-option__thumbnail--empty"
      role="img"
      aria-label={props.ariaLabel}
    >
      {props.label}
    </span>
  )
}

export function ItemPickerThumbnail(props: {
  item: ItemData
  catalog?: AssetCatalogV1
  reader?: EditorAssetReader
}) {
  const { item, catalog, reader } = props
  const record = item.icon && catalog ? findAssetRecord(catalog, item.icon) : undefined
  if (!item.icon || !reader || record?.kind !== 'item-icon') {
    return (
      <ThumbnailFallback
        label={item.icon ? '缺图' : '无图'}
        ariaLabel={item.icon ? `${item.name}的物品图标缺失` : `${item.name}没有物品图标`}
      />
    )
  }
  return (
    <ImageAssetThumbnail
      asset={item.icon}
      kind="item-icon"
      reader={reader}
      revision={record.sha256}
      alt=""
      className="ds-add-picker-option__thumbnail"
    />
  )
}

export function ActorPickerThumbnail(props: {
  actor: ActorDef
  actorName: string
  catalog?: AssetCatalogV1
  reader?: EditorAssetReader
}) {
  const { actor, actorName, catalog, reader } = props
  const faceRecord = actor.face && catalog ? findAssetRecord(catalog, actor.face) : undefined
  const portrait = actor.portraits?.default
  const portraitRecord = portrait && catalog ? findAssetRecord(catalog, portrait) : undefined
  if (reader && actor.face && faceRecord?.kind === 'face') {
    return (
      <ImageAssetThumbnail
        asset={actor.face}
        kind="face"
        reader={reader}
        revision={faceRecord.sha256}
        alt=""
        className="ds-add-picker-option__thumbnail"
      />
    )
  }
  if (reader && portrait && portraitRecord?.kind === 'portrait') {
    return (
      <ImageAssetThumbnail
        asset={portrait}
        kind="portrait"
        reader={reader}
        revision={portraitRecord.sha256}
        alt=""
        className="ds-add-picker-option__thumbnail"
      />
    )
  }
  return (
    <ThumbnailFallback
      label={actor.face || portrait ? '缺图' : '无图'}
      ariaLabel={
        actor.face || portrait ? `${actorName}的角色缩略图缺失` : `${actorName}没有角色缩略图`
      }
    />
  )
}
