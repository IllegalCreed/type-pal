import {
  type CurrentManifest,
  type EntryPoint,
  type SceneDef,
  type StartWorld,
  validateStartWorldResources,
} from '@type-pal/content'

interface EntryPointTarget {
  module: 'project'
  page: 'entrypoint'
  objectId?: string
}

export interface ProjectEntryIssue {
  severity: 'error'
  code:
    | 'missing-default-entry'
    | 'empty-entry-points'
    | 'blank-entry-id'
    | 'noncanonical-entry-id'
    | 'duplicate-entry-id'
    | 'missing-entry-point-scene'
    | 'invalid-start-world'
  message: string
  path: string
  target: EntryPointTarget
}

/** 损坏恢复只允许改坏条目；合法唯一 id 仍是稳定引用，不借修复模式开放重命名。 */
export function getRepairableEntryIndexes(entries: readonly EntryPoint[]): Set<number> {
  const normalizedIds = entries.map((entry) => entry.id.trim())
  const counts = new Map<string, number>()
  for (const id of normalizedIds) {
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return new Set(
    entries.flatMap((entry, index) => {
      const normalized = normalizedIds[index]!
      return !normalized || entry.id !== normalized || counts.get(normalized) !== 1 ? [index] : []
    }),
  )
}

/** 入口点本地不变式；保存前和问题面板共用。 */
export function validateManifestEntryPoints(
  manifest: Pick<CurrentManifest, 'defaultEntryId'> & { entryPoints: readonly EntryPoint[] },
  scenes: readonly SceneDef[],
): ProjectEntryIssue[] {
  const issues: ProjectEntryIssue[] = []
  const sceneIds = new Set(scenes.map((scene) => scene.id))
  if (!manifest.entryPoints.some((entry) => entry.id === manifest.defaultEntryId)) {
    issues.push({
      severity: 'error',
      code: 'missing-default-entry',
      message: `直接启动入口 "${manifest.defaultEntryId}" 不存在`,
      path: 'defaultEntryId',
      target: { module: 'project', page: 'entrypoint' },
    })
  }

  if (manifest.entryPoints.length === 0) {
    issues.push({
      severity: 'error',
      code: 'empty-entry-points',
      message: '显式入口点列表不能为空，至少保留一个入口',
      path: 'entryPoints',
      target: { module: 'project', page: 'entrypoint' },
    })
  }

  const entries = manifest.entryPoints
  const idCounts = new Map<string, number>()
  for (const entry of entries) {
    const id = typeof entry.id === 'string' ? entry.id.trim() : ''
    if (id) idCounts.set(id, (idCounts.get(id) ?? 0) + 1)
  }
  const seen = new Set<string>()
  for (const [index, entry] of entries.entries()) {
    const path = `entryPoints[${index}]`
    const id = typeof entry.id === 'string' ? entry.id.trim() : ''
    if (!id) {
      issues.push({
        severity: 'error',
        code: 'blank-entry-id',
        message: '入口点 id 不能为空',
        path: `${path}.id`,
        target: { module: 'project', page: 'entrypoint' },
      })
    } else if (entry.id !== id) {
      issues.push({
        severity: 'error',
        code: 'noncanonical-entry-id',
        message: `入口点 id "${entry.id}" 不得包含首尾空格`,
        path: `${path}.id`,
        target: { module: 'project', page: 'entrypoint' },
      })
    } else if (seen.has(id)) {
      issues.push({
        severity: 'error',
        code: 'duplicate-entry-id',
        message: `入口点 id "${id}" 重复`,
        path: `${path}.id`,
        // 重复 id 不是稳定身份，不能伪造一个会同时命中多条的对象深链。
        target: { module: 'project', page: 'entrypoint' },
      })
    }
    seen.add(id)
    if (!sceneIds.has(entry.scene)) {
      issues.push({
        severity: 'error',
        code: 'missing-entry-point-scene',
        message: `入口点 "${id || `#${index}`}" 指向不存在的场景 "${entry.scene}"`,
        path: `${path}.scene`,
        target: {
          module: 'project',
          page: 'entrypoint',
          ...(id && entry.id === id && idCounts.get(id) === 1 ? { objectId: id } : {}),
        },
      })
    }
  }
  return issues
}

function validateSeedStats(
  startWorld: StartWorld,
  pathPrefix: string,
  target: EntryPointTarget,
): ProjectEntryIssue[] {
  const issues: ProjectEntryIssue[] = []
  for (const [actorId, stats] of Object.entries(startWorld.seedStats ?? {})) {
    for (const key of ['hp', 'mp'] as const) {
      const value = stats?.[key]
      if (value !== undefined && (!Number.isInteger(value) || value < 0)) {
        issues.push({
          severity: 'error',
          code: 'invalid-start-world',
          message: `角色 “${actorId}”的开局当前 ${key.toUpperCase()} 必须是非负整数`,
          path: `${pathPrefix}.seedStats.${actorId}.${key}`,
          target,
        })
      }
    }
  }
  return issues
}

function validateStartWorldResourceIssues(
  startWorld: StartWorld,
  pathPrefix: string,
  target: EntryPointTarget,
): ProjectEntryIssue[] {
  try {
    validateStartWorldResources(startWorld, pathPrefix)
    return []
  } catch (error) {
    return [
      {
        severity: 'error',
        code: 'invalid-start-world',
        message: error instanceof Error ? error.message : String(error),
        path: `${pathPrefix}.resources`,
        target,
      },
    ]
  }
}

function validateStartWorldUniqueness(
  startWorld: StartWorld,
  pathPrefix: string,
  target: EntryPointTarget,
): ProjectEntryIssue[] {
  const issues: ProjectEntryIssue[] = []
  const partySeen = new Set<string>()
  for (const [index, actorId] of startWorld.party.entries()) {
    if (partySeen.has(actorId)) {
      issues.push({
        severity: 'error',
        code: 'invalid-start-world',
        message: `初始队伍角色 "${actorId}" 重复`,
        path: `${pathPrefix}.party[${index}]`,
        target,
      })
    }
    partySeen.add(actorId)
  }

  const itemSeen = new Set<string>()
  for (const [index, entry] of startWorld.inventory.entries()) {
    if (itemSeen.has(entry.itemId)) {
      issues.push({
        severity: 'error',
        code: 'invalid-start-world',
        message: `初始道具 "${entry.itemId}" 重复，请合并数量`,
        path: `${pathPrefix}.inventory[${index}].itemId`,
        target,
      })
    }
    itemSeen.add(entry.itemId)
  }

  return issues
}

export function collectStartWorldIssues(
  startWorld: StartWorld,
  path: string,
  target: EntryPointTarget = { module: 'project', page: 'entrypoint' },
): ProjectEntryIssue[] {
  return [
    ...validateSeedStats(startWorld, path, target),
    ...validateStartWorldUniqueness(startWorld, path, target),
    ...validateStartWorldResourceIssues(startWorld, path, target),
  ]
}
