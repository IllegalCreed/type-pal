import type { MigrationSnapshot } from './migration-baseline.js'
import { createMigrationPlan } from './migration-plan.js'
import type { buildPalContentSupply } from './pal-content-supply.js'

/** Only the source generator defines the resource partition. Never interpret an
 * older, broader baseline as permission to delete author files missing from it. */
export function planPalResources(
  baseline: MigrationSnapshot,
  project: MigrationSnapshot,
  supply: ReturnType<typeof buildPalContentSupply>,
) {
  for (const path of baseline.managedFiles)
    if (!supply.managedFiles.has(path)) throw new Error(`PAL 基线包含非供应路径: ${path}`)
  for (const path of supply.managedFiles)
    if (!baseline.managedFiles.has(path)) throw new Error(`PAL 基线缺资源路径: ${path}`)
  const plan = createMigrationPlan(
    baseline,
    { ...project, managedFiles: supply.managedFiles },
    supply,
  )
  if (plan.conflicts.length) {
    const sample = plan.conflicts.slice(0, 20).map((conflict) => conflict.file + conflict.path)
    throw new Error(`PAL 资源有 ${plan.conflicts.length} 个三方合并冲突:\n${sample.join('\n')}`)
  }

  // Only this view includes the author documents used for reference validation.
  const files = new Map(project.files)
  for (const path of supply.managedFiles) files.delete(path)
  for (const [path, value] of plan.target) files.set(path, value)
  return { plan, publication: { files, managedFiles: new Set(files.keys()), supply } }
}
