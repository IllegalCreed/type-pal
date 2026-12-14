import assert from 'node:assert/strict'
import test from 'node:test'
import { documentLocationAdmission } from './document-location-admission.mjs'
import {
  restoreTestingEditorMapPickingBindings,
  restoreTestingEditorMapPointerBindings,
  restoreTestingEditorMapWorkspaceBindings,
  testingEditorMapPickingBase,
  testingEditorMapPointerBase,
  testingEditorMapWorkspaceBase,
} from './testing-editor-map-source-bindings.mjs'
import { readFixed } from './testing-publication.test-support.mjs'

test('editor map oracle relocation preserves the published claim and rejects a shifted anchor', () => {
  const path = 'docs/testing/domains/editor/map/map-workspace-sessions/report.md'
  const readSource = (source) => readFixed(testingEditorMapPointerBase, source)
  const readBase = (source) => readFixed(testingEditorMapWorkspaceBase, source)
  const inputs = {
    readSource,
    readBase,
    readFixed: (source) =>
      readFixed(documentLocationAdmission.testingEditorMapWorkspaceSourceRevision, source),
  }
  const report = readSource(path)
  assert.deepEqual(restoreTestingEditorMapWorkspaceBindings(path, report, inputs), readBase(path))
  const battleReport = 'docs/testing/domains/cross-phase/battle-foundation/report.md'
  const untouched = readSource(battleReport)
  assert.equal(restoreTestingEditorMapWorkspaceBindings(battleReport, untouched, inputs), untouched)

  const wrongAnchor = Buffer.from(
    report
      .toString()
      .replace('map-transform-session.test.ts:61-78', 'map-transform-session.test.ts:62-79'),
  )
  assert.throws(
    () => restoreTestingEditorMapWorkspaceBindings(path, wrongAnchor, inputs),
    /editor map oracle binding changed report prose/,
  )
})

test('editor map pointer ownership keeps the published claim tied to exact source', () => {
  const folder = 'docs/testing/domains/editor/map/map-workspace-sessions'
  const readSource = (source) => readFixed(testingEditorMapPickingBase, source)
  const readBase = (source) => readFixed(testingEditorMapPointerBase, source)
  const inputs = {
    readSource,
    readBase,
    readFixed: (source) =>
      readFixed(documentLocationAdmission.testingEditorMapPointerSourceRevision, source),
  }
  const reportPath = `${folder}/report.md`
  const report = readSource(reportPath)
  assert.deepEqual(
    restoreTestingEditorMapPointerBindings(reportPath, report, inputs),
    readBase(reportPath),
  )
  const evidencePath = `${folder}/evidence.json`
  const evidence = readSource(evidencePath)
  assert.deepEqual(
    restoreTestingEditorMapPointerBindings(evidencePath, evidence, inputs),
    readBase(evidencePath),
  )
  const forgedEvidence = Buffer.from(
    evidence
      .toString()
      .replace('map-pointer-gesture-session.ts:41-61', 'map-pointer-gesture-session.ts:42-62'),
  )
  assert.throws(
    () => restoreTestingEditorMapPointerBindings(evidencePath, forgedEvidence, inputs),
    /Expected values to be strictly equal/,
  )
})

test('map workspace caller relocation preserves the pinned excerpt and publication', () => {
  const path = 'docs/testing/domains/editor/map/map-workspace-sessions/report.md'
  const publication = '7514490c43d9b881d7d4cf43c76f0d009d09303c'
  const readSource = (source) => readFixed(publication, source)
  const readBase = (source) => readFixed(testingEditorMapPickingBase, source)
  const inputs = {
    readSource,
    readBase,
    readFixed: (source) =>
      readFixed(documentLocationAdmission.testingEditorMapPickingSourceRevision, source),
  }
  const report = readSource(path)
  assert.deepEqual(restoreTestingEditorMapPickingBindings(path, report, inputs), readBase(path))
  const changedRange = Buffer.from(
    report.toString().replace('MapMode.tsx:387-404', 'MapMode.tsx:388-405'),
  )
  assert.throws(
    () => restoreTestingEditorMapPickingBindings(path, changedRange, inputs),
    /changed report prose/,
  )
})
