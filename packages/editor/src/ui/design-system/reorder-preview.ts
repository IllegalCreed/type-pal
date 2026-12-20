import { type DsReorderStrategy, reorderDsItems } from './reorder-keys.js'

export type DsReorderOrientation = 'vertical' | 'horizontal'

export interface ReorderGeometry {
  keys: readonly string[]
  fromIndex: number
  sourceKey: string
  projectedIndex: number
  layouts: ReadonlyMap<string, ReorderItemLayout>
}

export interface ReorderItemLayout {
  left: number
  top: number
  width: number
  height: number
}

export interface ReorderPreviewOffset {
  x: number
  y: number
}

interface ReorderPreviewPlaceholder extends ReorderItemLayout {
  gapBefore: number
}

export interface ReorderPreviewProjection {
  offsets: ReadonlyMap<string, ReorderPreviewOffset>
  placeholder?: ReorderPreviewPlaceholder
}

export function projectReorderPreview(
  snapshot: ReorderGeometry,
  strategy: DsReorderStrategy,
  orientation: DsReorderOrientation,
  toIndex: number,
  pointerDelta?: ReorderPreviewOffset,
  viewportShift: ReorderPreviewOffset = { x: 0, y: 0 },
): ReorderPreviewProjection {
  const projectedIndex = Math.max(0, Math.min(snapshot.keys.length - 1, toIndex))
  const projectedKeys = reorderDsItems(
    snapshot.keys,
    { fromIndex: snapshot.fromIndex, toIndex: projectedIndex },
    strategy,
  )

  const first = snapshot.layouts.get(snapshot.keys[0]!)
  if (!first) {
    return {
      offsets: new Map(pointerDelta ? [[snapshot.sourceKey, pointerDelta]] : []),
    }
  }
  const axisStart =
    orientation === 'vertical' ? first.top + viewportShift.y : first.left + viewportShift.x
  const positionalGaps = snapshot.keys.slice(0, -1).map((key, index) => {
    const current = snapshot.layouts.get(key)
    const next = snapshot.layouts.get(snapshot.keys[index + 1]!)
    if (!current || !next) return 0
    const gap =
      orientation === 'vertical'
        ? next.top - (current.top + current.height)
        : next.left - (current.left + current.width)
    return Number.isFinite(gap) ? Math.max(0, gap) : 0
  })
  const offsets = new Map<string, ReorderPreviewOffset>()
  let cursor = axisStart
  let placeholder: ReorderPreviewPlaceholder | undefined
  for (const [slot, key] of projectedKeys.entries()) {
    const layout = snapshot.layouts.get(key)
    if (!layout) continue
    const originalStart =
      orientation === 'vertical' ? layout.top + viewportShift.y : layout.left + viewportShift.x
    const delta = cursor - originalStart
    offsets.set(key, orientation === 'vertical' ? { x: 0, y: delta } : { x: delta, y: 0 })
    if (key === snapshot.sourceKey) {
      placeholder = {
        left: layout.left + viewportShift.x + (orientation === 'horizontal' ? delta : 0),
        top: layout.top + viewportShift.y + (orientation === 'vertical' ? delta : 0),
        width: layout.width,
        height: layout.height,
        gapBefore: slot > 0 ? (positionalGaps[slot - 1] ?? 0) : 0,
      }
    }
    cursor +=
      (orientation === 'vertical' ? layout.height : layout.width) + (positionalGaps[slot] ?? 0)
  }
  if (pointerDelta)
    offsets.set(snapshot.sourceKey, {
      x: pointerDelta.x - viewportShift.x,
      y: pointerDelta.y - viewportShift.y,
    })
  return { offsets, ...(placeholder ? { placeholder } : {}) }
}

function snapshotContainsPoint(
  snapshot: ReorderGeometry,
  clientX: number,
  clientY: number,
  viewportShift: ReorderPreviewOffset,
): boolean {
  // The original envelope includes gaps between rows, even when the source floats away.
  let left = Infinity,
    top = Infinity,
    right = -Infinity,
    bottom = -Infinity
  for (const box of snapshot.layouts.values()) {
    left = Math.min(left, box.left)
    top = Math.min(top, box.top)
    right = Math.max(right, box.left + box.width)
    bottom = Math.max(bottom, box.top + box.height)
  }
  return (
    clientX >= left + viewportShift.x &&
    clientX <= right + viewportShift.x &&
    clientY >= top + viewportShift.y &&
    clientY <= bottom + viewportShift.y
  )
}

function insertIndexAtCoordinate(
  snapshot: ReorderGeometry,
  orientation: DsReorderOrientation,
  coordinate: number,
  viewportShift: ReorderPreviewOffset,
): number {
  const currentProjection = projectReorderPreview(
    snapshot,
    'insert',
    orientation,
    snapshot.projectedIndex,
    undefined,
    viewportShift,
  )
  let index = 0
  for (const key of snapshot.keys) {
    if (key === snapshot.sourceKey) continue
    const layout = snapshot.layouts.get(key)
    if (!layout) continue
    const offset = currentProjection.offsets.get(key) ?? { x: 0, y: 0 }
    const midpoint =
      orientation === 'vertical'
        ? layout.top + viewportShift.y + offset.y + layout.height / 2
        : layout.left + viewportShift.x + offset.x + layout.width / 2
    if (coordinate >= midpoint) index += 1
  }
  return Math.max(0, Math.min(snapshot.keys.length - 1, index))
}

function swapIndexAtCoordinate(
  snapshot: ReorderGeometry,
  orientation: DsReorderOrientation,
  coordinate: number,
  viewportShift: ReorderPreviewOffset,
): number {
  let closest = snapshot.fromIndex
  let closestDistance = Number.POSITIVE_INFINITY
  snapshot.keys.forEach((key, index) => {
    const layout = snapshot.layouts.get(key)
    if (!layout) return
    const midpoint =
      orientation === 'vertical'
        ? layout.top + viewportShift.y + layout.height / 2
        : layout.left + viewportShift.x + layout.width / 2
    const distance = Math.abs(coordinate - midpoint)
    if (distance < closestDistance) {
      closest = index
      closestDistance = distance
    }
  })
  return closest
}

export function targetAtPoint(
  snapshot: ReorderGeometry,
  orientation: DsReorderOrientation,
  strategy: DsReorderStrategy,
  clientX: number,
  clientY: number,
  shift: ReorderPreviewOffset,
): number | undefined {
  if (!snapshotContainsPoint(snapshot, clientX, clientY, shift)) return
  const coordinate = orientation === 'vertical' ? clientY : clientX
  return strategy === 'swap'
    ? swapIndexAtCoordinate(snapshot, orientation, coordinate, shift)
    : insertIndexAtCoordinate(snapshot, orientation, coordinate, shift)
}
