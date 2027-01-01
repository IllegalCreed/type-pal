import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync } from 'node:fs'
import { join, posix } from 'node:path'
import { loadCompressedArtifacts } from './artifact-compression.mjs'
import { loadArtifactContentAliases } from './artifact-content-alias.mjs'
import {
  artifactRetirementReplayRoots,
  loadArtifactRetirements,
  readArtifactRetirementRows,
} from './artifact-retirement.mjs'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { gitBlobObjectId, loadGitDocumentTree } from './git-document-tree.mjs'
import { markdownLinks } from './markdown.mjs'
import { preservedMarkdownRanges } from './markdown-source-spans.mjs'
import { loadQ2EvidenceArchive } from './q2-evidence-archive.mjs'
import { rewriteLinks } from './relocate.mjs'
import { fileState } from './review-record-storage-io.mjs'
import { parseTerminalJson } from './terminal-json.mjs'
import {
  assertTestingAcquisitionSourceBridge,
  isTestingAcquisitionSourceBridgePath,
  testingAcquisitionSourceBase,
} from './testing-acquisition-source-bridge.mjs'
import {
  assertTestingBattleEvidence,
  isTestingBattleEvidencePath,
} from './testing-battle-publication.mjs'
import {
  loadTestingBattlePublicationBase,
  loadTestingBattleSourceLineage,
} from './testing-battle-source-lineage.mjs'
import { loadTestingContentVersionRebinding } from './testing-content-version-rebinding.mjs'
import {
  restoreTestingE2EChapterOneCommonIssues,
  restoreTestingE2EChapterOneContinuousContract,
  restoreTestingE2EChapterOneDockDialogueSource,
  restoreTestingE2EChapterOneEntrySource,
  restoreTestingE2EChapterOneErrandSource,
  restoreTestingE2EChapterOneInnFadeCaller,
  restoreTestingE2EChapterOneInnFadeOracle,
  restoreTestingE2EChapterOneMotionSource,
  restoreTestingE2EChapterOneWorldSource,
  restoreTestingE2EOpeningRenderFixture,
  restoreTestingE2ESideStoryInteractionSource,
  restoreTestingE2ESuzhouArrivalSource,
  restoreTestingE2EVisibleTouchSource,
} from './testing-e2e-chapter-one-replay.mjs'
import {
  readPublishedStorySource,
  readTestingE2EChapterOneSourceArchive,
  testingE2EChapterOneArchivePath,
} from './testing-e2e-chapter-one-source-archive.mjs'
import {
  isTestingE2EStoryReceipt,
  isTestingE2EStorySource,
  restoreTestingE2EStoryBindings,
  restoreTestingE2ESuzhouArrivalPublication,
  storyReceiptTemplateId,
  storyReceiptVariant,
  testingE2EChapterOneCommonIssuesPath,
  testingE2EChapterOneDockDialogueSourcePath,
  testingE2EChapterOneErrandSourcePath,
  testingE2EChapterOneInnFadeCallerPath,
  testingE2EChapterOneInnFadeOraclePath,
  testingE2EChapterOneInnFadeWitnessPath,
  testingE2EChapterOneMotionSourcePath,
  testingE2EChapterOneWorldSourcePath,
  testingE2EOpeningOraclePath,
  testingE2EStoryContractPath,
  testingE2EStorySourceBase,
  testingE2ESuzhouArrivalReceiptPath,
  testingE2ESuzhouArrivalSourcePath,
} from './testing-e2e-story-source.mjs'
import {
  editorCommandFormSourceBase,
  isEditorCommandFormSource,
  restoreEditorCommandFormBindings,
  retiredCommandFormOracle,
} from './testing-editor-command-form-source.mjs'
import {
  isTestingEditorMapPickingSource,
  isTestingEditorMapPointerSource,
  isTestingEditorMapWorkspaceSource,
  restoreTestingEditorMapPickingBindings,
  restoreTestingEditorMapPointerBindings,
  restoreTestingEditorMapWorkspaceBindings,
  testingEditorMapPickingBase,
  testingEditorMapPointerBase,
  testingEditorMapWorkspaceBase,
} from './testing-editor-map-source-bindings.mjs'
import {
  loadBaiheReturnSourceBindings,
  loadBaiheSourceBindings,
  loadCapitalSourceBindings,
  loadGovernanceSourceBindings,
  loadGuiyinSourceBindings,
  loadJadeGateSourceBindings,
  loadMiaoSourceBindings,
  loadShushanSourceBindings,
  loadYangzhouSourceBindings,
} from './testing-governance-source-bindings.mjs'
import {
  isTestingBattleQualitySource,
  isTestingMenuIsolationSource,
  isTestingReforgeBattleCloseoutSource,
  isTestingReforgeSceneOwnershipSource,
  isTestingReforgeWorldControlsSource,
  isTestingRuntimeOwnershipSource,
  restoreTestingBattleQualitySourceBindings,
  restoreTestingMenuIsolationSourceBindings,
  restoreTestingReforgeBattleCloseoutBindings,
  restoreTestingReforgeSceneOwnershipBindings,
  restoreTestingReforgeWorldControlsBindings,
  restoreTestingRuntimeOwnershipSourceBindings,
  testingBattleQualityPublicationBase,
  testingMenuIsolationPublicationBase,
  testingReforgeBattleCloseoutBase,
  testingReforgeSceneOwnershipBase,
  testingReforgeWorldControlsBase,
  testingRuntimeOwnershipPublicationBase,
} from './testing-reforge-source-bindings.mjs'
import {
  assertBaiheReturnStagePublication,
  assertBaiheStagePublication,
  assertCapitalStagePublication,
  assertGuiyinStagePublication,
  assertIngredientsStagePublication,
  assertJadeGateStagePublication,
  assertMiaoStagePublication,
  assertPrescriptionStagePublication,
  assertRecoveryStagePublication,
  assertShushanStagePublication,
  assertTestingChestSourceBridge,
  assertTestingInnDepartureStagePublication,
  assertTestingPalaceStagePublication,
  assertTestingSourceBridge,
  assertTestingStageEvidence,
  assertTestingStagePublication,
  assertYangzhouStagePublication,
  baiheReturnStageEvidencePath,
  baiheStageEvidencePath,
  capitalStageEvidencePath,
  fixedTestingDocumentSourceReader,
  guiyinStageEvidencePath,
  ingredientsStageEvidencePath,
  isPublishedTestingStagePath,
  isTestingChestSourceBridgePath,
  isTestingInnDepartureStagePath,
  isTestingSourceBridgePath,
  isTestingStageEvidencePath,
  jadeGateStageEvidencePath,
  miaoStageEvidencePath,
  prescriptionStageEvidencePath,
  recoveryStageEvidencePath,
  shushanStageEvidencePath,
  testingChestSourcePath,
  yangzhouStageEvidencePaths,
} from './testing-source-bridge.mjs'
import { assertTestingSourceMaintenance } from './testing-source-maintenance.mjs'
import { testingSourceMaintenanceAdmissions } from './testing-source-maintenance-admission.mjs'

export const documentLocationManifest = 'docs/phase-governance/document-locations.json'
const testingCatalogPath = 'docs/testing/catalog.json'
export const fixedGitSourceUrl = (path, revision = documentLocationAdmission.baseRevision) =>
  `https://github.com/IllegalCreed/type-pal/blob/${revision}/${path.split('/').map(encodeURIComponent).join('/')}`
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const rules = [
  ['docs/ops/guides/README.md', 'docs/engineering/README.md'],
  ['docs/ops/archive/tasks/done', 'docs/tasks/archive/done'],
  ['docs/ops/archive/tasks/cancelled', 'docs/tasks/archive/cancelled'],
  ['docs/ops/archive/protocols', 'docs/engineering/archive/protocols'],
  ['docs/ops/archive/tasks/README.md', 'docs/tasks/archive/task-history.md'],
  ['docs/ops/archive/tasks', 'docs/tasks/archive'],
  ['docs/ops/archive', 'docs/tasks/archive'],
  ['docs/ops/tasks', 'docs/tasks/cards'],
  ['docs/ops/evidence', 'docs/tasks/evidence'],
  ['docs/ops/audits', 'docs/tasks/audits'],
  ['docs/ops/templates', 'docs/tasks/templates'],
  ['docs/ops/guides', 'docs/engineering/guides'],
  ['docs/ops/board.md', 'docs/tasks/board.md'],
  ['docs/ops/README.md', 'docs/tasks/README.md'],
  ...['agent-workflow', 'code-quality', 'document-quality'].map((name) => [
    `docs/ops/${name}.md`,
    `docs/engineering/guides/${name}.md`,
  ]),
]

/** A historical identity is stable; only its live checkout location changes. */
export function currentDocumentPath(path) {
  const rule = rules.find(([from]) => path === from || path.startsWith(`${from}/`))
  return rule ? rule[1] + path.slice(rule[0].length) : path
}

function preservedSpans(text) {
  return preservedMarkdownRanges(text).map((range) => range.text)
}

/** Only visible Markdown destinations change. Prose, fenced commands, native
 * artifacts, and explicitly preserved source spans remain byte-for-byte intact. */
export function transformDocument(
  text,
  from,
  to = currentDocumentPath(from),
  storagePath = (path) => path,
) {
  assert(from.endsWith('.md'), 'mechanical document transform requires Markdown')
  const mapping = {
    get: (path) =>
      path === 'CLAUDE.md' ? fixedGitSourceUrl(path) : storagePath(currentDocumentPath(path)),
  }
  return rewriteLinks(text, from, to, mapping, { protectedRanges: preservedMarkdownRanges(text) })
}

function safePath(path) {
  assert(
    typeof path === 'string' &&
      path.length > 0 &&
      !/[:\\]/u.test(path) &&
      [...path].every((character) => character.codePointAt(0) > 31) &&
      path.split('/').every((part) => part && !['.', '..', '.git'].includes(part)),
    `document location: unsafe path: ${path}`,
  )
  return path
}

function ordinaryBytes(root, path) {
  safePath(path)
  return fileState(root, path, undefined, '').buffer ?? undefined
}

function reviewValid(review, path) {
  // `reviewedLines` is retained as the manifest field name but measures only
  // candidate body extent. It proves neither reading nor independent review;
  // those claims belong to the Owner-admitted conclusion/acceptance scope.
  assert(
    review &&
      ['author', 'reviewer', 'conclusion'].every(
        (key) => typeof review[key] === 'string' && review[key].trim(),
      ) &&
      review.author !== review.reviewer &&
      /^\d{4}-\d{2}-\d{2}$/u.test(review.date ?? '') &&
      Number.isSafeInteger(review.reviewedLines) &&
      review.reviewedLines > 0,
    `document location: independent acceptance record missing: ${path}`,
  )
}

const managedRoots = [
  'docs/tasks',
  'docs/engineering',
  'docs/phase-governance',
  ...artifactRetirementReplayRoots,
]
const managedPath = (path) => managedRoots.some((root) => path.startsWith(`${root}/`))
function currentInventory(root, directories) {
  const paths = []
  const visit = (directory) => {
    let entries
    try {
      entries = readdirSync(join(root, directory), { withFileTypes: true })
    } catch (error) {
      if (error.code === 'ENOENT') return
      throw error
    }
    for (const entry of entries) {
      const path = `${directory}/${entry.name}`
      assert(!entry.isSymbolicLink(), `nonordinary migration inventory: ${path}`)
      if (entry.isDirectory()) visit(path)
      else {
        assert(entry.isFile(), `nonordinary migration inventory: ${path}`)
        paths.push(path)
      }
    }
  }
  for (const directory of directories) visit(directory)
  return paths.sort()
}

/** The manifest is a bounded, separately admitted change set. It never rewrites
 * old registry/review identities, source pins, ownership, or semantic signatures. */
export function loadDocumentLocations(root, admission = documentLocationAdmission) {
  const manifestBytes = ordinaryBytes(root, documentLocationManifest)
  if (!manifestBytes) {
    assert(!admission.manifestSha256, 'document location: admitted manifest missing')
    return undefined
  }
  assert.equal(
    hash(manifestBytes),
    admission.manifestSha256,
    'document location: unaccepted manifest',
  )
  assert(manifestBytes.length <= 1_048_576, 'document location: root manifest exceeds 1 MiB')
  const manifest = JSON.parse(manifestBytes)
  assert(
    manifest.schemaVersion === 1 &&
      manifest.kind === 'document-location-migration' &&
      manifest.baseRevision === admission.baseRevision &&
      ['documents', 'additions', 'retired'].every((key) => Array.isArray(manifest[key])) &&
      (manifest.artifacts === undefined || Array.isArray(manifest.artifacts)) &&
      (manifest.artifactAliases === undefined || Array.isArray(manifest.artifactAliases)) &&
      (manifest.compressedArtifacts === undefined || Array.isArray(manifest.compressedArtifacts)) &&
      (manifest.retiredArtifacts === undefined ||
        Array.isArray(manifest.retiredArtifacts) ||
        (manifest.retiredArtifacts && typeof manifest.retiredArtifacts === 'object')),
    'document location: invalid contract or frozen source revision',
  )
  const physicalState = (path, parents) => fileState(root, safePath(path), parents, '')
  const retirementList = readArtifactRetirementRows({
    declaration: manifest.retiredArtifacts,
    artifacts: manifest.artifacts,
    readState: physicalState,
    safePath,
  })
  const requiredSourcePaths = [
    ...manifest.documents.map((row) => row.path),
    ...manifest.retired.map((row) => row.path),
    ...(manifest.compressedArtifacts ?? []).map((row) => row.path),
    ...(manifest.artifactAliases ?? []).flatMap((row) => [row.path, row.receipt]),
  ]
  const source = loadGitDocumentTree(root, manifest.baseRevision, requiredSourcePaths)
  const changes = new Map()
  const additions = new Map()
  const artifacts = new Map()
  const q2Archive =
    admission.q2EvidenceRevision === undefined
      ? undefined
      : loadQ2EvidenceArchive(root, admission.q2EvidenceRevision, manifest.artifacts ?? [])
  const retired = new Map()
  const identities = new Map()
  const auditedPaths = new Set()
  for (const path of source.entries.keys()) {
    const target = currentDocumentPath(path)
    assert(!identities.has(target), `document location: path collision: ${target}`)
    identities.set(target, path)
  }
  for (const row of manifest.documents) {
    safePath(row.path)
    assert(source.entries.has(row.path), `document location: changed source missing: ${row.path}`)
    assert(!changes.has(row.path), `document location: duplicate change: ${row.path}`)
    assert(
      ((row.path.endsWith('.md') && ['links', 'reviewed'].includes(row.mode)) ||
        ((isTestingSourceBridgePath(row.path) ||
          (admission.testingAcquisitionSourceBaseRevision !== undefined &&
            isTestingAcquisitionSourceBridgePath(row.path))) &&
          row.mode === 'testing-source-bridge')) &&
        ((row.mode === 'links' && row.afterSha256 === undefined) ||
          /^[a-f\d]{64}$/u.test(row.afterSha256 ?? '')),
      `document location: unsupported body change: ${row.path}`,
    )
    if (row.mode !== 'links') reviewValid(row.review, row.path)
    else
      assert(
        !row.templateId &&
          !row.variant &&
          !row.review &&
          row.historyOverlay === undefined &&
          row.historyDisposition === undefined,
        'links cannot grant semantics',
      )
    assert(
      row.historyDisposition === undefined || row.historyDisposition === 'fixed-git-source',
      'unknown history disposition',
    )
    if (row.mode === 'testing-source-bridge')
      assert(
        !row.templateId &&
          !row.variant &&
          row.historyOverlay === undefined &&
          row.historyDisposition === undefined,
        'testing source bridge cannot override a native template or history role',
      )
    changes.set(row.path, { ...row })
  }
  const stagePublicationRevision = admission.testingCatalogStagePublicationBaseRevision
  if (stagePublicationRevision !== undefined) {
    assert(/^[a-f\d]{40}$/u.test(stagePublicationRevision), 'fixed stage publication base required')
    assert(
      changes.get(testingCatalogPath)?.mode === 'testing-source-bridge' &&
        /^[a-f\d]{40}$/u.test(admission.testingCatalogMaintenanceRevision ?? ''),
      'stage publication requires both fixed catalog source layers',
    )
  }
  const palacePublicationRevision = admission.testingCatalogPalacePublicationBaseRevision
  if (palacePublicationRevision !== undefined)
    assert(
      stagePublicationRevision !== undefined && /^[a-f\d]{40}$/u.test(palacePublicationRevision),
      '010 stage publication requires both fixed stage publication bases',
    )
  const postPalaceRevision = admission.testingCatalogPostPalaceBaseRevision
  if (postPalaceRevision !== undefined)
    assert(
      palacePublicationRevision !== undefined && /^[a-f\d]{40}$/u.test(postPalaceRevision),
      'chest source bridge requires the fixed 010 publication',
    )
  const postPalace =
    postPalaceRevision === undefined
      ? undefined
      : loadGitDocumentTree(root, postPalaceRevision, [testingCatalogPath])
  const acquisitionRevision = admission.testingAcquisitionSourceBaseRevision
  if (acquisitionRevision !== undefined)
    assert(
      postPalace && acquisitionRevision === testingAcquisitionSourceBase,
      'acquisition source bridge requires the fixed accepted predecessor after 010',
    )
  const preAcquisition =
    acquisitionRevision === undefined
      ? undefined
      : loadGitDocumentTree(root, acquisitionRevision, [testingCatalogPath])
  const battlePublicationRevision = admission.testingCatalogBattlePublicationBaseRevision
  const battlePublication = loadTestingBattlePublicationBase(
    battlePublicationRevision,
    preAcquisition,
    (revision) => loadGitDocumentTree(root, revision, [testingCatalogPath]),
  )
  const readCurrentSource = (sourcePath) => ordinaryBytes(root, sourcePath)
  // Apply source updates newest first for both document and metadata reads.
  function sourceApplicability({
    readCurrent,
    revision,
    baseRevision,
    restoreBindings,
    restoreSource,
    readPublishedSource,
    isSource,
    retiredSource,
  }) {
    if (!revision) return { read: readCurrent, restore: (_path, bytes) => bytes }
    const fixed = loadGitDocumentTree(root, revision, [])
    const base = loadGitDocumentTree(root, baseRevision, [])
    const readCandidate = (path, readSource = readCurrent) =>
      restoreSource
        ? restoreSource(path, readSource(path), fixed.read, readSource)
        : readSource(path)
    const readPublishedCandidate = readPublishedSource
      ? (path) => readCandidate(path, (name) => readPublishedSource(name, fixed.read))
      : readCandidate
    const restore = (path, bytes) =>
      restoreBindings(path, bytes, {
        readSource: readPublishedCandidate,
        readBase: base.read,
        readFixed: fixed.read,
      })
    return {
      restore,
      readCandidate,
      readPublishedCandidate,
      read(path) {
        const live = readPublishedCandidate(path)
        if (!isSource(path)) return live && restore(path, live)
        const pinned = fixed.read(path)
        if (path === retiredSource) {
          assert(
            live === undefined && pinned === undefined,
            `retired source must stay absent: ${path}`,
          )
        } else {
          assert(live?.equals(pinned), `source differs from its admitted candidate: ${path}`)
        }
        return base.read(path)
      },
    }
  }
  const menuIsolationRevision = admission.testingMenuIsolationSourceRevision
  if (menuIsolationRevision)
    assert(
      admission.testingQ2DisplaySourceRevision && /^[a-f0-9]{40}$/u.test(menuIsolationRevision),
    )
  const runtimeOwnershipRevision = admission.testingRuntimeOwnershipSourceRevision
  if (runtimeOwnershipRevision)
    assert(
      menuIsolationRevision && /^[a-f0-9]{40}$/u.test(runtimeOwnershipRevision),
      'runtime ownership source requires the admitted menu isolation stage',
    )
  const q2QuestReportRevision = admission.testingQ2QuestReportRevision
  if (q2QuestReportRevision !== undefined)
    assert(runtimeOwnershipRevision, 'Q2 quest report requires the runtime ownership source stage')
  const q2QuestReport =
    q2QuestReportRevision && loadGitDocumentTree(root, q2QuestReportRevision, [])
  const battleQualityRevision = admission.testingBattleQualitySourceRevision
  if (battleQualityRevision)
    assert(
      runtimeOwnershipRevision && /^[a-f0-9]{40}$/u.test(battleQualityRevision),
      'battle quality source requires the admitted runtime ownership stage',
    )
  const battleCloseoutRevision = admission.testingReforgeBattleCloseoutRevision
  if (battleCloseoutRevision)
    assert(battleQualityRevision && /^[a-f0-9]{40}$/u.test(battleCloseoutRevision))
  const worldControlsRevision = admission.testingReforgeWorldControlsRevision
  if (worldControlsRevision)
    assert(battleCloseoutRevision && /^[a-f0-9]{40}$/u.test(worldControlsRevision))
  const sceneOwnershipRevision = admission.testingReforgeSceneOwnershipRevision
  if (sceneOwnershipRevision)
    assert(worldControlsRevision && /^[a-f0-9]{40}$/u.test(sceneOwnershipRevision))
  const editorMapWorkspaceRevision = admission.testingEditorMapWorkspaceSourceRevision
  if (editorMapWorkspaceRevision)
    assert(sceneOwnershipRevision && /^[a-f0-9]{40}$/u.test(editorMapWorkspaceRevision))
  const editorMapPointerRevision = admission.testingEditorMapPointerSourceRevision
  if (editorMapPointerRevision)
    assert(editorMapWorkspaceRevision && /^[a-f0-9]{40}$/u.test(editorMapPointerRevision))
  const editorMapPickingRevision = admission.testingEditorMapPickingSourceRevision
  if (editorMapPickingRevision)
    assert(editorMapPointerRevision && /^[a-f0-9]{40}$/u.test(editorMapPickingRevision))
  const editorCommandFormRevision = admission.testingEditorCommandFormSourceRevision
  if (editorCommandFormRevision)
    assert(editorMapPickingRevision && /^[a-f0-9]{40}$/u.test(editorCommandFormRevision))
  const e2eStoryRevision = admission.testingE2EStorySourceRevision
  if (e2eStoryRevision)
    assert(editorCommandFormRevision && /^[a-f0-9]{40}$/u.test(e2eStoryRevision))
  const baiheBaseRevision = admission.testingCatalogBaiheBaseRevision
  if (baiheBaseRevision !== undefined)
    assert(
      admission.testingCatalogInnDeparturePublicationRevision &&
        /^[a-f0-9]{40}$/u.test(baiheBaseRevision),
    )
  const baiheBase =
    baiheBaseRevision && loadGitDocumentTree(root, baiheBaseRevision, [testingCatalogPath])
  const prescriptionRevision = admission.testingCatalogPrescriptionBaseRevision
  if (prescriptionRevision !== undefined)
    assert(baiheBase && /^[a-f0-9]{40}$/u.test(prescriptionRevision))
  const prescriptionBase =
    prescriptionRevision && loadGitDocumentTree(root, prescriptionRevision, [testingCatalogPath])
  const ingredientsRevision = admission.testingCatalogIngredientsBaseRevision
  if (ingredientsRevision !== undefined)
    assert(prescriptionBase && /^[a-f0-9]{40}$/u.test(ingredientsRevision))
  const ingredientsBase =
    ingredientsRevision && loadGitDocumentTree(root, ingredientsRevision, [testingCatalogPath])
  const recoveryRevision = admission.testingCatalogRecoveryBaseRevision
  if (recoveryRevision !== undefined)
    assert(ingredientsBase && /^[a-f0-9]{40}$/u.test(recoveryRevision))
  const recoveryBase =
    recoveryRevision && loadGitDocumentTree(root, recoveryRevision, [testingCatalogPath])
  const jadeGateRevision = admission.testingCatalogJadeGateBaseRevision
  if (jadeGateRevision !== undefined)
    assert(recoveryBase && /^[a-f0-9]{40}$/u.test(jadeGateRevision))
  const jadeGateBase =
    jadeGateRevision && loadGitDocumentTree(root, jadeGateRevision, [testingCatalogPath])
  const returnRevision = admission.testingCatalogBaiheReturnBaseRevision
  if (returnRevision !== undefined) assert(jadeGateBase && /^[a-f0-9]{40}$/u.test(returnRevision))
  const returnBase =
    returnRevision &&
    loadGitDocumentTree(root, returnRevision, [testingCatalogPath, testingE2EStoryContractPath])
  const guiyinRevision = admission.testingCatalogGuiyinBaseRevision
  if (guiyinRevision !== undefined) assert(returnBase && /^[a-f0-9]{40}$/u.test(guiyinRevision))
  const guiyinBase =
    guiyinRevision &&
    loadGitDocumentTree(root, guiyinRevision, [testingCatalogPath, testingE2EStoryContractPath])
  const yangzhouRevision = admission.testingCatalogYangzhouBaseRevision
  if (yangzhouRevision !== undefined) assert(guiyinBase && /^[a-f0-9]{40}$/u.test(yangzhouRevision))
  const yangzhouBase =
    yangzhouRevision &&
    loadGitDocumentTree(root, yangzhouRevision, [testingCatalogPath, testingE2EStoryContractPath])
  const capitalRevision = admission.testingCatalogCapitalBaseRevision
  if (capitalRevision !== undefined) assert(yangzhouBase && /^[a-f0-9]{40}$/u.test(capitalRevision))
  const capitalBase =
    capitalRevision &&
    loadGitDocumentTree(root, capitalRevision, [testingCatalogPath, testingE2EStoryContractPath])
  const shushanRevision = admission.testingCatalogShushanBaseRevision
  if (shushanRevision !== undefined) assert(capitalBase && /^[a-f0-9]{40}$/u.test(shushanRevision))
  const shushanBase =
    shushanRevision &&
    loadGitDocumentTree(root, shushanRevision, [testingCatalogPath, testingE2EStoryContractPath])
  const miaoRevision = admission.testingCatalogMiaoBaseRevision
  if (miaoRevision !== undefined) assert(shushanBase && /^[a-f0-9]{40}$/u.test(miaoRevision))
  const miaoBase =
    miaoRevision &&
    loadGitDocumentTree(root, miaoRevision, [testingCatalogPath, testingE2EStoryContractPath])
  const miaoBindings =
    miaoBase && loadMiaoSourceBindings(miaoRevision, miaoBase.read, readCurrentSource)
  const shushanBindings =
    shushanBase &&
    loadShushanSourceBindings(
      shushanRevision,
      shushanBase.read,
      miaoBindings?.readPrevious ?? readCurrentSource,
    )
  const capitalBindings =
    capitalBase &&
    loadCapitalSourceBindings(
      capitalRevision,
      capitalBase.read,
      shushanBindings?.readPrevious ?? readCurrentSource,
    )
  const yangzhouBindings =
    yangzhouBase &&
    loadYangzhouSourceBindings(
      yangzhouRevision,
      yangzhouBase.read,
      capitalBindings?.readPrevious ?? readCurrentSource,
    )
  const guiyinBindings =
    guiyinBase &&
    loadGuiyinSourceBindings(
      guiyinRevision,
      guiyinBase.read,
      yangzhouBindings?.readPrevious ?? readCurrentSource,
    )
  const returnBindings =
    returnBase &&
    loadBaiheReturnSourceBindings(
      returnRevision,
      returnBase.read,
      guiyinBindings?.readPrevious ?? readCurrentSource,
    )
  const gateBindings =
    jadeGateBase &&
    loadJadeGateSourceBindings(
      jadeGateRevision,
      jadeGateBase.read,
      returnBindings?.readPrevious ?? readCurrentSource,
    )
  const villageBindings =
    ingredientsBase &&
    loadBaiheSourceBindings(
      ingredientsRevision,
      ingredientsBase.read,
      gateBindings?.readPrevious ?? readCurrentSource,
    )
  // A later chapter can rebind an oracle that was already reviewed by governance.
  const governance = admission.testingGovernanceBindings
  const rebindings =
    governance &&
    loadGovernanceSourceBindings(
      governance,
      loadGitDocumentTree(root, governance.baseRevision, []).read,
      villageBindings?.readPrevious ?? readCurrentSource,
    )
  const innDepartureRevision = admission.testingCatalogInnDeparturePublicationRevision
  if (innDepartureRevision !== undefined)
    assert(
      e2eStoryRevision &&
        /^[a-f0-9]{40}$/u.test(innDepartureRevision) &&
        changes.get(testingCatalogPath)?.mode === 'testing-source-bridge',
      '023 stage publication requires a fixed story catalog predecessor',
    )
  const innDeparture =
    innDepartureRevision && loadGitDocumentTree(root, innDepartureRevision, [testingCatalogPath])
  const suzhouArrivalRevision = admission.testingE2ESuzhouArrivalPublicationRevision
  if (suzhouArrivalRevision !== undefined)
    assert(
      innDeparture &&
        typeof suzhouArrivalRevision === 'string' &&
        /^[a-f0-9]{40}$/u.test(suzhouArrivalRevision) &&
        changes.get(testingE2EStoryContractPath)?.mode === 'reviewed',
      '024 publication requires the reviewed story contract and the admitted 023 predecessor',
    )
  const suzhouArrival =
    suzhouArrivalRevision &&
    loadGitDocumentTree(root, suzhouArrivalRevision, [
      testingE2EStoryContractPath,
      testingE2ESuzhouArrivalReceiptPath,
      testingE2ESuzhouArrivalSourcePath,
    ])
  const chapterOneRevision = admission.testingE2EChapterOneSourceRevision
  const chapterOneRecording = ['scripts/e2e/boat-game.mjs', 'scripts/e2e/boat-journey.mjs']
  const chapterOneRenderSources = new Set([
    'scripts/e2e/evidence-recorder.mjs',
    'scripts/e2e/inn-observer.mjs',
    'scripts/e2e/kitchen-observer.mjs',
    'scripts/e2e/meal-observer.mjs',
    'scripts/e2e/npc-transition-contract.mjs',
    'scripts/e2e/opening-matrix-observer.mjs',
  ])
  if (chapterOneRevision !== undefined)
    assert(suzhouArrival, 'chapter one source requires the admitted 024 predecessor')
  const chapterOne =
    chapterOneRevision &&
    loadGitDocumentTree(root, chapterOneRevision, [
      testingE2ESuzhouArrivalSourcePath,
      testingE2EChapterOneWorldSourcePath,
      testingE2EChapterOneErrandSourcePath,
      testingE2EChapterOneCommonIssuesPath,
      ...chapterOneRecording,
      ...chapterOneRenderSources,
    ])
  const chapterOneEntryRevision = admission.testingE2EChapterOneEntrySourceRevision
  if (chapterOneEntryRevision !== undefined)
    assert(chapterOne && /^[a-f0-9]{40}$/u.test(chapterOneEntryRevision))
  const chapterOneEntry =
    chapterOneEntryRevision &&
    loadGitDocumentTree(root, chapterOneEntryRevision, [testingE2ESuzhouArrivalSourcePath])
  const sideStoryInteraction = admission.testingE2ESideStoryInteractionSourceSha256
  if (sideStoryInteraction !== undefined)
    assert(chapterOne && /^[a-f0-9]{64}$/u.test(sideStoryInteraction))
  const visibleTouchSource = admission.testingE2EChapterOneVisibleTouchSourceSha256
  if (visibleTouchSource !== undefined)
    assert(sideStoryInteraction && /^[a-f0-9]{64}$/u.test(visibleTouchSource))
  const continuousCallers = new Set([
    'scripts/e2e/island-entrance.mjs',
    'scripts/e2e/fairy-island-maze-game.mjs',
    'scripts/e2e/fairy-island-maze-reforge.mjs',
    'scripts/e2e/fairy-island-pool-game.mjs',
    'scripts/e2e/fairy-island-pool-reforge.mjs',
    'scripts/e2e/water-moon-palace-game.mjs',
    'scripts/e2e/water-moon-palace-reforge.mjs',
    testingE2EChapterOneInnFadeCallerPath,
  ])
  const continuationRevision = admission.testingE2EChapterOneContinuationRevision
  if (continuationRevision !== undefined)
    assert(chapterOne && /^[a-f0-9]{40}$/u.test(continuationRevision))
  const continuation =
    continuationRevision && loadGitDocumentTree(root, continuationRevision, [...continuousCallers])
  const archivedChapterOne = admission.testingE2EChapterOneSourceArchive
  const archivedChapterOnePatch =
    archivedChapterOne && readCurrentSource(testingE2EChapterOneArchivePath)
  if (archivedChapterOne)
    assert(
      visibleTouchSource && continuation && archivedChapterOnePatch,
      'chapter one historical archive requires its admitted source chain',
    )
  const chapterOneSources =
    archivedChapterOne &&
    readTestingE2EChapterOneSourceArchive(root, archivedChapterOne, archivedChapterOnePatch)
  const publishedStoryEntries =
    chapterOneSources &&
    new Map(
      parseTerminalJson(innDeparture.read(testingCatalogPath)).entries.map((entry) => [
        entry.id,
        entry,
      ]),
    )

  function readBeforeContinuation(path, current, readSource = readCurrentSource) {
    if (!continuation || !continuousCallers.has(path)) return undefined
    const before = chapterOne.read(path)
    const admitted = continuation.read(path)
    const live = current ?? readSource(path)
    const candidate =
      path === testingE2EChapterOneInnFadeCallerPath
        ? restoreTestingE2EChapterOneInnFadeCaller(
            live,
            admitted,
            readSource(testingE2EChapterOneInnFadeWitnessPath),
          )
        : live
    assert(
      before && candidate?.equals(admitted),
      `chapter one continuous caller differs from its admitted Git tree: ${path}`,
    )
    return before
  }
  const e2eStory = sourceApplicability({
    readCurrent: readCurrentSource,
    revision: e2eStoryRevision,
    baseRevision: testingE2EStorySourceBase,
    readPublishedSource:
      chapterOneSources &&
      ((path, readFixed) => {
        if (chapterOneSources.has(path)) return chapterOneSources.get(path)
        if (continuousCallers.has(path)) return continuation.read(path)
        if (
          chapterOneRenderSources.has(path) ||
          path === testingE2EChapterOneWorldSourcePath ||
          path === testingE2EChapterOneErrandSourcePath
        )
          return chapterOne.read(path)
        // The published ownership checks predate the foreground timing tests.
        if (
          isTestingE2EStorySource(path) ||
          path === 'packages/reforge/src/world-motion-runtime.test.ts'
        )
          return readFixed(path)
        return (
          rebindings?.priorSource(path) ??
          (yangzhouBindings?.readPrevious ?? readCurrentSource)(path)
        )
      }),
    restoreSource(path, current, readFixed, readSource) {
      const previousCaller = readBeforeContinuation(path, current, readSource)
      if (previousCaller) return previousCaller
      if (chapterOne && chapterOneRenderSources.has(path)) {
        const previous = readFixed(path)
        assert(
          current && chapterOne.read(path)?.equals(current) && previous,
          `chapter one render source drift: ${path}`,
        )
        return previous
      }
      if (chapterOne && path === testingE2EChapterOneWorldSourcePath)
        return restoreTestingE2EChapterOneWorldSource(
          current,
          readFixed(path),
          chapterOne.read(path),
        )
      if (chapterOne && path === testingE2EChapterOneErrandSourcePath)
        return restoreTestingE2EChapterOneErrandSource(
          current,
          readFixed(path),
          chapterOne.read(path),
        )
      if (chapterOne && path === testingE2EChapterOneDockDialogueSourcePath)
        return restoreTestingE2EChapterOneDockDialogueSource(current, readFixed(path))
      if (chapterOne && path === testingE2EChapterOneInnFadeOraclePath)
        return restoreTestingE2EChapterOneInnFadeOracle(
          current,
          readFixed(path),
          readSource(testingE2EChapterOneInnFadeWitnessPath),
        )
      if (visibleTouchSource && path === testingE2EOpeningOraclePath)
        return restoreTestingE2EOpeningRenderFixture(current, readFixed(path))
      if (visibleTouchSource && path === testingE2EChapterOneMotionSourcePath)
        return restoreTestingE2EChapterOneMotionSource(current, readFixed(path))
      if (!suzhouArrival || path !== testingE2ESuzhouArrivalSourcePath) return current
      if (visibleTouchSource)
        current = restoreTestingE2EVisibleTouchSource(
          current,
          visibleTouchSource,
          sideStoryInteraction,
        )
      if (sideStoryInteraction)
        current = restoreTestingE2ESideStoryInteractionSource(
          current,
          chapterOne.read(path),
          sideStoryInteraction,
        )
      const published = suzhouArrival.read(path)
      const suzhouSource = chapterOne
        ? restoreTestingE2EChapterOneEntrySource(
            current,
            published,
            chapterOne.read(path),
            chapterOneEntry ? chapterOneEntry.read(path) : undefined,
          )
        : current
      return restoreTestingE2ESuzhouArrivalSource(suzhouSource, readFixed(path), published)
    },
    restoreBindings(path, current, inputs) {
      // Direct validation and dependency reads must replay the same catalog.
      if (miaoBase && path === testingCatalogPath) {
        assertMiaoStagePublication(miaoBindings.publicationBase, current, additions)
        current = miaoBase.read(path)
      } else if (miaoBindings) current = miaoBindings.restore(path, current)
      if (shushanBase && path === testingCatalogPath) {
        assertShushanStagePublication(shushanBindings.publicationBase, current, additions)
        current = shushanBase.read(path)
      } else if (shushanBindings) current = shushanBindings.restore(path, current)
      if (capitalBase && path === testingCatalogPath) {
        assertCapitalStagePublication(capitalBindings.publicationBase, current, additions)
        current = capitalBase.read(path)
      } else if (capitalBindings) current = capitalBindings.restore(path, current)
      if (yangzhouBase && path === testingCatalogPath) {
        assertYangzhouStagePublication(yangzhouBindings.publicationBase, current, additions)
        current = yangzhouBase.read(path)
      } else if (yangzhouBindings) current = yangzhouBindings.restore(path, current)
      if (guiyinBase && path === testingCatalogPath) {
        assertGuiyinStagePublication(guiyinBindings.publicationBase, current, additions)
        current = guiyinBase.read(path)
      }
      if (returnBase && path === testingCatalogPath) {
        assertBaiheReturnStagePublication(returnBindings.publicationBase, current, additions)
        current = returnBase.read(path)
      }
      if (jadeGateBase && path === testingCatalogPath) {
        const previous = jadeGateBase.read(path)
        assertJadeGateStagePublication(gateBindings.publicationBase, current, additions)
        current = previous
      }
      if (recoveryBase && path === testingCatalogPath) {
        const previous = recoveryBase.read(path)
        assertRecoveryStagePublication(previous, current, additions)
        current = previous
      }
      if (ingredientsBase && path === testingCatalogPath) {
        assertIngredientsStagePublication(villageBindings.publicationBase, current, additions)
        current = ingredientsBase.read(path)
      }
      if (prescriptionBase && path === testingCatalogPath) {
        const previous = prescriptionBase.read(path)
        assertPrescriptionStagePublication(previous, current, additions)
        current = previous
      }
      if (baiheBase && path === testingCatalogPath) {
        const previous = baiheBase.read(path)
        assertBaiheStagePublication(previous, current, additions)
        current = previous
      }
      if (q2Archive) current = q2Archive.restoreReport(path, current)
      if (rebindings) current = rebindings.restore(path, current)
      const restoreStory = (bytes) =>
        restoreTestingE2EStoryBindings(path, bytes, {
          ...inputs,
          readSource:
            chapterOneSources && path.startsWith('docs/testing/')
              ? fixedTestingDocumentSourceReader(path, bytes, inputs.readFixed, inputs.readSource)
              : inputs.readSource,
        })
      if (chapterOne && path === testingE2EChapterOneCommonIssuesPath) {
        const previous = restoreTestingE2EChapterOneCommonIssues(
          current,
          inputs.readFixed(path),
          chapterOne.read(path),
        )
        return restoreStory(previous)
      }
      if (
        suzhouArrival &&
        (path === testingE2EStoryContractPath || path === testingE2ESuzhouArrivalReceiptPath)
      ) {
        const publication =
          continuation && path === testingE2EStoryContractPath
            ? restoreTestingE2EChapterOneContinuousContract(
                current,
                suzhouArrival.read(path),
                changes.get(path).afterSha256,
                returnBase?.read(path),
                guiyinBase?.read(path),
                yangzhouBase?.read(path),
                capitalBase?.read(path),
                shushanBase?.read(path),
                miaoBase?.read(path),
              )
            : current
        return restoreTestingE2ESuzhouArrivalPublication(
          path,
          publication,
          inputs,
          suzhouArrival.read,
        )
      }
      if (innDeparture && path === testingCatalogPath) {
        assert(
          innDeparture.read(path)?.equals(current),
          '023 stage publication differs from its fixed catalog',
        )
        const previous = inputs.readFixed(path)
        assertTestingInnDepartureStagePublication(previous, current, additions)
        return restoreStory(previous)
      }
      return restoreStory(current)
    },
    isSource: isTestingE2EStorySource,
  })
  const editorCommandForm = sourceApplicability({
    readCurrent: e2eStory.read,
    revision: editorCommandFormRevision,
    baseRevision: editorCommandFormSourceBase,
    restoreBindings: restoreEditorCommandFormBindings,
    isSource: isEditorCommandFormSource,
    retiredSource: retiredCommandFormOracle,
  })
  const editorMapPicking = sourceApplicability({
    readCurrent: editorCommandForm.read,
    revision: editorMapPickingRevision,
    baseRevision: testingEditorMapPickingBase,
    restoreBindings: restoreTestingEditorMapPickingBindings,
    isSource: isTestingEditorMapPickingSource,
  })
  const editorMapPointer = sourceApplicability({
    readCurrent: editorMapPicking.read,
    revision: editorMapPointerRevision,
    baseRevision: testingEditorMapPointerBase,
    restoreBindings: restoreTestingEditorMapPointerBindings,
    isSource: isTestingEditorMapPointerSource,
  })
  const editorMapWorkspace = sourceApplicability({
    readCurrent: editorMapPointer.read,
    revision: editorMapWorkspaceRevision,
    baseRevision: testingEditorMapWorkspaceBase,
    restoreBindings: restoreTestingEditorMapWorkspaceBindings,
    isSource: isTestingEditorMapWorkspaceSource,
  })
  const sceneOwnership = sourceApplicability({
    readCurrent: editorMapWorkspace.read,
    revision: sceneOwnershipRevision,
    baseRevision: testingReforgeSceneOwnershipBase,
    restoreBindings: restoreTestingReforgeSceneOwnershipBindings,
    isSource: isTestingReforgeSceneOwnershipSource,
  })
  const worldControls = sourceApplicability({
    readCurrent: sceneOwnership.read,
    revision: worldControlsRevision,
    baseRevision: testingReforgeWorldControlsBase,
    restoreBindings: restoreTestingReforgeWorldControlsBindings,
    isSource: isTestingReforgeWorldControlsSource,
  })
  const battleCloseout = sourceApplicability({
    readCurrent: worldControls.read,
    revision: battleCloseoutRevision,
    baseRevision: testingReforgeBattleCloseoutBase,
    restoreBindings: restoreTestingReforgeBattleCloseoutBindings,
    isSource: isTestingReforgeBattleCloseoutSource,
  })
  const battleQuality = sourceApplicability({
    readCurrent: battleCloseout.read,
    revision: battleQualityRevision,
    baseRevision: testingBattleQualityPublicationBase,
    restoreBindings: restoreTestingBattleQualitySourceBindings,
    isSource: isTestingBattleQualitySource,
  })
  const runtimeOwnership = sourceApplicability({
    readCurrent: battleQuality.read,
    revision: runtimeOwnershipRevision,
    baseRevision: testingRuntimeOwnershipPublicationBase,
    restoreBindings: (path, bytes, inputs) =>
      restoreTestingRuntimeOwnershipSourceBindings(path, bytes, {
        ...inputs,
        readQ2QuestReport: q2QuestReport?.read,
      }),
    isSource: isTestingRuntimeOwnershipSource,
  })
  const menuIsolation = sourceApplicability({
    readCurrent: runtimeOwnership.read,
    revision: menuIsolationRevision,
    baseRevision: testingMenuIsolationPublicationBase,
    restoreBindings: restoreTestingMenuIsolationSourceBindings,
    isSource: isTestingMenuIsolationSource,
  })
  const versionAdmission = admission.testingContentVersionRebinding
  const versionBase =
    versionAdmission && loadGitDocumentTree(root, versionAdmission.baseRevision, [])
  const versionPublicationBase = versionAdmission?.publicationBaseRevision
    ? loadGitDocumentTree(root, versionAdmission.publicationBaseRevision, [])
    : versionBase
  const versionRebinding =
    versionPublicationBase &&
    loadTestingContentVersionRebinding({
      admission: versionAdmission,
      readCurrent: menuIsolation.read,
      readPredecessor: versionPublicationBase.read,
      readAcceptedSource: versionBase.read,
    })
  const readSource = versionRebinding
    ? (path) => {
        const live = versionRebinding.readPredecessorSource(path)
        return live && versionRebinding.restore(path, live)
      }
    : menuIsolation.read
  const battleReplay = loadTestingBattleSourceLineage({
    admission,
    publication: battlePublication,
    readCurrent: readSource,
    readBeforeVersionRebinding: menuIsolation.read,
    loadTree: (revision) => loadGitDocumentTree(root, revision, []),
  })
  // The acquisition bridge only accepts changes to its admitted successor sources.
  const readPredecessorSource = preAcquisition
    ? (path) => {
        const fixed = preAcquisition.read(path)
        battleReplay.assertAcquisitionPredecessor(path, fixed)
        return fixed
      }
    : readSource
  const acquisitionPrevious = (path, current) =>
    preAcquisition && isTestingAcquisitionSourceBridgePath(path)
      ? preAcquisition.read(path)
      : current
  const assertAcquisitionSuccessor = (path, previous, current) => {
    if (previous.equals(current)) return
    assert(preAcquisition, 'acquisition source snapshot missing')
    const readCandidate = fixedTestingDocumentSourceReader(
      path,
      current,
      battlePublication?.fixed.readSource,
      battleReplay.readAcquisitionSource,
      // The earlier project victory bridge emits a compact JSON body.
      admission.testingBattleHandoffSourceRevision && path.endsWith('.json')
        ? (bytes) => Buffer.from(JSON.stringify(parseTerminalJson(bytes)))
        : undefined,
    )
    assertTestingAcquisitionSourceBridge(path, previous, current, readCandidate, {
      revision: acquisitionRevision,
      readSource: preAcquisition.read,
    })
  }
  for (const row of manifest.additions) {
    safePath(row.path)
    const nativeStage =
      stagePublicationRevision !== undefined &&
      isTestingStageEvidencePath(row.path) &&
      (row.path !== recoveryStageEvidencePath || recoveryBase !== undefined) &&
      (row.path !== miaoStageEvidencePath || miaoBase !== undefined) &&
      (row.path !== shushanStageEvidencePath || shushanBase !== undefined) &&
      (row.path !== capitalStageEvidencePath || capitalBase !== undefined) &&
      (!yangzhouStageEvidencePaths.has(row.path) || yangzhouBase !== undefined) &&
      (row.path !== guiyinStageEvidencePath || guiyinBase !== undefined) &&
      (row.path !== baiheReturnStageEvidencePath || returnBase !== undefined) &&
      (row.path !== jadeGateStageEvidencePath || jadeGateBase !== undefined) &&
      (row.path !== ingredientsStageEvidencePath || ingredientsBase !== undefined) &&
      (row.path !== prescriptionStageEvidencePath || prescriptionBase !== undefined) &&
      (row.path !== baiheStageEvidencePath || baiheBase !== undefined) &&
      (!isTestingInnDepartureStagePath(row.path) || innDeparture !== undefined) &&
      (row.path !== 'docs/testing/e2e/evidence/e2e-010.json' ||
        palacePublicationRevision !== undefined)
    const nativeBattle =
      battlePublicationRevision !== undefined && isTestingBattleEvidencePath(row.path)
    const nativeStory =
      e2eStoryRevision !== undefined &&
      isTestingE2EStoryReceipt(row.path) &&
      (row.path !== testingE2ESuzhouArrivalReceiptPath || suzhouArrival !== undefined)
    assert(
      row.path.startsWith('docs/') &&
        (row.path.endsWith('.md') ||
          ((nativeStage || nativeBattle) &&
            row.templateId === 'test-machine-evidence-v1' &&
            row.variant === undefined &&
            row.historyOverlay === undefined) ||
          (nativeStory &&
            row.templateId === storyReceiptTemplateId &&
            row.variant === storyReceiptVariant &&
            row.historyOverlay === undefined)) &&
        !identities.has(row.path) &&
        !additions.has(row.path) &&
        typeof row.templateId === 'string' &&
        /^[a-f\d]{64}$/u.test(row.afterSha256 ?? ''),
      `document location: invalid or colliding addition: ${row.path}`,
    )
    reviewValid(row.review, row.path)
    additions.set(row.path, row)
  }
  if (suzhouArrival)
    assert(
      additions.has(testingE2ESuzhouArrivalReceiptPath),
      '024 publication requires its admitted receipt',
    )
  for (const row of manifest.artifacts ?? []) {
    safePath(row.path)
    assert(
      row.path.startsWith('docs/tasks/evidence/') &&
        !/\.(?:md|json|html)$/iu.test(row.path) &&
        !identities.has(row.path) &&
        !additions.has(row.path) &&
        !artifacts.has(row.path) &&
        /^[a-f\d]{64}$/u.test(row.sha256 ?? '') &&
        Number.isSafeInteger(row.bytes) &&
        row.bytes > 0 &&
        typeof row.purpose === 'string' &&
        row.purpose.trim(),
      `document location: invalid, colliding or document artifact: ${row.path}`,
    )
    assert.deepEqual(
      Object.keys(row).sort(),
      ['bytes', 'path', 'purpose', 'sha256'],
      'unexpected artifact fields',
    )
    artifacts.set(row.path, row)
  }
  for (const row of manifest.retired) {
    assert(
      row.path === 'CLAUDE.md' &&
        !retired.has(row.path) &&
        source.entries.has(row.path) &&
        typeof row.replacement === 'string',
      'document location: unadmitted retirement',
    )
    safePath(row.replacement)
    source.read(row.path)
    assert(
      ordinaryBytes(root, row.path) === undefined,
      `retired document still exists: ${row.path}`,
    )
    assert(
      ordinaryBytes(root, row.replacement),
      `retirement replacement missing: ${row.replacement}`,
    )
    retired.set(row.path, row)
  }
  const reservedPaths = new Set([
    ...changes.keys(),
    ...additions.keys(),
    ...artifacts.keys(),
    ...retired.keys(),
    ...(manifest.artifactAliases ?? []).flatMap((row) => [row.path, row.retained, row.receipt]),
    ...(manifest.compressedArtifacts ?? []).flatMap((row) => [row.path, row.stored]),
  ])
  for (const path of [...reservedPaths])
    if (typeof path === 'string') reservedPaths.add(currentDocumentPath(path))
  const artifactRetirements = loadArtifactRetirements({
    rows: retirementList.rows,
    source,
    physicalPath: currentDocumentPath,
    readState: physicalState,
    safePath,
    reservedPaths,
  })
  // A large retired set must not strand ordinary mandatory source reads behind
  // its rolling cache window. Restore those reads through the same bounded batch.
  source.prefetch(requiredSourcePaths)
  const compressed = loadCompressedArtifacts({
    rows: manifest.compressedArtifacts,
    source,
    physicalPath: currentDocumentPath,
    readState: physicalState,
    safePath,
  })
  const currentState = (path) => compressed.readState(path) ?? physicalState(path)
  const aliases = loadArtifactContentAliases({
    rows: manifest.artifactAliases,
    source,
    physicalPath: currentDocumentPath,
    readCurrent: (path) => currentState(path).buffer ?? undefined,
    safePath,
  })
  for (const row of compressed.entries)
    assert(!aliases.get(row.path), 'compressed carrier cannot also be a content alias')
  const readBuffer = (identity) =>
    artifactRetirements.get(identity)
      ? undefined
      : (q2Archive?.read(identity) ?? currentState(aliases.resolve(identity)).buffer ?? undefined)
  const read = (identity) => readBuffer(identity)?.toString('utf8')
  const assertCurrent = (path, expectedBeforeSha256) => {
    auditedPaths.add(path)
    assert(!retired.has(path), `retired identity has no current body: ${path}`)
    assert(
      !artifactRetirements.get(path),
      `retired artifact has no current body; recover the fixed Git source explicitly: ${path}`,
    )
    if (q2Archive?.has(path)) {
      const artifact = artifacts.get(path)
      if (expectedBeforeSha256) assert.equal(artifact.sha256, expectedBeforeSha256, path)
      return { current: q2Archive.read(path), artifact }
    }
    const state = currentState(aliases.resolve(path))
    const current = state.buffer
    assert(current, `document location: current file missing: ${currentDocumentPath(path)}`)
    const priorRuntimeBody = battleQuality.restore(
      path,
      battleCloseout.restore(
        path,
        worldControls.restore(
          path,
          sceneOwnership.restore(
            path,
            editorMapWorkspace.restore(
              path,
              editorMapPointer.restore(
                path,
                editorMapPicking.restore(
                  path,
                  editorCommandForm.restore(path, e2eStory.restore(path, current)),
                ),
              ),
            ),
          ),
        ),
      ),
    )
    const priorMenuBody = menuIsolation.restore(
      path,
      runtimeOwnership.restore(path, priorRuntimeBody),
    )
    const priorVersionBody = versionRebinding?.restore(path, priorMenuBody) ?? priorMenuBody
    const artifact = artifacts.get(path)
    if (artifact) {
      // New receipt attachments are ordinary non-executable checkout files;
      // unlike moved originals, they have no previous Git mode to inherit.
      assert.equal(
        state.identity.mode & 0o777,
        0o644,
        `artifact must retain regular 0644 mode: ${path}`,
      )
      assert.equal(current.length, artifact.bytes, `artifact byte extent drift: ${path}`)
      assert.equal(hash(current), artifact.sha256, `artifact bytes drift: ${path}`)
      return { current, artifact }
    }
    const addition = additions.get(path)
    if (addition) {
      const beforeMiao = miaoBindings?.restore(path, current) ?? current
      const beforeShushan = shushanBindings?.restore(path, beforeMiao) ?? beforeMiao
      const beforeCapital = capitalBindings?.restore(path, beforeShushan) ?? beforeShushan
      const beforeYangzhou = yangzhouBindings?.restore(path, beforeCapital) ?? beforeCapital
      const beforeGuiyin = guiyinBindings?.restore(path, beforeYangzhou) ?? beforeYangzhou
      const beforeReturn = returnBindings?.restore(path, beforeGuiyin) ?? beforeGuiyin
      const beforeGate = gateBindings?.restore(path, beforeReturn) ?? beforeReturn
      villageBindings?.restore(path, beforeGate)
      if (isTestingInnDepartureStagePath(path))
        assert(
          innDeparture?.read(path)?.equals(current),
          `023 stage publication differs from its fixed carrier: ${path}`,
        )
      if (postPalace && isPublishedTestingStagePath(path)) {
        const older = battleReplay.restorePublishedStage(path, priorVersionBody)
        const predecessor = acquisitionPrevious(path, older)
        assert(
          postPalace.read(path)?.equals(predecessor),
          `published stage differs from fixed 010 base: ${path}`,
        )
        assertAcquisitionSuccessor(path, predecessor, older)
      }
      assert.equal(hash(current), addition.afterSha256, `addition body drift: ${path}`)
      assert.equal(
        addition.review.reviewedLines,
        current.toString('utf8').split('\n').length,
        `candidate body line extent differs: ${path}`,
      )
      if (isTestingStageEvidencePath(path)) assertTestingStageEvidence(path, current)
      if (isTestingBattleEvidencePath(path)) assertTestingBattleEvidence(path, current)
      battleReplay.assertClosureAddition(path, priorVersionBody)
      return { current, change: addition }
    }
    const change = changes.get(path)
    const pin = source.entries.get(path)
    assert(
      ['100644', '100755'].includes(pin?.mode) && pin.type === 'blob',
      `document location: fixed source missing: ${path}`,
    )
    assert.equal(
      state.identity.mode & 0o777,
      Number.parseInt(pin.mode, 8) & 0o777,
      `file mode drift: ${path}`,
    )
    if (!change) {
      if (
        gitBlobObjectId(current) !== pin.object &&
        testingSourceMaintenanceAdmissions.some((entry) => entry.path === path)
      ) {
        const previous = source.read(path)
        assertTestingSourceMaintenance({ path, before: previous, current, readBuffer })
        if (expectedBeforeSha256)
          assert.equal(
            hash(previous),
            expectedBeforeSha256,
            `historical review/source drift: ${path}`,
          )
        return { current, previous }
      }
      assert.equal(gitBlobObjectId(current), pin.object, `unreviewed body drift: ${path}`)
      if (expectedBeforeSha256)
        assert.equal(hash(current), expectedBeforeSha256, `historical review/source drift: ${path}`)
      return { current }
    }
    const previous = source.read(path)
    if (expectedBeforeSha256)
      assert.equal(hash(previous), expectedBeforeSha256, `historical review/source drift: ${path}`)
    if (change.mode === 'testing-source-bridge') {
      assert.equal(hash(current), change.afterSha256, `current body drift: ${path}`)
      assert.equal(
        change.review.reviewedLines,
        current.toString('utf8').split('\n').length,
        `candidate body line extent differs: ${path}`,
      )
      let bridgeSource = previous
      const maintenanceRevision = admission.testingCatalogMaintenanceRevision
      if (
        maintenanceRevision !== undefined &&
        testingSourceMaintenanceAdmissions.some(
          (entry) => entry.kind === 'testing-catalog' && entry.path === path,
        )
      ) {
        assert(
          /^[a-f\d]{40}$/u.test(maintenanceRevision),
          'fixed catalog maintenance revision required',
        )
        const maintenance = loadGitDocumentTree(root, maintenanceRevision, [path])
        bridgeSource = maintenance.read(path)
        assertTestingSourceMaintenance({
          path,
          before: previous,
          current: bridgeSource,
          readBuffer: chapterOneSources ? maintenance.read : readPredecessorSource,
        })
      }
      const readPublishedSource = postPalace
        ? (sourcePath) => {
            const fixed = postPalace.read(sourcePath)
            if (sourcePath !== testingChestSourcePath) {
              const live = readPredecessorSource(sourcePath)
              assert(
                live && fixed?.equals(live),
                `published source differs from fixed 010 base: ${sourcePath}`,
              )
            }
            return fixed
          }
        : readPredecessorSource
      const currentBeforeEncounter = battleReplay.restore(path, priorVersionBody)
      const acceptedCurrent = battleReplay.acceptedPublicationPredecessor(
        path,
        currentBeforeEncounter,
      )
      const predecessor = acquisitionPrevious(path, acceptedCurrent)
      const chestBridge = postPalace && isTestingChestSourceBridgePath(path)
      const publication = chestBridge ? postPalace.read(path) : predecessor
      if (stagePublicationRevision !== undefined && path === testingCatalogPath) {
        const publicationBase = loadGitDocumentTree(root, stagePublicationRevision, [path]).read(
          path,
        )
        assertTestingSourceBridge(path, bridgeSource, publicationBase, readPublishedSource)
        if (palacePublicationRevision !== undefined) {
          const palaceBase = loadGitDocumentTree(root, palacePublicationRevision, [path]).read(path)
          assertTestingStagePublication(publicationBase, palaceBase, additions)
          assertTestingPalaceStagePublication(palaceBase, publication, additions)
        } else {
          assertTestingStagePublication(publicationBase, publication, additions)
        }
      } else if (isTestingSourceBridgePath(path)) {
        assertTestingSourceBridge(path, bridgeSource, publication, readPublishedSource)
      } else if (testingSourceMaintenanceAdmissions.some((entry) => entry.path === path)) {
        assertTestingSourceMaintenance({
          path,
          before: bridgeSource,
          current: predecessor,
          readBuffer: fixedTestingDocumentSourceReader(
            path,
            predecessor,
            preAcquisition?.read,
            readPredecessorSource,
          ),
        })
      } else {
        assert(
          bridgeSource.equals(predecessor),
          `acquisition predecessor changed unadmitted historical facts: ${path}`,
        )
      }
      if (chestBridge)
        assertTestingChestSourceBridge(path, publication, predecessor, readPredecessorSource, {
          revision: postPalaceRevision,
          readSource: postPalace.read,
        })
      assertAcquisitionSuccessor(path, predecessor, acceptedCurrent)
      battleReplay.assertPublication(path, acceptedCurrent, currentBeforeEncounter, additions)
      return { current, previous, change }
    }
    {
      if (change.mode === 'reviewed')
        assert.equal(hash(current), change.afterSha256, `current body drift: ${path}`)
      const currentSpans = preservedSpans(current.toString('utf8'))
      const previousSpans = preservedSpans(previous.toString('utf8'))
      if (change.historyDisposition === 'fixed-git-source') {
        assert.equal(change.mode, 'reviewed', 'history relocation requires independent review')
        const expected = fixedGitSourceUrl(path, manifest.baseRevision)
        assert(
          markdownLinks(current.toString('utf8')).some(
            ({ target }) => target.split('#', 1)[0] === expected,
          ),
          `fixed historical source link missing: ${path}`,
        )
        let offset = 0
        for (const span of currentSpans) {
          const index = previousSpans.indexOf(span, offset)
          assert(index >= 0, `preserved historical source changed: ${path}`)
          offset = index + 1
        }
      } else
        assert.deepEqual(
          currentSpans,
          previousSpans,
          `preserved historical source changed: ${path}`,
        )
      if (change.mode === 'links') {
        const expected = Buffer.from(
          transformDocument(
            previous.toString('utf8'),
            path,
            currentDocumentPath(path),
            (target) => compressed.get(target)?.stored ?? target,
          ),
        )
        const expectedHash = hash(expected)
        if (change.afterSha256 !== undefined)
          assert.equal(
            change.afterSha256,
            expectedHash,
            `nonmechanical document change: declared SHA differs from fixed transform: ${path}`,
          )
        assert(current.equals(expected), `nonmechanical document change: ${path}`)
        // Derived from the immutable source and algorithm, never current bytes.
        // The admitted manifest stays untouched; only this runtime view is filled.
        change.afterSha256 = expectedHash
      } else
        assert.equal(
          change.review.reviewedLines,
          current.toString('utf8').split('\n').length,
          `candidate body line extent differs: ${path}`,
        )
    }
    return { current, previous, change }
  }
  // Unretired originals keep exact current bytes; admitted duplicate TSVs may
  // share their baseline without merging executions. Explicitly retired inputs
  // have only their separately checked fixed Git source, never a current fallback.
  for (const [target, identity] of identities) {
    if (target === identity) {
      if (
        artifactRetirementReplayRoots.some((root) => identity.startsWith(`${root}/`)) &&
        !artifactRetirements.get(identity)
      )
        assertCurrent(identity)
      continue
    }
    assert(ordinaryBytes(root, identity) === undefined, `old location still exists: ${identity}`)
    if (!artifactRetirements.get(identity)) assertCurrent(identity)
  }
  const checkoutArtifacts = [...artifacts.keys()].filter((path) => !q2Archive?.has(path))
  for (const path of [
    ...changes.keys(),
    ...additions.keys(),
    ...checkoutArtifacts,
    ...compressed.entries.map((row) => row.path),
  ])
    assertCurrent(path)
  // Immutable machine evidence and governance carriers cannot be edited through
  // this contract, even when a consumer happens not to visit them in this run.
  for (const path of source.entries.keys())
    if (path.startsWith('docs/phase-governance/') && /\.(?:md|json|html)$/u.test(path))
      assertCurrent(path)
  const expectedInventory = [
    ...new Set([
      ...[...identities.keys()].filter(
        (path) =>
          managedPath(path) &&
          !aliases.get(path) &&
          !compressed.get(path) &&
          !artifactRetirements.get(path),
      ),
      ...[...additions.keys()].filter(managedPath),
      ...checkoutArtifacts,
      ...compressed.entries.map((row) => row.stored).filter(managedPath),
      documentLocationManifest,
    ]),
  ].sort()
  const assertInventory = () => {
    assert.deepEqual(
      currentInventory(root, managedRoots),
      expectedInventory,
      'migration target file set differs (unclassified addition or missing original)',
    )
    assert.deepEqual(currentInventory(root, ['docs/ops']), [], 'retired ops tree reappeared')
  }
  assertInventory()
  return {
    manifest,
    changes,
    additions,
    artifacts,
    q2Archive,
    retired,
    retiredArtifacts: artifactRetirements.entries,
    read,
    readBuffer,
    readPublishedTestingSource(entry, path) {
      if (miaoBindings) entry = miaoBindings.publishedEntry(entry, path)
      if (shushanBindings) entry = shushanBindings.publishedEntry(entry, path)
      if (capitalBindings) entry = capitalBindings.publishedEntry(entry, path)
      if (yangzhouBindings) entry = yangzhouBindings.publishedEntry(entry, path)
      if (rebindings) entry = rebindings.publishedEntry(entry, path)
      const original = readPublishedStorySource(
        publishedStoryEntries,
        entry,
        path,
        innDeparture?.read,
      )
      if (original) return original
      return readPublishedStorySource(publishedStoryEntries, entry, path, (name) =>
        chapterOneRecording.includes(name)
          ? suzhouArrival.read(name)
          : e2eStory.readPublishedCandidate(name),
      )
    },
    readTestingSourcePredecessor(path) {
      const previousCaller = readBeforeContinuation(path)
      if (previousCaller) return previousCaller
      if (suzhouArrival && path === testingE2ESuzhouArrivalSourcePath)
        return e2eStory.readCandidate(path)
      if (
        visibleTouchSource &&
        (path === testingE2EOpeningOraclePath || path === testingE2EChapterOneMotionSourcePath)
      )
        return e2eStory.readCandidate(path)
      if (!chapterOne) return undefined
      if (
        path === testingE2EChapterOneWorldSourcePath ||
        path === testingE2EChapterOneErrandSourcePath ||
        path === testingE2EChapterOneDockDialogueSourcePath ||
        path === testingE2EChapterOneInnFadeOraclePath ||
        chapterOneRenderSources.has(path)
      )
        return e2eStory.readCandidate(path)
      if (!chapterOneRecording.includes(path)) return undefined
      const current = readCurrentSource(path)
      assert(current?.equals(chapterOne.read(path)), `chapter one recorder source drift: ${path}`)
      return suzhouArrival.read(path)
    },
    currentPath: (path) => compressed.get(aliases.resolve(path))?.stored ?? aliases.resolve(path),
    artifactAliases: aliases.entries,
    compressedArtifacts: compressed.entries,
    compressedArtifact: (path) => compressed.get(path),
    identity: (path) => compressed.get(path)?.path ?? identities.get(path) ?? path,
    sourceBuffer: source.read,
    assertCurrent,
    historicalLink: (file, text, link) => {
      const identity = identities.get(file) ?? file
      if (!source.entries.has(identity)) return false
      const spans = preservedSpans(source.read(identity).toString('utf8'))
      const span = preservedMarkdownRanges(text).find(
        (range) => link.start >= range.start && link.end <= range.end && spans.includes(range.text),
      )
      if (!span || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/iu.test(link.target)) return false
      const path = decodeURIComponent(link.target.split(/[?#]/u, 1)[0])
      const target = (
        path.startsWith('/') ? path.slice(1) : posix.join(posix.dirname(identity), path)
      ).replace(/\/$/u, '')
      return (
        source.entries.has(target) ||
        [...source.entries.keys()].some((entry) => entry.startsWith(`${target}/`))
      )
    },
    assertUnchanged: () => {
      if (archivedChapterOnePatch)
        assert(
          readCurrentSource(testingE2EChapterOneArchivePath)?.equals(archivedChapterOnePatch),
          'chapter one historical source archive changed while the documents were checked',
        )
      assert(
        ordinaryBytes(root, documentLocationManifest)?.equals(manifestBytes),
        'location contract changed during read',
      )
      source.prefetch(requiredSourcePaths)
      for (const path of auditedPaths) assertCurrent(path)
      aliases.assertUnchanged()
      compressed.assertUnchanged()
      artifactRetirements.assertUnchanged()
      retirementList.assertUnchanged()
      versionRebinding?.assertUnchanged()
      rebindings?.assertUnchanged()
      miaoBindings?.assertUnchanged()
      shushanBindings?.assertUnchanged()
      capitalBindings?.assertUnchanged()
      yangzhouBindings?.assertUnchanged()
      guiyinBindings?.assertUnchanged()
      returnBindings?.assertUnchanged()
      gateBindings?.assertUnchanged()
      villageBindings?.assertUnchanged()
      assertInventory()
    },
  }
}
