import type { ProjectMap } from '@type-pal/reforge'
import type { MapHitScope, MapSelection, StampGroupCellSelection } from '../core/map-selection.js'
import type { MapTransformPlan } from '../core/map-transform.js'
import { drawMapSelectionOverlay, type MapOverlayView } from './map-selection-overlay.js'
import { drawStampPlacementSelectionOverlay } from './stamp-placement-selection-overlay.js'

interface SelectionRenderInput {
  map: ProjectMap
  view: MapOverlayView
  selection: MapSelection
  preview: MapSelection | undefined
  transform: Pick<MapTransformPlan, 'nextSelection' | 'conflicts'> | undefined
  hiddenLayerIds: ReadonlySet<string>
  lockedLayerIds: ReadonlySet<string>
  showCollision: boolean
  editingPlacementId: string | undefined
  editingSelection: StampGroupCellSelection | undefined
  activeLayerId: string
  hitScope: MapHitScope
}

export interface MapWorkspaceSelectionCache {
  canvas: HTMLCanvasElement
  input: SelectionRenderInput
}

/** A hover repaint can reuse these pixels while the selection, camera and group ownership agree. */
export function drawMapWorkspaceSelection(
  ctx: CanvasRenderingContext2D,
  input: SelectionRenderInput,
  previous?: MapWorkspaceSelectionCache,
): MapWorkspaceSelectionCache {
  const old = previous?.input
  const { width, height } = ctx.canvas
  const {
    map,
    view,
    selection,
    preview,
    transform,
    hiddenLayerIds,
    lockedLayerIds,
    showCollision,
    editingPlacementId,
    editingSelection,
    activeLayerId,
    hitScope,
  } = input
  if (
    previous &&
    old &&
    previous.canvas.width === width &&
    previous.canvas.height === height &&
    old.map === map &&
    old.view.zoom === view.zoom &&
    old.view.panX === view.panX &&
    old.view.panY === view.panY &&
    old.selection === selection &&
    old.preview === preview &&
    old.transform === transform &&
    old.hiddenLayerIds === hiddenLayerIds &&
    old.lockedLayerIds === lockedLayerIds &&
    old.showCollision === showCollision &&
    old.editingPlacementId === editingPlacementId &&
    old.editingSelection === editingSelection &&
    old.activeLayerId === activeLayerId &&
    old.hitScope === hitScope
  ) {
    ctx.drawImage(previous.canvas, 0, 0)
    return previous
  }

  const canvas = previous?.canvas ?? ctx.canvas.ownerDocument.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const overlay = canvas.getContext('2d')
  if (overlay) {
    if (selection.kind === 'stamp-placements') {
      drawStampPlacementSelectionOverlay(overlay, {
        map,
        placementIds: selection.placementIds,
        view,
        hiddenLayerIds,
        lockedLayerIds,
        showCollision,
        editingPlacementId,
        editingSelection:
          preview?.kind === 'cells' || preview?.kind === 'none' ? preview : editingSelection,
        activeLayerId,
      })
    } else if (preview) drawMapSelectionOverlay(overlay, preview, view, { tone: 'preview' })
    else drawMapSelectionOverlay(overlay, selection, view)

    if (transform) {
      drawMapSelectionOverlay(overlay, transform.nextSelection, view, { tone: 'preview' })
      if (transform.conflicts.length > 0) {
        const visualSlots = transform.conflicts.flatMap((conflict) =>
          conflict.channel === 'visual' && 'layerId' in conflict.ref ? [conflict.ref] : [],
        )
        const gridPoints = transform.conflicts.map(({ ref }) => ({ row: ref.row, col: ref.col }))
        drawMapSelectionOverlay(
          overlay,
          { kind: 'cells', visualSlots, gridPoints, hitScope },
          view,
          {
            tone: 'conflict',
          },
        )
      }
    }
  }
  ctx.drawImage(canvas, 0, 0)
  return { canvas, input }
}
