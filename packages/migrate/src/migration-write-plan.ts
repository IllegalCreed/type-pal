import { existsSync, readFileSync } from 'node:fs'
import {
  baselineWrites,
  type MigrationSnapshot,
  PAL_BASELINE_REL,
  serializeMigrationJson,
} from './migration-baseline.js'
import { assertMigrationFilePath } from './migration-path.js'
import type { MigrationPlan } from './migration-plan.js'
import type { ProjectMigrationSnapshot } from './migration-project-io.js'
import type { TransactionChange, TransactionPrecondition } from './migration-transaction.js'
import type { PalAssetRetirement } from './pal-asset-output.js'

function differs(repo: string, path: string, content: string): boolean {
  const full = assertMigrationFilePath(repo, path, '迁移计划')
  return !existsSync(full) || readFileSync(full, 'utf8') !== content
}

/** 将资源表、地图、基线和素材目录排入同一事务。工程文件的前置指纹来自规划时的磁盘快照。 */
export function buildMigrationTransactionChanges(args: {
  repo: string
  plan: Pick<MigrationPlan, 'writes' | 'deletes'>
  projectSnapshot: ProjectMigrationSnapshot
  previousBaseline?: MigrationSnapshot
  nextBaseline: MigrationSnapshot
  retiredAssets?: readonly PalAssetRetirement[]
  catalogPreconditions?: readonly TransactionPrecondition[]
}): TransactionChange[] {
  const { repo, plan, previousBaseline, nextBaseline } = args
  const changes: TransactionChange[] = []
  const plannedHash = (path: string): string | null => {
    const snapshot = args.projectSnapshot
    if (!snapshot.managedFiles.has(path)) throw new Error(`工程目标未纳入规划快照: ${path}`)
    const hash = snapshot.hashes.get(path)
    if (snapshot.files.has(path) !== (hash !== undefined))
      throw new Error(`工程规划快照缺原始字节 hash: ${path}`)
    return hash ?? null
  }
  // Publish the map index after its bodies. The asset catalog is the final commit point.
  const projectWriteOrder = (path: string): number => (path === 'content/maps/index.json' ? 1 : 0)
  for (const [path, value] of [...plan.writes].sort(
    ([left], [right]) =>
      projectWriteOrder(left) - projectWriteOrder(right) || left.localeCompare(right),
  )) {
    if (path === 'assets/index.json') continue
    changes.push({
      target: `projects/pal/${path}`,
      scope: 'project',
      content: serializeMigrationJson(value, path),
      expectedPreviousHash: plannedHash(path),
    })
  }
  for (const path of [...plan.deletes].sort()) {
    changes.push({
      target: `projects/pal/${path}`,
      scope: 'project',
      expectedPreviousHash: plannedHash(path),
    })
  }
  for (const retirement of [...(args.retiredAssets ?? [])].sort(
    (a, b) => a.path.localeCompare(b.path) || a.id.localeCompare(b.id),
  )) {
    if (
      retirement.path.includes('\\') ||
      retirement.path.split('/').some((part) => part === '' || part === '.' || part === '..') ||
      !retirement.path.startsWith('assets/migrated/') ||
      !/^[a-f0-9]{64}$/.test(retirement.expectedSha256)
    )
      throw new Error(`退役迁移资源计划无效: ${retirement.id} -> ${retirement.path}`)
    changes.push({
      target: `projects/pal/${retirement.path}`,
      scope: 'project',
      expectedPreviousHash: retirement.expectedSha256,
    })
  }

  if (new Set(changes.map((change) => change.target)).size !== changes.length)
    throw new Error('迁移写入计划包含重复工程目标')

  const desired = baselineWrites(nextBaseline)
  const statePath = `${PAL_BASELINE_REL}/_state.json`
  for (const [path, content] of [...desired]
    .filter(([path]) => path !== statePath)
    .sort(([a], [b]) => a.localeCompare(b))) {
    if (differs(repo, path, content)) changes.push({ target: path, scope: 'baseline', content })
  }
  for (const path of [...(previousBaseline?.managedFiles ?? [])].sort()) {
    if (nextBaseline.managedFiles.has(path)) continue
    const target = `${PAL_BASELINE_REL}/${path}`
    if (existsSync(assertMigrationFilePath(repo, target, '迁移计划')))
      changes.push({ target, scope: 'baseline' })
  }
  const state = desired.get(statePath)!
  if (differs(repo, statePath, state))
    changes.push({ target: statePath, scope: 'baseline', content: state })
  const catalog = plan.writes.get('assets/index.json')
  if (catalog !== undefined) {
    if (!args.catalogPreconditions?.length) throw new Error('catalog 变更缺资源闭包前置条件')
    changes.push({
      target: 'projects/pal/assets/index.json',
      scope: 'catalog',
      content: serializeMigrationJson(catalog),
      expectedPreviousHash: plannedHash('assets/index.json'),
      preconditions: args.catalogPreconditions,
    })
  }
  return changes
}
