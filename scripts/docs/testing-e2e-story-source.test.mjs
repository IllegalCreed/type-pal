import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import {
  restoreTestingE2EStoryBindings,
  testingE2EStorySourceBase,
} from './testing-e2e-story-source.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const catalog = 'docs/testing/catalog.json'
const contract = 'docs/testing/e2e/contract.md'
const evidence = 'docs/testing/e2e/evidence/e2e-001.json'
const source = 'scripts/e2e/opening-trace.test.mjs'
const git = (args) => execFileSync('git', args, { cwd: root, maxBuffer: 32 * 1024 * 1024 })
const fixed = documentLocationAdmission.testingE2EStorySourceRevision
const snapshots = new Map()
function readSnapshot(revision, path) {
  const object = `${revision}:${path}`
  if (!snapshots.has(object)) snapshots.set(object, git(['show', object]))
  return snapshots.get(object)
}
const readSource = (path) => readSnapshot(fixed, path)
const inputs = {
  readSource,
  readBase: (path) => readSnapshot(testingE2EStorySourceBase, path),
  readFixed: readSource,
}

test('story source maintenance replays the accepted catalog entries, paired records and contract', () => {
  const files = git(['diff', '--name-only', testingE2EStorySourceBase, fixed, '--', 'docs/testing'])
    .toString()
    .trim()
    .split('\n')
  const restored = files.filter((path) => {
    const current = readSource(path)
    const before = restoreTestingE2EStoryBindings(path, current, inputs)
    if (before === current) return false
    assert.deepEqual(before, inputs.readBase(path))
    return true
  })
  const battleSession = 'packages/reforge/src/battle/battle-session.ts'
  const sessionRebound = !readSource(battleSession).equals(inputs.readBase(battleSession))
  assert.equal(restored.length, sessionRebound ? 26 : 24)
  assert.throws(
    () =>
      restoreTestingE2EStoryBindings(
        contract,
        Buffer.concat([readSource(contract), Buffer.from('\n')]),
        inputs,
      ),
    /reviewed story E2E contract drift/,
  )
})

test('a different opening caller or a changed past result cannot pass story source maintenance', () => {
  assert.throws(
    () =>
      restoreTestingE2EStoryBindings(catalog, readSource(catalog), {
        ...inputs,
        readSource: (path) =>
          path === source ? Buffer.concat([readSource(path), Buffer.from('\n')]) : readSource(path),
      }),
    /story source drift: .*opening-trace/,
  )

  const changed = JSON.parse(readSource(evidence))
  changed.claims[0].result = 'unsupported'
  const bytes = Buffer.from(JSON.stringify(changed))
  assert.throws(
    () =>
      restoreTestingE2EStoryBindings(evidence, bytes, {
        ...inputs,
        readFixed: (path) => (path === evidence ? bytes : inputs.readFixed(path)),
      }),
    /story source evidence changed past execution or judgments/,
  )
})

test('005 rejects changed render observer bytes even with a matching candidate hash', () => {
  const observer = 'scripts/e2e/errand-observer.mjs'
  const original = readSource(observer)
  const changed = Buffer.from(
    original
      .toString()
      .replace('const snapshots = createGraph()', 'const snapshots = createGraph(1)'),
  )
  assert(!changed.equals(original))
  const candidate = JSON.parse(readSource(catalog))
  const entry = candidate.entries.find(({ id }) => id === 'e2e-005')
  const reference = entry.sourceRefs.find(({ path }) => path === observer)
  reference.sha256 = createHash('sha256').update(changed).digest('hex')
  const bytes = Buffer.from(JSON.stringify(candidate))
  const replacements = new Map([
    [catalog, bytes],
    [observer, changed],
  ])
  const readCandidate = (path) => replacements.get(path) ?? readSource(path)
  assert.throws(
    () =>
      restoreTestingE2EStoryBindings(catalog, bytes, {
        ...inputs,
        readSource: readCandidate,
        readFixed: readCandidate,
      }),
    /005 render observer range changed/,
  )
})

test('009 rejects a changed grove exit under the label-only source rebinding', () => {
  const grove = 'projects/pal/content/scenes/s016.json'
  const scene = JSON.parse(readSource(grove))
  const exit = scene.entities.find(({ id }) => id === 'e210')
  exit.pos.row += 1
  const changed = Buffer.from(`${JSON.stringify(scene, null, 2)}\n`)
  const candidate = JSON.parse(readSource(catalog))
  const entry = candidate.entries.find(({ id }) => id === 'e2e-009')
  const digest = createHash('sha256').update(changed).digest('hex')
  for (const ref of entry.sourceRefs) if (ref.path === grove) ref.sha256 = digest
  const bytes = Buffer.from(JSON.stringify(candidate))
  const replacements = new Map([
    [catalog, bytes],
    [grove, changed],
  ])
  const readCandidate = (path) => replacements.get(path) ?? readSource(path)
  assert.throws(
    () =>
      restoreTestingE2EStoryBindings(catalog, bytes, {
        ...inputs,
        readSource: readCandidate,
        readFixed: readCandidate,
      }),
    /009 peach grove changed beyond exit labels/,
  )
})

test('007 keeps the independently reviewed chase oracle when replaying its original publication', () => {
  const helper = 'scripts/e2e/island-hostile-animation.mjs'
  assert.throws(
    () =>
      restoreTestingE2EStoryBindings(catalog, readSource(catalog), {
        ...inputs,
        readSource: (path) => (path === helper ? Buffer.from('changed') : readSource(path)),
      }),
    /007 chase oracle drift/,
  )
})

test('a native task receipt retains its accepted bytes and the owner card must still reference it', () => {
  for (const story of ['016-1-jiu-jianxian-teaching', '017-1-temple-return']) {
    const receipt = `docs/tasks/evidence/E2E-${story}-20261202.json`
    const card = `docs/tasks/cards/E2E-${story}.md`
    const bytes = readSource(receipt)
    assert.equal(restoreTestingE2EStoryBindings(receipt, bytes, inputs), bytes)
    assert.throws(
      () =>
        restoreTestingE2EStoryBindings(receipt, Buffer.concat([bytes, Buffer.from('\n')]), inputs),
      /story receipt differs from its reviewed Git source/,
    )
    assert.throws(
      () =>
        restoreTestingE2EStoryBindings(receipt, bytes, {
          ...inputs,
          readSource: (path) => (path === card ? Buffer.from('# Owner card\n') : readSource(path)),
        }),
      /story receipt owner link missing/,
    )
  }
})
