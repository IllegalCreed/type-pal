import { type GridPos, gridToPixel } from '@type-pal/content'
import type { ScriptMovementPreview } from '../core/script-movement-preview.js'

export const DEFAULT_PREVIEW_ZOOM = 2
export const ROUTE_COLORS = ['#78d8ff', '#ffbf69', '#b2ef8e', '#d6a4ff', '#ff91bc', '#71e5cc']

/** 预留上方图例与四边节点的空间。达到最小缩放后仍超出视口的路线可拖动查看。 */
export function fitScriptMovementPreview(
  preview: ScriptMovementPreview,
  size: { w: number; h: number },
): { center: { x: number; y: number }; zoom: number } | undefined {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const { nodes } of preview.tracks) {
    for (const { pos } of nodes) {
      const { x, y } = gridToPixel(pos)
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }
  if (minX === Infinity) return undefined
  const margin = 24
  const legend = 42
  const zoom = Math.max(
    0.04,
    Math.min(
      DEFAULT_PREVIEW_ZOOM,
      Math.max(1, size.w - 2 * margin) / Math.max(1, maxX - minX),
      Math.max(1, size.h - 2 * margin - legend) / Math.max(1, maxY - minY),
    ),
  )
  return { center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 - legend / (2 * zoom) }, zoom }
}

/** Use the renderer's actual camera and scale; route dots mark logical map coordinates. */
export function drawScriptMovementPreview(
  ctx: Pick<
    CanvasRenderingContext2D,
    | 'save'
    | 'restore'
    | 'lineJoin'
    | 'lineCap'
    | 'setLineDash'
    | 'beginPath'
    | 'moveTo'
    | 'lineTo'
    | 'strokeStyle'
    | 'lineWidth'
    | 'stroke'
    | 'closePath'
    | 'arc'
    | 'fillStyle'
    | 'fill'
    | 'font'
    | 'textAlign'
    | 'textBaseline'
    | 'fillText'
  >,
  preview: ScriptMovementPreview,
  camera: { x: number; y: number },
  zoom: number,
): void {
  if (preview.tracks.length === 0) return
  const screenPoint = (pos: GridPos) => {
    const pixel = gridToPixel(pos)
    return { x: (pixel.x - camera.x) * zoom, y: (pixel.y - camera.y) * zoom }
  }
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const [index, track] of preview.tracks.entries()) {
    const color = ROUTE_COLORS[index % ROUTE_COLORS.length] ?? '#78d8ff'
    for (const segment of track.segments) {
      const from = screenPoint(segment.from.pos)
      const to = screenPoint(segment.to.pos)
      ctx.setLineDash(segment.conditional ? [6, 4] : [])
      ctx.beginPath()
      ctx.moveTo(from.x, from.y)
      ctx.lineTo(to.x, to.y)
      ctx.strokeStyle = '#10151ce6'
      ctx.lineWidth = 5
      ctx.stroke()
      ctx.strokeStyle = color
      ctx.lineWidth = 2.5
      ctx.stroke()
    }
    for (const node of track.nodes) {
      const point = screenPoint(node.pos)
      const radius = node.kind === 'start' ? 4 : 9
      ctx.setLineDash(node.conditional ? [3, 2] : [])
      ctx.beginPath()
      if (node.kind === 'teleport') {
        ctx.moveTo(point.x, point.y - radius - 2)
        ctx.lineTo(point.x + radius + 2, point.y)
        ctx.lineTo(point.x, point.y + radius + 2)
        ctx.lineTo(point.x - radius - 2, point.y)
        ctx.closePath()
      } else ctx.arc(point.x, point.y, radius, 0, Math.PI * 2)
      ctx.fillStyle = node.conditional ? '#152536' : color
      ctx.fill()
      ctx.strokeStyle = node.conditional ? color : '#10151c'
      ctx.lineWidth = 2
      ctx.stroke()
      if (node.number !== undefined) {
        ctx.setLineDash([])
        ctx.font = 'bold 11px sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillStyle = node.conditional ? color : '#10151c'
        ctx.fillText(String(node.number), point.x, point.y + 0.5)
      }
    }
  }
  ctx.restore()
}
