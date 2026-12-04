/**
 * 汇总同一派生版本的项目诊断与引用数据，供工作台和状态条消费。
 * 资产引用沿用 Content 合同，作者保存另从 project-save-validation 进入。
 */
import {
  type AssetKind,
  type AssetRole,
  type CurrentManifest,
  type Issue,
  validateAssetCatalog,
  validateAuthorItems,
  validateManifestAssetConfig,
  validateReferences,
} from '@type-pal/content'
import { collectEditorAssetDiagnostics, type EditorAssetDiagnostic } from './asset-diagnostics.js'
import type { EditorState } from './edit-session.js'
import {
  collectEditorAssetReferenceSnapshotFromSlices,
  type EditorAssetReferenceSnapshot,
} from './editor-asset-references.js'
import {
  collectEntityAddressReferences,
  type EntityAddressReference,
  missingEntityAddressReferencesFrom,
} from './entity-address-references.js'
import {
  collectStartWorldIssues,
  type ProjectEntryIssue,
  validateManifestEntryPoints,
} from './project-entry-validation.js'
import type { ProjectReferenceSnapshotV1 } from './project-reference.js'
import {
  buildProjectReferenceSnapshotFromProjection,
  collectCanonicalAssetReferenceEntries,
} from './project-reference-adapters.js'
import {
  buildCanonicalSchemeReferenceIndexesFromVisits,
  type CanonicalSchemeReferenceIndexes,
  type CanonicalScriptCommandVisit,
  collectCanonicalScriptCommandVisits,
  collectCanonicalSharedScriptReferencesFromVisits,
  collectScriptReferenceIssuesFromVisits,
  type ScriptEditorState,
  type ScriptReferenceIssue,
} from './script-editor.js'
import {
  projectCurrentAuthorReferenceSlices,
  scriptEditorStateFromCurrentAuthorSlices,
} from './script-editor-projection.js'
import {
  collectWorldVariableReferencesV1FromVisits,
  collectWorldVariableRegistryIssuesV1,
  type WorldVariableReferenceIndexV1,
  worldVariableScriptStateFromEditorStateV1,
} from './world-variable-references.js'

export {
  getRepairableEntryIndexes,
  validateManifestEntryPoints,
} from './project-entry-validation.js'
export { assertProjectSaveValid } from './project-save-validation.js'

export type ProjectIssueSeverity = 'error' | 'warn'

export type ProjectIssueCode =
  | ProjectEntryIssue['code']
  | 'missing-role-asset'
  | 'role-kind-mismatch'
  | 'missing-asset'
  | 'asset-kind-mismatch'
  | 'missing-intro-video'
  | 'intro-video-kind-mismatch'
  | 'unused-asset'
  | 'asset-catalog-invalid'
  | 'manifest-assets-invalid'
  | 'invalid-item-data'
  | 'migration-pending'
  | 'unknown-manifest-field'

export type ManifestLike = CurrentManifest

export interface ProjectIssue {
  severity: ProjectIssueSeverity
  code: ProjectIssueCode
  message: string
  path: string
  /** 资源诊断的结构化主体；分组和展示不得反向解析 message/path。 */
  asset?: {
    id: string
    expectedKind?: AssetKind
    actualKind?: AssetKind
  }
  /** manifest 资源角色诊断的结构化角色；概览不得反向解析 message/path。 */
  assetRole?: AssetRole
  /** 深链接目标；只提供稳定 id，不把数组位置作为身份。 */
  target?: {
    module: 'scene' | 'asset' | 'item' | 'project'
    page: string
    objectId?: string
    domain?: 'world' | 'battle'
    view?: 'definition' | 'asset'
  }
}

const CURRENT_MANIFEST_TOP_LEVEL_KEYS = {
  id: true,
  name: true,
  contentVersion: true,
  defaultEntryId: true,
  hostileVictoryTransition: true,
  entryPoints: true,
  content: true,
  assets: true,
  minimumSaveVersion: true,
} satisfies Record<keyof ManifestLike, true>

interface EditorDiagnosticScan {
  referenceIssues: readonly Issue[]
  assetDiagnostics: readonly EditorAssetDiagnostic[]
}

const ASSET_PAGE_BY_KIND: Partial<Record<AssetKind, string>> = {
  music: 'music',
  sound: 'sound',
  sprite: 'sprite',
  'battle-sprite': 'sprite',
  portrait: 'image',
  face: 'image',
  'item-icon': 'image',
  'battle-background': 'image',
  video: 'cutscene',
  'frame-animation': 'cutscene',
}

function projectAssetIssueTarget(
  issue: EditorAssetDiagnostic,
): NonNullable<ProjectIssue['target']> {
  const { origin, assetId } = issue
  if (origin?.kind === 'entry-point')
    return { module: 'project', page: 'entrypoint', ...(origin.id ? { objectId: origin.id } : {}) }
  if (origin?.kind === 'manifest-role') return { module: 'project', page: 'startup' }
  if ((origin?.kind === 'world-sprite' || origin?.kind === 'battle-sprite') && origin.id) {
    return {
      module: 'asset',
      page: 'sprite',
      objectId: origin.id,
      domain: origin.kind === 'battle-sprite' ? 'battle' : 'world',
      view: 'definition',
    }
  }

  const kind = issue.actualKind ?? issue.expectedKind
  const page = kind ? ASSET_PAGE_BY_KIND[kind] : undefined
  if (!assetId || !page) return { module: 'project', page: 'advanced' }
  const target = { module: 'asset' as const, page, objectId: assetId }
  if (kind === 'battle-sprite') return { ...target, domain: 'battle', view: 'asset' }
  if (kind === 'sprite') return { ...target, domain: 'world', view: 'asset' }
  return target
}

function projectAssetIssue(closure: EditorAssetDiagnostic): ProjectIssue {
  const { assetId, expectedKind, actualKind, origin } = closure
  const mismatch = closure.code === 'kind-mismatch'
  let code: ProjectIssueCode
  if (closure.code === 'unused-asset') code = 'unused-asset'
  else if (origin?.kind === 'entry-point')
    code = mismatch ? 'intro-video-kind-mismatch' : 'missing-intro-video'
  else if (origin?.kind === 'manifest-role')
    code = mismatch ? 'role-kind-mismatch' : 'missing-role-asset'
  else code = mismatch ? 'asset-kind-mismatch' : 'missing-asset'
  return {
    severity: closure.severity,
    code,
    message: closure.title,
    path: closure.where,
    ...(assetId
      ? {
          asset: {
            id: assetId,
            ...(expectedKind ? { expectedKind } : {}),
            ...(actualKind ? { actualKind } : {}),
          },
        }
      : {}),
    ...(origin?.kind === 'manifest-role' ? { assetRole: origin.role } : {}),
    target: projectAssetIssueTarget(closure),
  }
}

/** 项目页问题汇总；scanner 已由同一 revision 的 orchestrator 统一执行。 */
function collectProjectIssuesFromScan(
  state: EditorState,
  scan: EditorDiagnosticScan,
): ProjectIssue[] {
  const issues: ProjectIssue[] = validateManifestEntryPoints(state.manifest, state.scenes)
  for (const key of Object.keys(state.manifest)) {
    if (Object.hasOwn(CURRENT_MANIFEST_TOP_LEVEL_KEYS, key)) continue
    issues.push({
      severity: 'warn',
      code: 'unknown-manifest-field',
      message: `项目配置包含当前规范未登记的顶层字段 “${key}”`,
      path: key,
    })
  }
  try {
    validateAuthorItems(state.items)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const itemIndex = Number(/^items\[(\d+)\]/.exec(message)?.[1])
    const item = Number.isInteger(itemIndex) ? state.items[itemIndex] : undefined
    issues.push({
      severity: 'error',
      code: 'invalid-item-data',
      message,
      path: Number.isInteger(itemIndex) ? `items[${itemIndex}]` : 'items',
      target: {
        module: 'item',
        page: 'item',
        ...(item ? { objectId: item.id } : {}),
      },
    })
  }
  const entries = state.manifest.entryPoints
  const entryIdCounts = new Map<string, number>()
  for (const entry of entries) {
    const id = entry.id.trim()
    if (id) entryIdCounts.set(id, (entryIdCounts.get(id) ?? 0) + 1)
  }
  for (const [index, entry] of entries.entries()) {
    const normalizedId = entry.id.trim()
    const target: ProjectEntryIssue['target'] = {
      module: 'project',
      page: 'entrypoint',
      ...(normalizedId && normalizedId === entry.id && entryIdCounts.get(normalizedId) === 1
        ? { objectId: normalizedId }
        : {}),
    }
    const pathPrefix = `entryPoints[${index}].startWorld`
    issues.push(...collectStartWorldIssues(entry.startWorld, pathPrefix, target))
  }
  for (const issue of scan.referenceIssues)
    if (issue.where.startsWith('entryPoints[')) {
      const entry = entries.find(
        (candidate) =>
          entryIdCounts.get(candidate.id) === 1 &&
          issue.where.startsWith(`entryPoints[${candidate.id}].`),
      )
      issues.push({
        severity: issue.severity,
        code: 'invalid-start-world',
        message: issue.message,
        path: issue.where,
        target: {
          module: 'project',
          page: 'entrypoint',
          ...(entry ? { objectId: entry.id } : {}),
        },
      })
    }

  let catalogValid = true
  try {
    validateAssetCatalog(state.assetCatalog)
  } catch (error) {
    catalogValid = false
    issues.push({
      severity: 'error',
      code: 'asset-catalog-invalid',
      message: error instanceof Error ? error.message : String(error),
      path: 'assets/index.json',
      target: { module: 'project', page: 'advanced' },
    })
  }

  try {
    validateManifestAssetConfig(state.manifest.assets, state.assetCatalog)
  } catch (error) {
    issues.push({
      severity: 'error',
      code: 'manifest-assets-invalid',
      message: error instanceof Error ? error.message : String(error),
      path: 'assets',
      target: { module: 'project', page: 'startup' },
    })
  }

  // 目录结构无法信任时仅展示验证错误，避免由坏目录推导大批虚假的资产缺失。
  if (catalogValid) {
    for (const closure of scan.assetDiagnostics) issues.push(projectAssetIssue(closure))
  }

  for (const [index, diagnostic] of (state.migrationDiagnostics?.diagnostics ?? []).entries()) {
    const item = state.items.find((candidate) => candidate.id === diagnostic.target.objectId)
    if (item?.[diagnostic.target.capability]) continue
    issues.push({
      severity: 'warn',
      code: 'migration-pending',
      message: `${diagnostic.target.label}的${diagnostic.target.capability}能力尚待迁移：${diagnostic.reason}（来源 ${diagnostic.source.label}）`,
      path: `migrationDiagnostics.diagnostics[${index}]`,
      target: {
        module: 'item',
        page: 'item',
        objectId: diagnostic.target.objectId,
      },
    })
  }

  // 去掉 collector 与 manifest 角色/入口点专门检查造成的重复行。
  const unique = new Map<string, ProjectIssue>()
  for (const issue of issues) unique.set(`${issue.code}:${issue.path}:${issue.message}`, issue)
  return [...unique.values()]
}

/**
 * 编辑器底部状态条的统一诊断摘要。
 *
 * `validateReferences` 仍是内容域跨表引用的唯一校验器；项目聚合器额外覆盖
 * manifest、资产闭包和入口不变式。这里仅合并两者，不把项目页的展示问题列表
 * 伪装成新的扫描器，也不重复计数 startWorld（项目聚合器已经负责这部分）。
 */
export interface EditorStatusIssue {
  severity: ProjectIssueSeverity
  message: string
  path: string
  target?: ProjectIssue['target']
}

function collectEditorStatusIssuesFromScan(
  state: EditorState,
  referenceIssues: readonly Issue[],
  projectIssues: readonly ProjectIssue[],
  scriptReferenceIssues: readonly ScriptReferenceIssue[],
  worldVariableReferences: WorldVariableReferenceIndexV1,
  entityAddressReferences: readonly EntityAddressReference[],
): EditorStatusIssue[] {
  const contentIssues: EditorStatusIssue[] = referenceIssues
    .filter((issue) => !issue.where.startsWith('entryPoints['))
    .map((issue) => ({
      severity: issue.severity,
      message: issue.message,
      path: issue.where,
    }))
  const worldVariableIssues: EditorStatusIssue[] = collectWorldVariableRegistryIssuesV1(
    state.worldVariables ?? {},
    worldVariableReferences,
  ).map((issue) => ({ severity: 'error', message: issue.message, path: issue.path }))
  const entityAddressIssues: EditorStatusIssue[] = missingEntityAddressReferencesFrom(
    state.scenes,
    entityAddressReferences,
  ).map((reference) => ({
    severity: 'error',
    message: `实体 "${reference.sceneId}/${reference.entityId}" 不在 scenes`,
    path: reference.path,
  }))
  const projectStatusIssues: EditorStatusIssue[] = projectIssues.map((issue) => ({
    severity: issue.severity,
    message: issue.message,
    path: issue.path,
    ...(issue.target ? { target: issue.target } : {}),
  }))
  const battleFieldIssues: EditorStatusIssue[] =
    (state.manifest.content.battleFields !== undefined || (state.battleFields?.length ?? 0) > 0) &&
    !(state.battleFields ?? []).some((field) => field.id === 24)
      ? [
          {
            severity: 'warn',
            message: '项目默认战场 #24 缺失；未显式指定战场的战斗会回落到黑底。',
            path: 'battleFields[24]',
          },
        ]
      : []
  const unique = new Map<string, EditorStatusIssue>()
  for (const issue of [
    ...contentIssues,
    ...scriptReferenceIssues,
    ...worldVariableIssues,
    ...entityAddressIssues,
    ...projectStatusIssues,
    ...battleFieldIssues,
  ]) {
    unique.set(`${issue.severity}:${issue.path}:${issue.message}`, issue)
  }
  return [...unique.values()]
}

export interface EditorDiagnosticsSnapshot {
  statusIssues: EditorStatusIssue[]
  projectIssues: ProjectIssue[]
  assetSnapshot: EditorAssetReferenceSnapshot
  assetDiagnostics: EditorAssetDiagnostic[]
  entityAddressReferences: EntityAddressReference[]
  worldVariableReferences: WorldVariableReferenceIndexV1
  canonicalSchemeReferenceIndexes: CanonicalSchemeReferenceIndexes
  projectReferences: ProjectReferenceSnapshotV1
}

export interface EditorDiagnosticsDependencies {
  validateReferences: typeof validateReferences
  projectCurrentAuthorReferenceSlices: typeof projectCurrentAuthorReferenceSlices
  collectEditorAssetReferenceSnapshotFromSlices: typeof collectEditorAssetReferenceSnapshotFromSlices
  collectEditorAssetDiagnostics: typeof collectEditorAssetDiagnostics
  collectCanonicalScriptCommandVisits: typeof collectCanonicalScriptCommandVisits
  collectCanonicalAssetReferenceEntries: typeof collectCanonicalAssetReferenceEntries
  collectCanonicalSharedScriptReferencesFromVisits: typeof collectCanonicalSharedScriptReferencesFromVisits
  collectScriptReferenceIssuesFromVisits: typeof collectScriptReferenceIssuesFromVisits
  collectWorldVariableReferencesV1FromVisits: typeof collectWorldVariableReferencesV1FromVisits
  collectEntityAddressReferences: typeof collectEntityAddressReferences
  buildCanonicalSchemeReferenceIndexesFromVisits: typeof buildCanonicalSchemeReferenceIndexesFromVisits
  buildProjectReferenceSnapshotFromProjection: typeof buildProjectReferenceSnapshotFromProjection
}

/**
 * The only full diagnostics orchestrator for one editor revision. Content validation, current
 * author projection and asset collection each run once; status and project consumers share it.
 */
export function createEditorDiagnosticsSnapshotCollector(
  overrides: Partial<EditorDiagnosticsDependencies> = {},
): (state: EditorState, canonical?: ScriptEditorState) => EditorDiagnosticsSnapshot {
  const dependencies: EditorDiagnosticsDependencies = {
    validateReferences,
    projectCurrentAuthorReferenceSlices,
    collectEditorAssetReferenceSnapshotFromSlices,
    collectEditorAssetDiagnostics,
    collectCanonicalScriptCommandVisits,
    collectCanonicalAssetReferenceEntries,
    collectCanonicalSharedScriptReferencesFromVisits,
    collectScriptReferenceIssuesFromVisits,
    collectWorldVariableReferencesV1FromVisits,
    collectEntityAddressReferences,
    buildCanonicalSchemeReferenceIndexesFromVisits,
    buildProjectReferenceSnapshotFromProjection,
    ...overrides,
  }
  return (state, canonical) => {
    const author = canonical
      ? dependencies.projectCurrentAuthorReferenceSlices(canonical, state)
      : state
    const currentAuthorState: EditorState = {
      ...state,
      scenes: author.scenes,
      items: author.items,
      sharedScripts: author.sharedScripts,
    }
    const scriptState: ScriptEditorState = canonical
      ? scriptEditorStateFromCurrentAuthorSlices(canonical, author)
      : worldVariableScriptStateFromEditorStateV1(currentAuthorState)
    const referenceIssues = dependencies.validateReferences({
      ...currentAuthorState,
      items: scriptState.items,
      entryPoints: currentAuthorState.manifest.entryPoints,
    })
    const commandVisits: CanonicalScriptCommandVisit[] =
      dependencies.collectCanonicalScriptCommandVisits(scriptState)
    const sharedScriptReferences = dependencies.collectCanonicalSharedScriptReferencesFromVisits(
      scriptState,
      commandVisits,
    )
    const assetSnapshot = dependencies.collectEditorAssetReferenceSnapshotFromSlices(
      currentAuthorState,
      author,
      { includeCanonicalAuthorCommands: false },
    )
    const canonicalAssetReferences = dependencies.collectCanonicalAssetReferenceEntries(
      commandVisits,
      scriptState,
    )
    assetSnapshot.references.push(...canonicalAssetReferences.map((entry) => entry.reference))
    const assetDiagnostics = dependencies.collectEditorAssetDiagnostics(
      currentAuthorState.assetCatalog,
      assetSnapshot.references,
    )
    const entityAddressReferences = dependencies.collectEntityAddressReferences(currentAuthorState)
    const scriptReferenceIssues = canonical
      ? dependencies.collectScriptReferenceIssuesFromVisits(
          scriptState,
          commandVisits,
          sharedScriptReferences,
        )
      : []
    const worldVariableReferences = dependencies.collectWorldVariableReferencesV1FromVisits(
      scriptState,
      commandVisits,
    )
    const canonicalSchemeReferenceIndexes = canonical
      ? dependencies.buildCanonicalSchemeReferenceIndexesFromVisits(scriptState, commandVisits)
      : { behavior: new Map(), sceneHook: new Map(), behaviorEntries: [], sceneHookEntries: [] }
    const projectReferences = dependencies.buildProjectReferenceSnapshotFromProjection({
      state: currentAuthorState,
      scriptState,
      commandVisits,
      entityAddressReferences,
      assetReferences: assetSnapshot.references,
      canonicalAssetReferences,
      worldVariableReferences,
      canonicalSchemeReferences: canonicalSchemeReferenceIndexes,
      sharedScriptReferences,
    })
    const scan = { referenceIssues, assetDiagnostics }
    const projectIssues = collectProjectIssuesFromScan(currentAuthorState, scan)
    const statusIssues = collectEditorStatusIssuesFromScan(
      currentAuthorState,
      referenceIssues,
      projectIssues,
      scriptReferenceIssues,
      worldVariableReferences,
      entityAddressReferences,
    )
    return {
      statusIssues,
      projectIssues,
      assetSnapshot,
      assetDiagnostics,
      entityAddressReferences,
      worldVariableReferences,
      canonicalSchemeReferenceIndexes,
      projectReferences,
    }
  }
}

const collectCombinedEditorDiagnostics = createEditorDiagnosticsSnapshotCollector()

export function collectEditorDiagnosticsSnapshot(
  state: EditorState,
  canonical?: ScriptEditorState,
): EditorDiagnosticsSnapshot {
  return collectCombinedEditorDiagnostics(state, canonical)
}

/** Focused tests can select project issues without unpacking the full snapshot. */
export function collectProjectIssues(
  state: EditorState,
  currentAuthor?: ScriptEditorState,
): ProjectIssue[] {
  return collectEditorDiagnosticsSnapshot(state, currentAuthor).projectIssues
}

/** Focused tests can select status issues without unpacking the full snapshot. */
export function collectEditorStatusIssues(
  state: EditorState,
  canonical?: ScriptEditorState,
): EditorStatusIssue[] {
  return collectEditorDiagnosticsSnapshot(state, canonical).statusIssues
}
