import type { MigrationJson } from '../migration-files.js'
import { loadProjectMigrationSnapshot } from '../migration-project-io.js'
import { buildMigrationTransactionChanges } from '../migration-write-plan.js'

/** Existing no-race fixtures capture their actual disk input before building the changes. */
export function plannedChanges(
  args: Omit<Parameters<typeof buildMigrationTransactionChanges>[0], 'projectSnapshot'>,
) {
  const projectSnapshot = loadProjectMigrationSnapshot(
    args.repo,
    new Set([...args.plan.writes.keys(), ...args.plan.deletes]),
  )
  return buildMigrationTransactionChanges({ ...args, projectSnapshot })
}

export const projectMapValue = (collision: number): MigrationJson => ({
  version: 4,
  width: 1,
  height: 1,
  tilesetRefs: ['tileset-001'],
  layers: [{ id: 'floor', name: '底', tiles: [[0], [0]], sources: [[0], [0]] }],
  collision: [[collision], [0]],
})
