import type {
  AuthorItemData,
  AuthorSceneDef,
  AuthorScriptLibrary,
  EntityAddress,
} from '@type-pal/content'
import type { ProjectReferenceIndex } from './project-reference.js'

export interface ScriptEditorState {
  scenes: AuthorSceneDef[]
  items: AuthorItemData[]
  sharedScripts: AuthorScriptLibrary
}

export interface ScriptEditorAffectedRecords {
  /** A command that cannot name its changed records requires a full script refresh. */
  all?: true
  scenes?: readonly string[]
  items?: readonly string[]
  sharedScripts?: readonly string[]
}

export interface ScriptEditorCommand {
  readonly label: string
  readonly affectedRecords: ScriptEditorAffectedRecords
  apply(state: ScriptEditorState): ScriptEditorState
  invert(state: ScriptEditorState): ScriptEditorState
}

export type CurrentScriptProjectReferenceIndexProvider = (
  state: ScriptEditorState,
) => ProjectReferenceIndex

export type SceneHookSlot = 'onEnter' | 'onTeleport'

export function registeredValue<T>(registry: Readonly<Record<string, T>> | undefined, id: string) {
  return registry && Object.hasOwn(registry, id) ? registry[id] : undefined
}

export function sceneById(state: ScriptEditorState, sceneId: string): AuthorSceneDef {
  const scene = state.scenes.find((candidate) => candidate.id === sceneId)
  if (!scene) throw new Error(`场景不存在 ${sceneId}`)
  return scene
}

export function sceneAndEntity(state: ScriptEditorState, target: EntityAddress) {
  const scene = sceneById(state, target.scene)
  const entity = scene.entities.find((candidate) => candidate.id === target.entity)
  if (!entity) throw new Error(`实体不存在 ${target.scene}/${target.entity}`)
  return { scene, entity }
}
