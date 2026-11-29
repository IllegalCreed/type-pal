import { gridToPixel } from '@type-pal/content'
import { latticeCenter } from '@type-pal/reforge'
import { mapBoxOf, type StageView } from '../scene-stage.js'

/** Derive the map workbench pointer coordinates for its initial fit. */
export function fittedMapTestView(
  map: { width: number; height: number },
  size: { w: number; h: number },
): StageView {
  const box = mapBoxOf(map, undefined)
  const width = Math.max(1, box.maxX - box.minX)
  const height = Math.max(1, box.maxY - box.minY)
  const zoom = Math.max(0.05, Math.min(size.w / width, size.h / height, 3))
  return {
    zoom,
    panX: box.minX - (size.w / zoom - width) / 2,
    panY: box.minY - (size.h / zoom - height) / 2,
  }
}

/** ProjectMap 错排格中心 → 画布 client 坐标（rect 原点 0,0、1:1 缩放，见安装注释）。 */
export function mapCellClient(
  cell: { row: number; col: number },
  view: StageView,
): { clientX: number; clientY: number } {
  const center = latticeCenter(cell)
  return {
    clientX: (center.x - view.panX) * view.zoom,
    clientY: (center.y - view.panY) * view.zoom,
  }
}

/** SceneCanvas 菱形轴格（gridToPixel 像素点）→ 画布 client 坐标。 */
export function sceneGridClient(
  cell: { col: number; row: number },
  view: StageView,
): { clientX: number; clientY: number } {
  const point = gridToPixel({ col: cell.col, row: cell.row, height: 0 })
  return {
    clientX: (point.x - view.panX) * view.zoom,
    clientY: (point.y - view.panY) * view.zoom,
  }
}
