import {
  type AssetCatalogV1,
  findAssetRecord,
  mapInstanceTilesetId,
  type StampTemplate,
} from '@type-pal/content'
import {
  type AssetBase,
  bakeFrame,
  latticeCenter,
  projectMapTileBlitRect,
  type RleFrame,
  type TilesetDef,
} from '@type-pal/reforge'
import { useEffect, useRef, useState } from 'react'
import type { EditorAssetReader } from '../core/editor-asset-reader.js'
import { loadStampPreviewAssets, type StampPreviewAssets } from './stamp-preview-assets.js'

const THUMBNAIL_SIZE = 34

function drawThumbnail(
  canvas: HTMLCanvasElement,
  template: StampTemplate,
  assets: StampPreviewAssets,
): void {
  const context = canvas.getContext('2d')
  if (!context) return
  const anchor = latticeCenter(template.anchor)
  let minX = anchor.x - 18
  let minY = anchor.y - 10
  let maxX = anchor.x + 18
  let maxY = anchor.y + 10
  const members: { frame: RleFrame; rect: ReturnType<typeof projectMapTileBlitRect> }[] = []
  // Layer, row and column are already traversed in storage draw order.
  for (const layer of template.layers) {
    for (let row = 0; row < template.height * 2; row++) {
      for (let col = 0; col < template.width; col++) {
        const tileId = layer.tiles[row]?.[col]
        if (tileId == null) continue
        const tilesetId = mapInstanceTilesetId(template, layer, row, col)
        const frame = tilesetId ? assets.tilesets.get(tilesetId)?.get(tileId) : undefined
        if (!frame) continue
        const rect = projectMapTileBlitRect({ row, col }, frame)
        members.push({ frame, rect })
        // A dense author template can exceed the limit for spreading function arguments.
        minX = Math.min(minX, rect.x)
        minY = Math.min(minY, rect.y)
        maxX = Math.max(maxX, rect.x + rect.width)
        maxY = Math.max(maxY, rect.y + rect.height)
      }
    }
  }
  const padding = 18
  minX -= padding
  minY -= padding
  maxX += padding
  maxY += padding
  const naturalWidth = maxX - minX
  const naturalHeight = maxY - minY
  const scale = Math.min(THUMBNAIL_SIZE / naturalWidth, THUMBNAIL_SIZE / naturalHeight, 2)
  canvas.width = THUMBNAIL_SIZE
  canvas.height = THUMBNAIL_SIZE
  context.imageSmoothingEnabled = false
  context.setTransform(
    scale,
    0,
    0,
    scale,
    (THUMBNAIL_SIZE - naturalWidth * scale) / 2 - minX * scale,
    (THUMBNAIL_SIZE - naturalHeight * scale) / 2 - minY * scale,
  )
  const bakedFrames = new Map<RleFrame, ReturnType<typeof bakeFrame>>()
  for (const { frame, rect } of members) {
    let baked = bakedFrames.get(frame)
    if (!baked) {
      baked = bakeFrame(frame, assets.palette)
      bakedFrames.set(frame, baked)
    }
    context.drawImage(baked, rect.x, rect.y)
  }
  context.beginPath()
  context.arc(anchor.x, anchor.y, 5, 0, Math.PI * 2)
  context.fillStyle = '#59d8ff'
  context.fill()
  context.strokeStyle = '#07131d'
  context.stroke()
}

export function StampMiniPreview(props: {
  template: StampTemplate
  tilesets: readonly TilesetDef[]
  assetReader: EditorAssetReader
  assetCatalog: AssetCatalogV1
  assetBase: AssetBase
}) {
  const { template, tilesets, assetReader, assetCatalog, assetBase } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [assets, setAssets] = useState<StampPreviewAssets>()
  useEffect(() => {
    let alive = true
    setAssets(undefined)
    const requests = template.tilesetRefs.flatMap((id) => {
      const tileset = tilesets.find((candidate) => candidate.id === id)
      const record = tileset && findAssetRecord(assetCatalog, tileset.asset)
      return tileset && record ? [{ id, asset: tileset.asset, revision: record.sha256 }] : []
    })
    if (requests.length === template.tilesetRefs.length)
      void loadStampPreviewAssets(assetBase, assetReader, requests).then(
        (value) => {
          if (alive) setAssets(value)
        },
        () => {
          // List thumbnails stay blank when their media is unavailable.
        },
      )
    return () => {
      alive = false
    }
  }, [assetBase, assetCatalog, assetReader, template.tilesetRefs, tilesets])
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (assets) drawThumbnail(canvas, template, assets)
    else canvas.width = THUMBNAIL_SIZE
  }, [assets, template])
  return (
    <canvas
      ref={canvasRef}
      width={THUMBNAIL_SIZE}
      height={THUMBNAIL_SIZE}
      role="img"
      aria-label={`${template.name} 缩略图`}
    />
  )
}
