import assert from 'node:assert/strict'
import test from 'node:test'
import { documentLocationAdmission } from './document-location-admission.mjs'
import { readFixed } from './testing-publication.test-support.mjs'
import {
  restoreTestingReforgeSceneOwnershipBindings,
  restoreTestingRuntimeOwnershipSourceBindings,
  testingReforgeSceneOwnershipBase,
  testingRuntimeOwnershipPublicationBase,
} from './testing-reforge-source-bindings.mjs'

test('runtime source replay preserves the published Q2 quest report and rejects later prose changes', () => {
  const path = 'docs/testing/domains/cross-phase/battle-foundation/report.md'
  const reviewedRevision = '3666efdf8e7afd1e87d601045b22fbd7c3e541b4'
  const { testingQ2QuestReportRevision, testingRuntimeOwnershipSourceRevision } =
    documentLocationAdmission
  const current = readFixed(testingQ2QuestReportRevision, path).toString().split('\n')
  const governed = readFixed(reviewedRevision, path).toString().split('\n')
  current[current.indexOf('<!-- testing-meta') + 1] =
    governed[governed.indexOf('<!-- testing-meta') + 1]
  const inputs = {
    readSource: (source) => readFixed(reviewedRevision, source),
    readBase: (source) => readFixed(testingRuntimeOwnershipPublicationBase, source),
    readFixed: (source) => readFixed(testingRuntimeOwnershipSourceRevision, source),
    readQ2QuestReport: (source) => readFixed(testingQ2QuestReportRevision, source),
  }
  const restore = (text) =>
    restoreTestingRuntimeOwnershipSourceBindings(path, Buffer.from(text), inputs)
  const report = current.join('\n')
  assert.deepEqual(restore(report), inputs.readBase(path))
  assert.throws(
    () => restore(report.replace('四件剧情道具的主线复验\n', '四件剧情道具的主线复验（改写）\n')),
    /runtime ownership report changed outside its source links/,
  )
})

test('scene ownership restores the prior source metadata while guarding the moved caller and oracle', () => {
  const path = 'docs/testing/domains/runtime/world/world-runtime/report.md'
  const publication = '61290ba492dc5d63c5e361f2a80907903bcfc1a6'
  const readSource = (source) => readFixed(publication, source)
  const readBase = (source) => readFixed(testingReforgeSceneOwnershipBase, source)
  const inputs = {
    readSource,
    readBase,
    readFixed: (source) =>
      readFixed(documentLocationAdmission.testingReforgeSceneOwnershipRevision, source),
  }
  const report = readSource(path)
  assert.deepEqual(
    restoreTestingReforgeSceneOwnershipBindings(path, report, inputs),
    readBase(path),
  )
  const wrongCaller = report
    .toString()
    .replaceAll('packages/reforge/src/main.ts:433-445', 'packages/reforge/src/main.ts:434-446')
  assert.throws(
    () => restoreTestingReforgeSceneOwnershipBindings(path, Buffer.from(wrongCaller), inputs),
    /changed published prose/,
  )
  const wrongOracle = 'packages/reforge/src/world-motion-runtime.test.ts'
  assert.throws(
    () =>
      restoreTestingReforgeSceneOwnershipBindings(path, report, {
        ...inputs,
        readSource: (source) =>
          source === wrongOracle
            ? Buffer.concat([readSource(source), Buffer.from('\n')])
            : readSource(source),
      }),
    /sourceRef hash mismatch .*world-motion-runtime/,
  )
})
