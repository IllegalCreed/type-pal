import type { Command } from './command-contract.js'
import type { EditorState } from './edit-session.js'
import { mapDocumentById } from './map-documents.js'
import {
  applyPreparedProjectMapPatch,
  cloneMapPatchPermission,
  cloneProjectMapPatch,
  type MapPatchPermissionSnapshot,
  type PreparedProjectMapPatch,
  type ProjectMapPatch,
  ProjectMapPatchError,
  preparedProjectMapPatchChanged,
  prepareProjectMapPatch,
} from './map-patch.js'

/** 一个地图操作只提交一次。完整前后通道值供同一条历史记录往返。 */
export class ApplyProjectMapPatchCommand implements Command {
  readonly label: string
  private readonly patch: ProjectMapPatch
  private readonly permission: MapPatchPermissionSnapshot
  private prepared: PreparedProjectMapPatch | undefined

  constructor(
    private readonly mapId: string,
    patch: ProjectMapPatch,
    permission: MapPatchPermissionSnapshot,
    label = '修改地图选区',
  ) {
    this.label = label
    this.patch = cloneProjectMapPatch(patch)
    this.permission = cloneMapPatchPermission(permission)
  }

  apply(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!map)
      throw new ProjectMapPatchError([
        { code: 'map-missing', message: `地图 "${this.mapId}" 尚未加载或不存在` },
      ])
    if (!this.prepared) this.prepared = prepareProjectMapPatch(map, this.patch, this.permission)
    if (!preparedProjectMapPatchChanged(this.prepared)) return state
    const next = applyPreparedProjectMapPatch(map, this.prepared, 'next')
    return next === map ? state : { ...state, maps: { ...state.maps, [this.mapId]: next } }
  }

  invert(state: EditorState): EditorState {
    const map = mapDocumentById(state.maps, this.mapId)
    if (!this.prepared || !preparedProjectMapPatchChanged(this.prepared)) return state
    if (!map)
      throw new ProjectMapPatchError([
        { code: 'map-missing', message: `地图 "${this.mapId}" 尚未加载或不存在` },
      ])
    const previous = applyPreparedProjectMapPatch(map, this.prepared, 'prev')
    return previous === map ? state : { ...state, maps: { ...state.maps, [this.mapId]: previous } }
  }
}
