import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { validateCatalog } from './check-testing.mjs'
import { currentDocumentPath } from './document-location.mjs'
import { checkMigratedDocument } from './document-model.mjs'
import { nativeArtifactContracts } from './historical-native-artifact-admission.mjs'
import { nativeFamilyContracts } from './historical-native-family-admission.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const beforeRevision = 'ec2a87735435b409ff2c5b5e01bfb681af1e5c35'
// The 25 catalog entries belong to this publication; the active E2E catalog can grow.
const catalogPublication = 'f8a1607d1a323d3132ec914561b49b0f269f5800'
const registryPath = 'docs/phase-governance/templates/registry.json'
const readJson = (path) => JSON.parse(readFileSync(join(root, currentDocumentPath(path)), 'utf8'))
const gitFile = (revision, path) =>
  execFileSync('git', ['show', `${revision}:${path}`], { cwd: root })

test('catalog default1.2 preserves original18 and the exact admitted publications and both consumer responsibilities', async (t) => {
  const directory = mkdtempSync(join(tmpdir(), 'type-pal-catalog-compatibility-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  cpSync(join(root, 'scripts/docs'), join(directory, 'scripts/docs'), { recursive: true })
  const registry = readJson(registryPath)
  const beforeRegistry = JSON.parse(
    execFileSync('git', ['show', `${beforeRevision}:${registryPath}`], {
      cwd: root,
      encoding: 'utf8',
    }),
  )
  const old = beforeRegistry.types.find((entry) => entry.templateId === 'test-catalog-v1')
  const current = registry.types.find((entry) => entry.templateId === 'test-catalog-v1')
  assert.deepEqual(current.defaultRequiredGovernanceFields, old.requiredGovernanceFields)
  assert.equal(current.defaultRequiredGovernanceFields.length, 16)
  assert.equal(current.requiredGovernanceFields.length, 14)
  for (const key of ['requiredFields', 'requiredValues', 'entryReadingsField'])
    assert.deepEqual(current[key], old[key])
  const currentMachine = structuredClone(
    registry.types.find((entry) => entry.templateId === 'test-machine-evidence-v1'),
  )
  // S25 explicitly admits this separately tested native format. All preexisting
  // machine fields and variants remain locked to the original F1 contract.
  assert(Object.hasOwn(currentMachine.variants, 'historical-vitest-native-v1'))
  delete currentMachine.variants['historical-vitest-native-v1']
  // S50 adds only these separately tested native formats; the original parent
  // and all preexisting variants must still match the fixed F1 contract below.
  for (const family of ['distilled-reporter', 'totals-summary', 'test-identity-array']) {
    const definition = nativeFamilyContracts[family]
    assert.deepEqual(currentMachine.variants[definition.variant], definition)
    delete currentMachine.variants[definition.variant]
  }
  const artifact = nativeArtifactContracts['test-machine-evidence-v1']
  assert.deepEqual(currentMachine.variants[artifact.variant], artifact)
  delete currentMachine.variants[artifact.variant]
  assert.deepEqual(
    currentMachine,
    beforeRegistry.types.find((entry) => entry.templateId === 'test-machine-evidence-v1'),
  )
  assert.deepEqual(registry.historicalSourcePins, beforeRegistry.historicalSourcePins)
  const historicalModel = join(directory, 'scripts/docs/document-model-before.mjs')
  writeFileSync(
    historicalModel,
    execFileSync('git', ['show', `${beforeRevision}:scripts/docs/document-model.mjs`], {
      cwd: root,
    }),
  )
  const beforeModel = (await import(pathToFileURL(historicalModel))).checkMigratedDocument
  const catalog = JSON.parse(gitFile(catalogPublication, 'docs/testing/catalog.json'))
  const beforeCatalog = JSON.parse(
    execFileSync('git', ['show', `${beforeRevision}:docs/testing/catalog.json`], {
      cwd: root,
      encoding: 'utf8',
    }),
  )
  assert.deepEqual(
    catalog.entries.slice(0, 18).map((entry) => entry.id),
    beforeCatalog.entries.slice(0, 18).map((entry) => entry.id),
  )
  assert.equal(catalog.entries.length, 25)
  assert.deepEqual(
    catalog.entries.slice(18).map((entry) => entry.id),
    [
      'game-script-corrections',
      'game-input-rotation',
      'e2e-007',
      'e2e-008',
      'e2e-009',
      'e2e-010',
      'q2-battle-foundation',
    ],
  )
  const cases = [
    ['canonical', () => {}, false, false],
    [
      'generatedBy value',
      (v) => {
        v.generatedBy = 'other actual producer'
      },
      false,
      false,
    ],
    [
      'generatedBy null',
      (v) => {
        v.generatedBy = null
      },
      false,
      false,
    ],
    [
      'generatedBy deleted',
      (v) => {
        delete v.generatedBy
      },
      true,
      false,
    ],
    [
      'schema3',
      (v) => {
        v.schemaVersion = 3
      },
      true,
      true,
    ],
    [
      'schema missing',
      (v) => {
        delete v.schemaVersion
      },
      true,
      true,
    ],
    ...[true, null, 'false', undefined].map((value) => [
      `runtime ${value}`,
      (v) => {
        if (value === undefined) delete v._governance.runtimeExecutionPerformed
        else v._governance.runtimeExecutionPerformed = value
      },
      true,
      false,
    ]),
    [
      'publicationRules',
      (v) => {
        delete v._governance.publicationRules
      },
      true,
      false,
    ],
    [
      'entryReadings',
      (v) => {
        delete v._governance.entryReadings
      },
      true,
      false,
    ],
    [
      'aligned empty ID',
      (v) => {
        const id = v.entries[0].id
        v.entries[0].id = ''
        v._governance.entryReadings.find((e) => e.id === id).id = ''
      },
      false,
      true,
    ],
    [
      'duplicate ID',
      (v) => {
        v.entries[0].id = v.entries[1].id
      },
      true,
      true,
    ],
    [
      'empty conclusion',
      (v) => {
        v._governance.entryReadings[0].conclusion = ' '
      },
      true,
      false,
    ],
    [
      'missing reading',
      (v) => {
        v._governance.entryReadings.pop()
      },
      true,
      false,
    ],
  ]
  for (const [name, mutate, genericRejects, catalogRejects] of cases) {
    const value = structuredClone(catalog)
    mutate(value)
    const before = structuredClone(value)
    before._governance.templateVersion = '1.1.0'
    const read = (path) =>
      path === 'docs/testing/catalog.json'
        ? JSON.stringify(value)
        : readFileSync(join(root, currentDocumentPath(path)), 'utf8')
    const oldRead = (path) =>
      path === 'docs/testing/catalog.json' ? JSON.stringify(before) : read(path)
    const doc = { path: 'docs/testing/catalog.json', templateId: 'test-catalog-v1' }
    const actual = checkMigratedDocument(doc, registry, read)
    assert.deepEqual(actual, beforeModel(doc, beforeRegistry, oldRead), name)
    assert.equal(actual.length > 0, genericRejects, name)
    assert.equal(
      validateCatalog(value, join(root, 'docs/testing')).length > 0,
      catalogRejects,
      name,
    )
  }
  const noGenerated = structuredClone(catalog)
  delete noGenerated.generatedBy
  const relaxed = structuredClone(registry)
  relaxed.types.find((entry) => entry.templateId === 'test-catalog-v1').requiredFields =
    current.requiredFields.filter((key) => key !== 'generatedBy')
  assert.deepEqual(
    checkMigratedDocument(
      { path: 'docs/testing/catalog.json', templateId: 'test-catalog-v1' },
      relaxed,
      () => JSON.stringify(noGenerated),
    ),
    [],
  )
})
