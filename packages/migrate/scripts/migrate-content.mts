import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validateAssetCatalog } from '@type-pal/content'
import { assertPalBaselineSnapshotCurrent, loadPalBaseline } from '../src/migration-baseline.js'
import { snapshotOf } from '../src/migration-plan.js'
import { assertProjectSnapshotCurrent, loadPalProject } from '../src/migration-project-io.js'
import {
  commitMigrationTransaction,
  recoverMigrationTransaction,
} from '../src/migration-transaction.js'
import { buildMigrationTransactionChanges } from '../src/migration-write-plan.js'
import { materializePalAssets, planPalAssetRetirements } from '../src/pal-asset-output.js'
import { buildPalContentSupply } from '../src/pal-content-supply.js'
import {
  palAssetPreconditions,
  validatePalCurrentPublication,
} from '../src/pal-current-publication.js'
import { planPalResources } from '../src/pal-resource-plan.js'
import { loadPalContentSupplySources } from '../src/pal-source-io.js'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

function usage(): void {
  console.log(`Usage: pnpm --filter @type-pal/migrate migrate:content [--write]

No arguments  Recover a pending transaction, then validate the current publication plan.
--write       Materialize assets, then commit resource tables and baseline. Author files are read-only.
--help        Show this help.`)
}

const args = new Set(process.argv.slice(2))
if (args.has('--help')) {
  usage()
  process.exit(0)
}
const unknown = [...args].filter((arg) => arg !== '--write')
if (unknown.length) throw new Error(`未知参数: ${unknown.join(', ')}`)
const write = args.has('--write')

recoverMigrationTransaction(repo)
const baseline = loadPalBaseline(repo)
if (!baseline) throw new Error('缺 PAL 资源基线，请从同版本仓库恢复')

const { manifest, project } = loadPalProject(repo)
const sources = loadPalContentSupplySources(repo)
const supply = buildPalContentSupply(sources)
const { plan, publication } = planPalResources(baseline, project, supply)
const currentCatalog = validateAssetCatalog(project.files.get('assets/index.json'))
const targetCatalog = validateAssetCatalog(plan.target.get('assets/index.json'))
const retiredAssets = planPalAssetRetirements({
  repo,
  previousCatalog: currentCatalog,
  targetCatalog,
})
const validation = validatePalCurrentPublication({
  publication,
  manifest,
  sources,
})
console.log(
  `current plan: managed=${plan.summary.managed} writes=${plan.summary.writes} ` +
    `deletes=${plan.summary.deletes} conflicts=0 asset-deletes=${retiredAssets.length}`,
)
console.log(
  `closure: scenes=${validation.scenes} maps=${validation.maps} assets=${validation.assets} ` +
    `reference-warnings=${validation.referenceWarnings} asset-warnings=${validation.assetWarnings}`,
)
if (!write) {
  console.log('dry-run 完成；使用 --write 发布。')
  process.exit(0)
}

assertPalBaselineSnapshotCurrent(repo, baseline)
assertProjectSnapshotCurrent(repo, project, supply.managedFiles)
const assetResult = materializePalAssets({
  repo,
  catalog: targetCatalog,
  binaries: sources.binaryAssets,
})
const nextBaseline = snapshotOf(supply)
const changes = buildMigrationTransactionChanges({
  repo,
  plan,
  projectSnapshot: project,
  previousBaseline: baseline,
  nextBaseline,
  retiredAssets,
  catalogPreconditions: palAssetPreconditions(publication),
})
// Recheck author inputs after potentially long binary I/O, before committing JSON.
assertPalBaselineSnapshotCurrent(repo, baseline)
assertProjectSnapshotCurrent(repo, project, supply.managedFiles)
if (changes.length) commitMigrationTransaction(repo, changes)

const publishedBaseline = loadPalBaseline(repo)
if (!publishedBaseline) throw new Error('发布后 current baseline 丢失')
const { project: publishedProject } = loadPalProject(repo)
const { plan: replay } = planPalResources(publishedBaseline, publishedProject, supply)
const replayRetiredAssets = planPalAssetRetirements({
  repo,
  previousCatalog: validateAssetCatalog(publishedProject.files.get('assets/index.json')),
  targetCatalog: validateAssetCatalog(replay.target.get('assets/index.json')),
})
if (replay.writes.size || replay.deletes.length || replayRetiredAssets.length)
  throw new Error(
    `发布后非零差异: writes=${replay.writes.size} deletes=${replay.deletes.length} ` +
      `conflicts=0 asset-deletes=${replayRetiredAssets.length}`,
  )
console.log(
  `assets: files=${assetResult.files} written=${assetResult.written} unchanged=${assetResult.unchanged} bytes=${assetResult.bytes}`,
)
console.log(
  `published: transaction-changes=${changes.length}; replay writes=0 deletes=0 conflicts=0 asset-deletes=0`,
)
