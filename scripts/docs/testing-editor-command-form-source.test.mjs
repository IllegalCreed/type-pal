import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import {
  editorCommandFormSourceBase,
  restoreEditorCommandFormBindings,
  retiredCommandFormOracle,
} from './testing-editor-command-form-source.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const folder = 'docs/testing/domains/editor/commands/command-form-families'
const catalog = 'docs/testing/catalog.json'
const evidence = `${folder}/evidence.json`
const report = `${folder}/report.md`
const bridge = 'packages/editor/src/ui/command-form-contract.ts'

const fromGit = (revision, path) => {
  const args = ['show', `${revision}:${path}`]
  return execFileSync('git', args, { cwd: root, maxBuffer: 32 * 1024 * 1024, stdio: 'pipe' })
}
const publication = '00cb78ca0a8c6eeaf992c78fa4eb190e25bdcc7b'
const candidate = documentLocationAdmission.testingEditorCommandFormSourceRevision
function readAt(revision, path) {
  const entry = execFileSync('git', ['ls-tree', '--name-only', revision, '--', path], {
    cwd: root,
    stdio: 'pipe',
  })
  return entry.length ? fromGit(revision, path) : undefined
}
const readSource = (path) => readAt(publication, path)
const inputs = {
  readSource,
  readBase: (path) => fromGit(editorCommandFormSourceBase, path),
  readFixed: (path) => readAt(candidate, path),
}

test('form ownership publication verifies its admitted caller and oracle and recovers the prior three records', () => {
  for (const path of [catalog, evidence, report]) {
    assert.deepEqual(
      restoreEditorCommandFormBindings(path, readSource(path), inputs),
      inputs.readBase(path),
    )
  }
  assert.equal(readSource(retiredCommandFormOracle), undefined)
})

test('source rebinding refuses to cover up changed evidence, unrelated catalog facts or old oracle revival', () => {
  const promoted = JSON.parse(readSource(evidence))
  promoted.runtimeExecution.performed = true
  assert.throws(
    () => restoreEditorCommandFormBindings(evidence, Buffer.from(JSON.stringify(promoted)), inputs),
    /evidence changed outside its source bindings/,
  )

  const unrelated = JSON.parse(readSource(catalog))
  unrelated.entries.find(({ id }) => id === 'e2e-001').title = 'changed run title'
  assert.throws(
    () => restoreEditorCommandFormBindings(catalog, Buffer.from(JSON.stringify(unrelated)), inputs),
    /catalog changed outside its source bindings/,
  )

  const revival = {
    ...inputs,
    readSource: (path) =>
      path === retiredCommandFormOracle ? inputs.readBase(path) : readSource(path),
  }
  assert.throws(
    () => restoreEditorCommandFormBindings(report, readSource(report), revival),
    /legacy oracle must remain retired/,
  )
})

test('the successor cannot publish a new line pointer against different caller bytes', () => {
  const altered = {
    ...inputs,
    readSource: (path) =>
      path === bridge ? Buffer.concat([readSource(path), Buffer.from('\n')]) : readSource(path),
  }
  assert.throws(
    () => restoreEditorCommandFormBindings(report, readSource(report), altered),
    /author form source drift: .*command-form-contract/,
  )
})
