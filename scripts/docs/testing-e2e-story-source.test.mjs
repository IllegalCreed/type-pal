import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { documentLocationAdmission } from './document-location-admission.mjs'
import {
  restoreTestingE2EStoryBindings,
  restoreTestingE2ESuzhouArrivalPublication,
  testingE2EStorySourceBase,
  testingE2ESuzhouArrivalReceiptPath,
} from './testing-e2e-story-source.mjs'
import {
  fixedPublicationTree,
  readFixed as readSnapshot,
} from './testing-publication.test-support.mjs'
import { fixedTestingDocumentSourceReader } from './testing-source-bridge.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const catalog = 'docs/testing/catalog.json'
const contract = 'docs/testing/e2e/contract.md'
const evidence = 'docs/testing/e2e/evidence/e2e-001.json'
const source = 'scripts/e2e/opening-trace.test.mjs'
const git = (args) =>
  execFileSync('git', ['--no-replace-objects', ...args], { cwd: root, maxBuffer: 32 * 1024 * 1024 })
const fixed = documentLocationAdmission.testingE2EStorySourceRevision
const readSource = fixedPublicationTree(fixed).read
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
  const before = JSON.parse(inputs.readBase(catalog))
  const affected = new Set([
    'e2e-001',
    'e2e-common-issues',
    'e2e-005',
    'e2e-006',
    'e2e-007',
    'e2e-009',
    'e2e-010',
    'runtime-active-scene',
    'runtime-battle-host',
    'runtime-battle-session-owners',
    'runtime-world-owners',
    'q2-battle-foundation',
  ])
  const expected = [catalog, contract]
  for (const { id, canonical, evidence } of before.entries) {
    if (affected.delete(id)) expected.push(`docs/testing/${canonical}`, `docs/testing/${evidence}`)
  }
  assert.equal(affected.size, 0)
  // The script progress report changed in the same commit but has no source rebinding.
  const progress = 'docs/testing/e2e/cross-stage/script-progress.md'
  assert.deepEqual(files.sort(), [...expected, progress].sort())
  for (const path of expected) {
    const current = readSource(path)
    const old = inputs.readBase(path)
    assert(!current.equals(old), path)
    assert.deepEqual(restoreTestingE2EStoryBindings(path, current, inputs), old, path)
  }
  const other = readSource(progress)
  assert.equal(restoreTestingE2EStoryBindings(progress, other, inputs), other)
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

test('only a byte-exact published catalog gets its fixed source reader', () => {
  const published = readSource(catalog)
  const changed = Buffer.concat([published, Buffer.from('\n')])
  const live = (name) => readFileSync(resolve(root, name))
  const confirmed = fixedTestingDocumentSourceReader(catalog, published, readSource, live)
  assert.equal(confirmed, readSource)
  assert.deepEqual(
    restoreTestingE2EStoryBindings(catalog, published, { ...inputs, readSource: confirmed }),
    inputs.readBase(catalog),
  )
  const current = fixedTestingDocumentSourceReader(catalog, changed, readSource, live)
  assert.equal(current, live)
  assert.deepEqual(current(source), live(source))
  assert.throws(
    () => restoreTestingE2EStoryBindings(catalog, changed, { ...inputs, readSource: current }),
    /story testing catalog drift/,
  )
  const paired = 'docs/testing/e2e/evidence/e2e-003.json'
  const readAcquisition = (name) =>
    readSnapshot(documentLocationAdmission.testingCatalogBattlePublicationBaseRevision, name)
  const encode = (bytes) => Buffer.from(JSON.stringify(JSON.parse(bytes)))
  const compact = encode(readAcquisition(paired))
  assert.equal(
    fixedTestingDocumentSourceReader(paired, compact, readAcquisition, live, encode),
    readAcquisition,
  )
  assert.equal(
    fixedTestingDocumentSourceReader(
      paired,
      Buffer.concat([compact, Buffer.from('\n')]),
      readAcquisition,
      live,
      encode,
    ),
    live,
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

test('a hidden example of an older story receipt cannot stand in for an owner link', () => {
  const receipt = 'docs/tasks/evidence/E2E-016-1-jiu-jianxian-teaching-20261202.json'
  const card = 'docs/tasks/cards/E2E-016-1-jiu-jianxian-teaching.md'
  const link = '[原件](../evidence/E2E-016-1-jiu-jianxian-teaching-20261202.json)'
  const hidden = Buffer.from(`# Owner\n\n~~~markdown\n${link}\n~~~\n`)
  assert.throws(
    () =>
      restoreTestingE2EStoryBindings(receipt, readSource(receipt), {
        ...inputs,
        readSource: (path) => (path === card ? hidden : readSource(path)),
      }),
    /story receipt owner link missing/,
  )
})

const suzhouOwner = 'docs/tasks/cards/E2E-024-1-suzhou-arrival.md'
const suzhouReceipt = testingE2ESuzhouArrivalReceiptPath
const suzhouOwnerLink = '[原生回执](../evidence/E2E-024-1-suzhou-arrival-20261205.json)'
function suzhouPublication() {
  const published = fixedPublicationTree(
    documentLocationAdmission.testingE2ESuzhouArrivalPublicationRevision,
  ).read
  const contractBytes = published(contract)
  const receiptBytes = published(suzhouReceipt)
  return {
    contractBytes,
    receipt: JSON.parse(receiptBytes),
    receiptBytes,
    published,
    publicationInputs: { ...inputs, readSource: published },
  }
}

test('024 admits its owned receipt and replays the exact previous story contract', () => {
  const { contractBytes, receiptBytes, published, publicationInputs } = suzhouPublication()
  assert.deepEqual(
    restoreTestingE2ESuzhouArrivalPublication(
      contract,
      contractBytes,
      publicationInputs,
      published,
    ),
    inputs.readBase(contract),
  )
  assert.equal(
    restoreTestingE2ESuzhouArrivalPublication(
      suzhouReceipt,
      receiptBytes,
      publicationInputs,
      published,
    ),
    receiptBytes,
  )
  const priorReceipt = 'docs/tasks/evidence/E2E-023-1-inn-departure-20261205.json'
  assert.deepEqual(
    restoreTestingE2EStoryBindings(priorReceipt, readSource(priorReceipt), inputs),
    readSource(priorReceipt),
  )
})

test('024 publication cannot rewrite or add to the previous story contract elsewhere', () => {
  const { contractBytes, published, publicationInputs } = suzhouPublication()
  const changeOutside024 = Buffer.from(
    contractBytes.toString('utf8').replace('片段 `023` 从 022', '片段 `023` 从 021'),
  )
  const suzhouParagraph = contractBytes
    .toString('utf8')
    .split('\n')
    .find((line) => line.startsWith('片段 `024` '))
  assert(suzhouParagraph)
  const extra024 = Buffer.concat([contractBytes, Buffer.from(`\n${suzhouParagraph}\n`)])
  assert.throws(
    () =>
      restoreTestingE2ESuzhouArrivalPublication(
        contract,
        changeOutside024,
        publicationInputs,
        published,
      ),
    /024 contract differs from its reviewed Git source/,
  )
  for (const changed of [changeOutside024, extra024]) {
    assert.throws(
      () =>
        restoreTestingE2ESuzhouArrivalPublication(contract, changed, publicationInputs, (path) =>
          path === contract ? changed : published(path),
        ),
      /024 contract changed outside its admitted paragraph/,
    )
  }
  const wrongOwner = Buffer.from(
    contractBytes.toString('utf8').replace(' [024 任务卡]', ' [023 任务卡]'),
  )
  assert.throws(
    () =>
      restoreTestingE2ESuzhouArrivalPublication(contract, wrongOwner, publicationInputs, (path) =>
        path === contract ? wrongOwner : published(path),
      ),
    /024 contract must add one paragraph with its owner link/,
  )
})

test('024 receipt requires its immutable bytes, visible owner link and passed comparisons', () => {
  const { receipt, receiptBytes, publicationInputs, published } = suzhouPublication()
  assert.throws(
    () =>
      restoreTestingE2ESuzhouArrivalPublication(
        suzhouReceipt,
        Buffer.concat([receiptBytes, Buffer.from('\n')]),
        publicationInputs,
        published,
      ),
    /story receipt differs from its reviewed Git source/,
  )
  const fencedOwner = Buffer.from(`# 客栈启程\n\n\`\`\`markdown\n${suzhouOwnerLink}\n\`\`\`\n`)
  const fencedCurrent = (path) =>
    path === suzhouOwner ? fencedOwner : publicationInputs.readSource(path)
  assert.throws(
    () =>
      restoreTestingE2ESuzhouArrivalPublication(
        suzhouReceipt,
        receiptBytes,
        { ...publicationInputs, readSource: fencedCurrent },
        published,
      ),
    /024 story receipt owner link missing/,
  )
  assert.throws(
    () =>
      restoreTestingE2ESuzhouArrivalPublication(
        suzhouReceipt,
        receiptBytes,
        publicationInputs,
        (path) => (path === suzhouOwner ? Buffer.from('# 客栈启程\n') : published(path)),
      ),
    /024 story receipt owner link missing/,
  )
  for (const [gate, error] of [
    ['runtime', /must have passed its formal comparison/],
    ['media', /must have passed its recording comparison/],
  ]) {
    const rejected = Buffer.from(JSON.stringify({ ...receipt, [gate]: { status: 'blocked' } }))
    assert.throws(
      () =>
        restoreTestingE2ESuzhouArrivalPublication(
          suzhouReceipt,
          rejected,
          publicationInputs,
          (path) => (path === suzhouReceipt ? rejected : published(path)),
        ),
      error,
    )
  }
})
