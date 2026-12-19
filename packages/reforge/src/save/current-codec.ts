import {
  CONTENT_VERSION,
  CURRENT_PROJECT_MINIMUM_SAVE_VERSION,
  type CurrentManifest,
  checkWorldScriptState,
  type EntityLifecycleReferenceIndex,
  normalizeEntityLifecycleTable,
} from '@type-pal/content'
import { readOwnEntry } from '../scene-entity-values.js'
import { assertCurrentSaveStructure } from './current-structure.js'
import { type CurrentSavePayload, SAVE_VERSION } from './types.js'

export interface CurrentSaveResolver {
  kind: 'current'
  projectId: string
  contentVersion: typeof CONTENT_VERSION
  saveVersion: typeof SAVE_VERSION
}

export interface SavePayloadHeader {
  version: number
  projectId: string
  contentVersion: number
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error(`${path}: 期望对象`)
  return value as Record<string, unknown>
}

function validateHostileAwareness(world: unknown, path: string): void {
  const value = record(world, path).hostileAwareness
  if (value === undefined) return
  const awareness = record(value, `${path}.hostileAwareness`)
  for (const key of Object.keys(awareness))
    if (key !== 'rangeMultiplier' && key !== 'remainingMs')
      throw new Error(`${path}.hostileAwareness.${key}: 未知字段`)
  if (awareness.rangeMultiplier !== 0 && awareness.rangeMultiplier !== 3)
    throw new Error(`${path}.hostileAwareness.rangeMultiplier: 期望 0 或 3`)
  if (!Number.isFinite(awareness.remainingMs) || Number(awareness.remainingMs) <= 0)
    throw new Error(`${path}.hostileAwareness.remainingMs: 期望正有限毫秒`)
}

function normalizeAndValidateSkillUseCounts(world: unknown, path: string): void {
  const worldRecord = record(world, path)
  if (!Object.hasOwn(worldRecord, 'skillUseCounts')) worldRecord.skillUseCounts = {}
  const actors = record(worldRecord.skillUseCounts, `${path}.skillUseCounts`)
  for (const [actorId, rawSkills] of Object.entries(actors)) {
    if (!actorId) throw new Error(`${path}.skillUseCounts: 角色 ID 不得为空`)
    const skills = record(rawSkills, `${path}.skillUseCounts.${actorId}`)
    for (const [skillId, rawCount] of Object.entries(skills)) {
      if (!skillId) throw new Error(`${path}.skillUseCounts.${actorId}: 技能 ID 不得为空`)
      if (!Number.isSafeInteger(rawCount) || Number(rawCount) < 0)
        throw new Error(`${path}.skillUseCounts.${actorId}.${skillId}: 期望非负安全整数`)
    }
  }
}

/** Match the checked world cursor against its persisted scene copy.
 * JSON omits undefined object members. Execution frames retain their array order.
 */
export function sameCursorSnapshot(expected: unknown, stored: unknown): boolean {
  if (expected === stored) return true
  if (Array.isArray(expected)) {
    return (
      Array.isArray(stored) &&
      expected.length === stored.length &&
      expected.every((entry, index) => sameCursorSnapshot(entry, stored[index]))
    )
  }
  if (
    typeof expected !== 'object' ||
    expected === null ||
    typeof stored !== 'object' ||
    stored === null ||
    Array.isArray(stored)
  )
    return false

  const expectedMembers: [string, unknown][] = Object.entries(expected).filter(
    ([, value]) => value !== undefined,
  )
  const storedMembers = new Map<string, unknown>(
    Object.entries(stored).filter(([, value]) => value !== undefined),
  )
  return (
    expectedMembers.length === storedMembers.size &&
    expectedMembers.every(([key, value]) => sameCursorSnapshot(value, storedMembers.get(key)))
  )
}

/** 开发期只接受一个存档合同；拒绝发生在任何兼容 I/O 或内容改写之前。 */
export async function preflightCurrentSave(args: {
  manifest: CurrentManifest
  payload: SavePayloadHeader
}): Promise<CurrentSaveResolver> {
  if (args.manifest.contentVersion !== CONTENT_VERSION)
    throw new Error(
      `工程 "${args.manifest.id}": current loader 只接受 contentVersion ${CONTENT_VERSION}`,
    )
  if (args.manifest.minimumSaveVersion !== CURRENT_PROJECT_MINIMUM_SAVE_VERSION)
    throw new Error(
      `contentVersion ${CONTENT_VERSION} 的 minimumSaveVersion 必须为 ${SAVE_VERSION}`,
    )
  if (args.payload.projectId !== args.manifest.id)
    throw new Error(`存档工程 "${args.payload.projectId}" 与当前工程 "${args.manifest.id}" 不匹配`)
  if (args.payload.version !== SAVE_VERSION || args.payload.contentVersion !== CONTENT_VERSION)
    throw new Error(
      `开发期只接受 SAVE${SAVE_VERSION}/content${CONTENT_VERSION}，收到 SAVE${String(args.payload.version)}/content${String(args.payload.contentVersion)}`,
    )
  return {
    kind: 'current',
    projectId: args.manifest.id,
    contentVersion: CONTENT_VERSION,
    saveVersion: SAVE_VERSION,
  }
}

/**
 * 验证并克隆当前存档。它不升级、不补旧字段、不读取 sidecar；唯一允许的缺省是当前
 * schema 明确定义为可省略的容器（skillUseCounts、entityLifecycles）。
 * SAVE-PREFLIGHT-1：进入深拷贝前先过确定性结构 guard——money/party/position 等核心
 * 子树的坏形状在任何恢复调用（含 party[0] 访问）之前以稳定路径文案拒绝。
 */
export function normalizeCurrentSave(
  input: CurrentSavePayload,
  resolver: CurrentSaveResolver,
  references: EntityLifecycleReferenceIndex,
): CurrentSavePayload {
  assertCurrentSaveStructure(input)
  if (
    resolver.kind !== 'current' ||
    input.projectId !== resolver.projectId ||
    input.version !== resolver.saveVersion ||
    input.contentVersion !== resolver.contentVersion
  )
    throw new Error('current save resolver 与 payload 不匹配')

  const payload = structuredClone(input)
  if (payload.world.script !== undefined)
    checkWorldScriptState(payload.world.script, 'payload.world.script')
  validateHostileAwareness(payload.world, 'payload.world')
  normalizeAndValidateSkillUseCounts(payload.world, 'payload.world')
  payload.world.entityLifecycles = normalizeEntityLifecycleTable(
    payload.world.entityLifecycles,
    references,
    'payload.world.entityLifecycles',
  )
  for (const [sceneId, saved] of Object.entries(payload.sceneRuntime)) {
    const ids = references.get(sceneId)
    if (!ids) throw new Error(`payload.sceneRuntime.${sceneId}: 场景不存在`)
    const positions = readOwnEntry(payload.world.script?.entityPos, sceneId)
    const behaviors = readOwnEntry(payload.world.script?.behaviors.entities, sceneId)
    for (const [id, pose] of Object.entries(saved.entities)) {
      if (!ids.has(id)) throw new Error(`payload.sceneRuntime.${sceneId}.${id}: 实体不存在`)
      if (!readOwnEntry(positions, id))
        throw new Error(`payload.sceneRuntime.${sceneId}.${id}: 缺少同步保存的位置`)
      const { move, gait } = pose.motion
      if (move) {
        const owner = readOwnEntry(saved.automatic, move.owner)
        if (!owner)
          throw new Error(`payload.sceneRuntime.${sceneId}.${id}: 移动缺少自动脚本续跑身份`)
        if (!owner.cursor.resume)
          throw new Error(`payload.sceneRuntime.${sceneId}.${id}: 移动缺少正在执行的指令`)
      }
      if (gait?.owner && !readOwnEntry(saved.automatic, gait.owner))
        throw new Error(`payload.sceneRuntime.${sceneId}.${id}: 步态缺少自动脚本续跑身份`)
    }
    for (const [id, automatic] of Object.entries(saved.automatic)) {
      const cursor = readOwnEntry(behaviors, id)?.auto?.cursor
      if (!ids.has(id) || !cursor || !sameCursorSnapshot(cursor, automatic.cursor))
        throw new Error(`payload.sceneRuntime.${sceneId}.${id}: 自动脚本续跑身份不一致`)
      if (automatic.wait && !cursor.resume)
        throw new Error(`payload.sceneRuntime.${sceneId}.${id}: 等待缺少正在执行的指令`)
    }
    for (const action of saved.actions) {
      if (!ids.has(action.entity))
        throw new Error(`payload.sceneRuntime.${sceneId}: 动作实体不存在`)
      for (const track of [action.override, ...(action.completed ?? [])]) {
        if (
          track?.source === 'automatic' &&
          (!track.owner || !readOwnEntry(saved.automatic, track.owner))
        )
          throw new Error(`payload.sceneRuntime.${sceneId}.${action.entity}: 动作缺少自动脚本身份`)
      }
    }
  }
  return payload
}
