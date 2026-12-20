import {
  validateActors,
  validateAssetCatalog,
  validateAuthorDialogueReferences,
  validateAuthorEnemies,
  validateAuthorItems,
  validateAuthorScenes,
  validateAuthorSharedScripts,
  validateBattleFields,
  validateManifestAssetConfig,
  validateReferences,
  validateSkills,
  validateWorldVariableRegistryV1,
} from '@type-pal/content'
import { collectEditorAssetDiagnostics } from './asset-diagnostics.js'
import type { EditorState } from './edit-session.js'
import { collectEditorAssetReferences } from './editor-asset-references.js'
import { collectMissingEntityAddressReferences } from './entity-address-references.js'
import { collectStartWorldIssues, validateManifestEntryPoints } from './project-entry-validation.js'
import {
  collectCanonicalScriptCommandVisits,
  collectScriptReferenceIssuesFromVisits,
} from './script-editor-references.js'
import {
  collectWorldVariableReferencesV1FromVisits,
  collectWorldVariableRegistryIssuesV1,
  worldVariableScriptStateFromEditorStateV1,
} from './world-variable-references.js'

function validateSection<T>(label: string, validate: () => T): T {
  try {
    return validate()
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`保存前${label}校验失败：${message}`)
  }
}

/** 按作者数据与引用合同拒绝首个问题，序列化调用通过后才准备写入。 */
export function assertProjectSaveValid(state: EditorState): void {
  const [entryIssue] = validateManifestEntryPoints(state.manifest, state.scenes)
  if (entryIssue) throw new Error(`保存前项目校验失败：${entryIssue.message}`)
  if (state.manifest.content.battleFields !== undefined || state.battleFields !== undefined)
    validateSection('战场数据', () => validateBattleFields(state.battleFields ?? []))

  validateSection('世界变量', () => {
    if (!state.manifest.content.worldVariables)
      throw new Error('manifest 缺 worldVariables 注册表路径')
    validateWorldVariableRegistryV1(state.worldVariables ?? {})
  })
  const scenes = validateSection('场景数据', () => validateAuthorScenes(state.scenes))
  validateSection('角色数据', () => validateActors(state.actors))
  const items = validateSection('物品数据', () => validateAuthorItems(state.items))
  validateSection('技能数据', () =>
    validateSkills({ skills: state.skills, levelUp: state.levelUp }),
  )
  const enemies = validateSection('敌人数据', () => validateAuthorEnemies(state.enemies ?? []))
  const sharedScripts = validateSection('共享脚本', () =>
    validateAuthorSharedScripts(state.sharedScripts ?? {}),
  )
  validateSection('对话身份', () =>
    validateAuthorDialogueReferences({
      scenes,
      items,
      sharedScripts,
      enemies,
      actors: state.actors,
    }),
  )
  const currentScriptState = worldVariableScriptStateFromEditorStateV1(state)
  const currentCommandVisits = collectCanonicalScriptCommandVisits(currentScriptState)
  const scriptReferenceIssue = collectScriptReferenceIssuesFromVisits(
    currentScriptState,
    currentCommandVisits,
  )[0]
  if (scriptReferenceIssue)
    throw new Error(
      `保存前脚本引用校验失败：${scriptReferenceIssue.path}: ${scriptReferenceIssue.message}`,
    )
  const missingEntityAddress = collectMissingEntityAddressReferences(state)[0]
  if (missingEntityAddress)
    throw new Error(
      '保存前实体引用校验失败：' +
        missingEntityAddress.path +
        ' 指向不存在的实体 "' +
        missingEntityAddress.sceneId +
        '/' +
        missingEntityAddress.entityId +
        '"',
    )
  const variableIssue = collectWorldVariableRegistryIssuesV1(
    state.worldVariables ?? {},
    collectWorldVariableReferencesV1FromVisits(currentScriptState, currentCommandVisits),
  )[0]
  if (variableIssue)
    throw new Error(`保存前世界变量校验失败：${variableIssue.path}: ${variableIssue.message}`)

  const [startWorldIssue] = state.manifest.entryPoints.flatMap((entry, index) =>
    collectStartWorldIssues(entry.startWorld, `entryPoints[${index}].startWorld`),
  )
  if (startWorldIssue) throw new Error(`保存前开局数据校验失败：${startWorldIssue.message}`)
  const referenceErrors = validateReferences({
    ...state,
    items: currentScriptState.items,
    entryPoints: state.manifest.entryPoints,
  }).filter((issue) => issue.severity === 'error')
  if (referenceErrors.length)
    throw new Error(`保存前内容引用校验失败：${referenceErrors[0]!.message}`)

  validateSection('资源注册表', () => validateAssetCatalog(state.assetCatalog))
  validateSection('资源角色', () =>
    validateManifestAssetConfig(state.manifest.assets, state.assetCatalog),
  )

  const references = collectEditorAssetReferences(state)
  const closureErrors = collectEditorAssetDiagnostics(state.assetCatalog, references).filter(
    (issue) => issue.severity === 'error',
  )
  if (closureErrors.length) throw new Error(`保存前资源引用校验失败：${closureErrors[0]!.title}`)
}
