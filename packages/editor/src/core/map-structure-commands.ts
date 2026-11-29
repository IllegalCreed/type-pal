import type { IsometricMapLayer, ProjectMap } from '@type-pal/reforge'
import {
  insertProjectMapLayer,
  moveProjectMapLayer,
  removeProjectMapLayer,
  updateProjectMapLayer,
} from '@type-pal/reforge'
import type { Command } from './command-contract.js'
import type { EditorState } from './edit-session.js'
import { mapDocumentById } from './map-documents.js'
import {
  resolveStampStructureOperation,
  type StampStructureResolutionOptions,
} from './stamp-lifecycle.js'
import { inheritStampPlacementIndex } from './stamp-ownership.js'

export class AddProjectMapLayerCommand implements Command {
  readonly label = '新增地图层'
  private readonly layer: IsometricMapLayer
  private insertedIndex: number | undefined

  constructor(
    private readonly mapId: string,
    layer: IsometricMapLayer,
    private readonly index?: number,
  ) {
    this.layer = structuredClone(layer)
  }

  apply(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map) return state
    if (this.insertedIndex === undefined)
      this.insertedIndex = Math.max(0, Math.min(this.index ?? map.layers.length, map.layers.length))
    const next = insertProjectMapLayer(map, this.layer, this.insertedIndex)
    inheritStampPlacementIndex(map, next)
    return next === map ? state : { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }

  invert(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map) return state
    const next = removeProjectMapLayer(map, this.layer.id)
    inheritStampPlacementIndex(map, next)
    return next === map ? state : { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }
}

export class RemoveProjectMapLayerCommand implements Command {
  readonly label = '删除地图层'
  private prev: ProjectMap | undefined

  constructor(
    private readonly mapId: string,
    private readonly layerId: string,
    private readonly stampOptions: StampStructureResolutionOptions = {},
  ) {}

  apply(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map || map.layers.length <= 1) return state
    const next = resolveStampStructureOperation(
      map,
      { kind: 'remove-layer', layerId: this.layerId },
      this.stampOptions,
    )
    if (next !== map && !this.prev) this.prev = map
    return next === map ? state : { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }

  invert(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map || !this.prev) return state
    return { ...state, maps: { ...state.maps, [this.mapId]: this.prev } }
  }
}

export class MoveProjectMapLayerCommand implements Command {
  readonly label = '重排地图层'
  private fromIndex: number | undefined

  constructor(
    private readonly mapId: string,
    private readonly layerId: string,
    private readonly toIndex: number,
  ) {}

  apply(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map) return state
    if (this.fromIndex === undefined)
      this.fromIndex = map.layers.findIndex((l) => l.id === this.layerId)
    const next = moveProjectMapLayer(map, this.layerId, this.toIndex)
    inheritStampPlacementIndex(map, next)
    return next === map ? state : { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }

  invert(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map || this.fromIndex === undefined || this.fromIndex < 0) return state
    const next = moveProjectMapLayer(map, this.layerId, this.fromIndex)
    inheritStampPlacementIndex(map, next)
    return next === map ? state : { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }
}

export class UpdateProjectMapLayerCommand implements Command {
  readonly label = '修改地图层'
  private readonly name: string | undefined
  private previousName: string | undefined

  constructor(
    private readonly mapId: string,
    private readonly layerId: string,
    patch: Partial<Pick<IsometricMapLayer, 'name'>>,
  ) {
    this.name = patch.name
  }

  apply(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    const layer = map?.layers.find((candidate) => candidate.id === this.layerId)
    if (!map || !layer || this.name === undefined || layer.name === this.name) return state
    this.previousName ??= layer.name
    const next = updateProjectMapLayer(map, this.layerId, { name: this.name })
    inheritStampPlacementIndex(map, next)
    return { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }

  invert(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map || this.previousName === undefined) return state
    const next = updateProjectMapLayer(map, this.layerId, { name: this.previousName })
    inheritStampPlacementIndex(map, next)
    return {
      ...state,
      maps: {
        ...state.maps,
        [this.mapId]: next,
      },
    }
  }
}

/** 裁剪以左上为锚。保留不可变的原图，撤销时能恢复被裁掉的内容。 */
export class ResizeProjectMapCommand implements Command {
  readonly label = '改图尺寸'
  private prev: ProjectMap | undefined

  constructor(
    private readonly mapId: string,
    private readonly width: number,
    private readonly height: number,
    private readonly stampOptions: StampStructureResolutionOptions = {},
  ) {}

  apply(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map) return state
    const next = resolveStampStructureOperation(
      map,
      { kind: 'resize', width: this.width, height: this.height },
      this.stampOptions,
    )
    if (next === map) return state
    if (!this.prev) this.prev = map
    return { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }

  invert(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map || !this.prev) return state
    return { ...state, maps: { ...state.maps, [this.mapId]: this.prev } }
  }
}
