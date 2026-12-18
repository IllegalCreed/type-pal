import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { documentLocationAdmission } from './document-location-admission.mjs'
import {
  readPublishedStorySource,
  readTestingE2EChapterOneSourceArchive,
  testingE2EChapterOneArchivePath,
} from './testing-e2e-chapter-one-source-archive.mjs'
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
  restoreTestingE2EStoryBindings,
  restoreTestingE2ESuzhouArrivalPublication,
  restoreTestingE2ESuzhouArrivalSource,
  restoreTestingE2EVisibleTouchSource,
  testingE2EChapterOneCommonIssuesPath,
  testingE2EChapterOneDockDialogueSourcePath,
  testingE2EChapterOneErrandSourcePath,
  testingE2EChapterOneInnFadeCallerPath,
  testingE2EChapterOneInnFadeOraclePath,
  testingE2EChapterOneInnFadeWitnessPath,
  testingE2EChapterOneMotionSourcePath,
  testingE2EChapterOneWorldSourcePath,
  testingE2EStorySourceBase,
  testingE2ESuzhouArrivalReceiptPath,
  testingE2ESuzhouArrivalSourcePath,
} from './testing-e2e-story-source.mjs'
import { fixedTestingDocumentSourceReader } from './testing-source-bridge.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const catalog = 'docs/testing/catalog.json'
const contract = 'docs/testing/e2e/contract.md'
const evidence = 'docs/testing/e2e/evidence/e2e-001.json'
const source = 'scripts/e2e/opening-trace.test.mjs'
const git = (args) => execFileSync('git', args, { cwd: root, maxBuffer: 32 * 1024 * 1024 })
const fixed = documentLocationAdmission.testingE2EStorySourceRevision
const chapterOnePublication = 'ace9d2e50fa1e93f68e48ba9eec96290868afd5f'
const snapshots = new Map()
const archiveAdmission = documentLocationAdmission.testingE2EChapterOneSourceArchive
let archivedSources
function readArchivedSource(path) {
  archivedSources ??= readTestingE2EChapterOneSourceArchive(root, archiveAdmission)
  const bytes = archivedSources.get(path)
  assert(bytes, 'expected an archived story source')
  return bytes
}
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

const suzhouOwner = 'docs/tasks/cards/E2E-024-1-suzhou-arrival.md'
const suzhouReceipt = testingE2ESuzhouArrivalReceiptPath
const suzhouOwnerLink = '[原生回执](../evidence/E2E-024-1-suzhou-arrival-20261205.json)'
const suzhouParagraph =
  '片段 `024` 从各自 023 终档接续，核包袱、灵儿会合、乘船至苏州码头及首亮。 [024 任务卡](../../tasks/cards/E2E-024-1-suzhou-arrival.md)'

function suzhouPublication() {
  const contractBytes = Buffer.from(
    readSource(contract)
      .toString('utf8')
      .replace('逐段任务卡引用这条命令的原件和结果。', `${suzhouParagraph}\n\n$&`),
  )
  const receipt = {
    fragment: '024',
    status: 'review',
    runtime: { status: 'passed' },
    media: { status: 'passed' },
  }
  const receiptBytes = Buffer.from(JSON.stringify(receipt))
  const pinned = new Map([
    [contract, contractBytes],
    [suzhouReceipt, receiptBytes],
    [suzhouOwner, Buffer.from(`# 客栈启程\n\n${suzhouOwnerLink}\n`)],
  ])
  const published = (path) => pinned.get(path)
  const publicationInputs = {
    ...inputs,
    readSource: (path) => published(path) ?? readSource(path),
  }
  return { contractBytes, receipt, receiptBytes, published, publicationInputs }
}

test('024 admits its owned receipt and replays the exact previous story contract', () => {
  const { contractBytes, receiptBytes, published, publicationInputs } = suzhouPublication()
  assert.equal(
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
  assert.equal(
    restoreTestingE2EStoryBindings(priorReceipt, readSource(priorReceipt), inputs),
    readSource(priorReceipt),
  )
})

test('024 publication cannot rewrite or add to the previous story contract elsewhere', () => {
  const { contractBytes, published, publicationInputs } = suzhouPublication()
  const changeOutside024 = Buffer.from(
    contractBytes.toString('utf8').replace('片段 `023` 从 022', '片段 `023` 从 021'),
  )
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

test('chapter one continuous workflow preserves the prior 024 contract byte for byte', () => {
  const { contractBytes } = suzhouPublication()
  const boundary = '\n### 1. 产品定位与前置关系\n'
  const section = '\n### 连续剧情验收\n\nUse one live page.\n'
  const current = Buffer.from(contractBytes.toString('utf8').replace(boundary, section + boundary))
  const sha256 = (body) => createHash('sha256').update(body).digest('hex')
  assert.equal(
    restoreTestingE2EChapterOneContinuousContract(current, contractBytes, sha256(current)),
    contractBytes,
  )
  const diffInSection = Buffer.from(current.toString('utf8').replace('Use one', 'Use two'))
  assert.throws(
    () =>
      restoreTestingE2EChapterOneContinuousContract(diffInSection, contractBytes, sha256(current)),
    /differs from admission/,
  )
  const diffOutsideSection = Buffer.from(
    current.toString('utf8').replace('片段 `023` 从 022', '片段 `023` 从 021'),
  )
  assert.throws(
    () =>
      restoreTestingE2EChapterOneContinuousContract(
        diffOutsideSection,
        contractBytes,
        sha256(diffOutsideSection),
      ),
    /changed outside the reviewed section/,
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

test('024 restores only the reviewed Reforge entry reveal to the old caller bytes', () => {
  const sourcePath = testingE2ESuzhouArrivalSourcePath
  const previous = readSource(sourcePath)
  const approved = previous
    .toString('utf8')
    .replace(
      '          // fade-out 已在切换逻辑世界前完成；这里先露出黑幕后的 target，再 fade-in。\n',
      "          fadeCurtain = 'black'\n          fadeDirection = 'in'\n",
    )
    .replace(
      "          await hostFade('in', reveal.inMs, 'black', signal)\n",
      `          await fadeDriver.begin(
            0,
            entry.fadeFromFirstFrame ? undefined : frames.now,
            reveal.inMs,
            signal,
          )\n`,
    )
    .replace(
      'sourceFrame ?? ctx.getImageData(0, 0, canvas.width, canvas.height),\n              entry.reveal,',
      'sourceFrame ?? ctx.getImageData(0, 0, canvas.width, canvas.height),\n              entry,',
    )
  const candidate = Buffer.from(approved)
  assert.equal(approved.split('\n').length, previous.toString('utf8').split('\n').length + 6)
  const historical = restoreTestingE2ESuzhouArrivalSource(candidate, previous, candidate)
  assert.equal(historical, previous)
  assert.equal(
    restoreTestingE2EStoryBindings(catalog, readSource(catalog), {
      ...inputs,
      readSource: (path) => (path === sourcePath ? historical : readSource(path)),
    }),
    inputs.readBase(catalog),
  )

  const changedTimedFade = Buffer.from(
    approved.replace('const paletteFadeMs = 600', 'const paletteFadeMs = 599'),
  )
  assert(!changedTimedFade.equals(candidate))
  assert.throws(
    () => restoreTestingE2ESuzhouArrivalSource(changedTimedFade, previous, candidate),
    /024 Reforge entry-reveal source differs from its reviewed Git source/,
  )
  assert.throws(
    () => restoreTestingE2ESuzhouArrivalSource(changedTimedFade, previous, changedTimedFade),
    /024 Reforge entry-reveal source changed outside its admitted blocks/,
  )
  const changedReveal = Buffer.from(
    approved.replace('entry.fadeFromFirstFrame ? undefined : frames.now', 'undefined'),
  )
  const changedPlan = Buffer.from(
    approved.replace(
      'sourceFrame ?? ctx.getImageData(0, 0, canvas.width, canvas.height),\n              entry,',
      'sourceFrame ?? ctx.getImageData(0, 0, canvas.width, canvas.height),\n              entry.reveal,',
    ),
  )
  for (const changed of [changedReveal, changedPlan])
    assert.throws(
      () => restoreTestingE2ESuzhouArrivalSource(changed, previous, changed),
      /024 Reforge entry-reveal source is missing an exact successor block/,
    )
})

test('chapter one recovers the exact 024 caller and rejects unrelated source changes', () => {
  const path = testingE2ESuzhouArrivalSourcePath
  const previous = readSnapshot(
    documentLocationAdmission.testingE2ESuzhouArrivalPublicationRevision,
    path,
  )
  const admitted = readSnapshot(
    documentLocationAdmission.testingE2EChapterOneEntrySourceRevision,
    path,
  )
  const outgoing = readSnapshot(documentLocationAdmission.testingE2EChapterOneSourceRevision, path)
  assert.equal(
    restoreTestingE2EChapterOneEntrySource(outgoing, previous, outgoing, admitted),
    previous,
  )
  assert.throws(
    () => restoreTestingE2EChapterOneEntrySource(admitted, previous, outgoing, admitted),
    /source differs from Git/,
  )
  assert.equal(restoreTestingE2EChapterOneEntrySource(admitted, previous, admitted), previous)
  assert.equal(
    restoreTestingE2ESuzhouArrivalSource(previous, readSource(path), previous),
    readSource(path),
  )

  const brokenHold = Buffer.from(admitted.toString('utf8').replace('(entryHeld ||', '(false ||'))
  const unrelatedChange = Buffer.concat([admitted, Buffer.from('\n')])
  assert.throws(
    () => restoreTestingE2EChapterOneEntrySource(brokenHold, previous, admitted),
    /source differs from Git/,
  )
  assert.throws(
    () => restoreTestingE2EChapterOneEntrySource(brokenHold, previous, brokenHold),
    /entry hold block changed/,
  )
  assert.throws(
    () => restoreTestingE2EChapterOneEntrySource(unrelatedChange, previous, unrelatedChange),
    /changed outside its blocks/,
  )
})

test('an admitted E2E source does not grant a different current catalog reference', () => {
  const published = JSON.parse(
    readSnapshot(documentLocationAdmission.testingCatalogInnDeparturePublicationRevision, catalog),
  )
  const entry = published.entries.find(({ id }) => id === 'e2e-001')
  const entries = new Map([[entry.id, entry]])
  const current = Buffer.concat([readArchivedSource(source), Buffer.from('\n')])
  assert.equal(readPublishedStorySource(entries, entry, source, readSource), readSource(source))
  assert.equal(
    readPublishedStorySource(entries, entry, source, () => current),
    undefined,
  )
  const changed = {
    ...entry,
    sourceRefs: entry.sourceRefs.map((ref) =>
      ref.path === source
        ? { ...ref, sha256: createHash('sha256').update(current).digest('hex') }
        : ref,
    ),
  }
  assert.equal(readPublishedStorySource(entries, changed, source, readSource), undefined)
  assert.throws(
    () => restoreTestingE2EOpeningRenderFixture(current, readSource(source)),
    /changed outside its admitted field/,
  )
})

test('the chapter one archive rejects an altered witness even if the carrier is rehashed', () => {
  const original = readFileSync(
    new URL(`../../${testingE2EChapterOneArchivePath}`, import.meta.url),
  )
  const patch = gunzipSync(Buffer.from(original.toString('ascii'), 'base64')).toString('utf8')
  const changedPatch = patch.replace(
    "assert from 'node:assert/strict'",
    "assert from 'node:assert'",
  )
  assert.notEqual(changedPatch, patch)
  const changed = Buffer.from(gzipSync(changedPatch).toString('base64'))
  assert(!changed.equals(original))
  assert.throws(
    () => readTestingE2EChapterOneSourceArchive(root, archiveAdmission, changed),
    /historical source archive differs from admission/,
  )
  assert.throws(
    () =>
      readTestingE2EChapterOneSourceArchive(
        root,
        {
          ...archiveAdmission,
          sha256: createHash('sha256').update(changed).digest('hex'),
        },
        changed,
      ),
    /historical source bytes differ: scripts\/e2e\/inn-departure-fade.mjs/,
  )
})

test('side story interaction rebinds only the verified addition to the old world source', () => {
  const previous = readSnapshot(
    documentLocationAdmission.testingE2EChapterOneSourceRevision,
    testingE2ESuzhouArrivalSourcePath,
  )
  const visibleTouch = readArchivedSource(testingE2ESuzhouArrivalSourcePath)
  const admitted = documentLocationAdmission.testingE2ESideStoryInteractionSourceSha256
  const current = restoreTestingE2EVisibleTouchSource(
    visibleTouch,
    documentLocationAdmission.testingE2EChapterOneVisibleTouchSourceSha256,
    admitted,
  )
  assert.equal(restoreTestingE2ESideStoryInteractionSource(current, previous, admitted), previous)
  const extra = Buffer.concat([current, Buffer.from('\n')])
  assert.throws(
    () => restoreTestingE2ESideStoryInteractionSource(extra, previous, admitted),
    /differs from the admitted bytes/,
  )
  assert.throws(
    () =>
      restoreTestingE2ESideStoryInteractionSource(
        extra,
        previous,
        createHash('sha256').update(extra).digest('hex'),
      ),
    /changed outside its admitted block/,
  )
})

test('visible touch keeps historical source bindings exact across the paint and its fixture', () => {
  const current = readArchivedSource(testingE2ESuzhouArrivalSourcePath)
  const previous = documentLocationAdmission.testingE2ESideStoryInteractionSourceSha256
  const admitted = documentLocationAdmission.testingE2EChapterOneVisibleTouchSourceSha256
  const changed = Buffer.concat([current, Buffer.from('\n')])
  assert.throws(
    () => restoreTestingE2EVisibleTouchSource(changed, admitted, previous),
    /differs from the admitted bytes/,
  )
  assert.throws(
    () =>
      restoreTestingE2EVisibleTouchSource(
        changed,
        createHash('sha256').update(changed).digest('hex'),
        previous,
      ),
    /changed outside its admitted blocks/,
  )

  const fixture = readArchivedSource(source)
  assert.equal(
    restoreTestingE2EOpeningRenderFixture(fixture, readSource(source)),
    readSource(source),
  )
  assert.throws(
    () =>
      restoreTestingE2EOpeningRenderFixture(
        Buffer.concat([fixture, Buffer.from('\n')]),
        readSource(source),
      ),
    /changed outside its admitted field/,
  )
})

test('the slow gait handoff preserves the exact prior world motion binding', () => {
  const path = testingE2EChapterOneMotionSourcePath
  const current = readArchivedSource(path)
  const previous = readSource(path)
  assert.equal(restoreTestingE2EChapterOneMotionSource(current, previous), previous)
  assert.throws(
    () =>
      restoreTestingE2EChapterOneMotionSource(
        Buffer.concat([current, Buffer.from('\n')]),
        previous,
      ),
    /slow gait changed outside its blocks/,
  )
})

test('chapter one world source replays only its exact event viewport changes', () => {
  const path = testingE2EChapterOneWorldSourcePath
  const previous = readSource(path)
  const admitted = readSnapshot(documentLocationAdmission.testingE2EChapterOneSourceRevision, path)
  assert.equal(restoreTestingE2EChapterOneWorldSource(admitted, previous, admitted), previous)

  const wrongViewport = Buffer.from(
    admitted.toString('utf8').replace('layers: { eventViewport }', 'layers: {}'),
  )
  assert.throws(
    () => restoreTestingE2EChapterOneWorldSource(wrongViewport, previous, admitted),
    /source differs from Git/,
  )
  assert.throws(
    () => restoreTestingE2EChapterOneWorldSource(wrongViewport, previous, wrongViewport),
    /viewport block changed/,
  )
  const unrelatedChange = Buffer.concat([admitted, Buffer.from('\n')])
  assert.throws(
    () => restoreTestingE2EChapterOneWorldSource(unrelatedChange, previous, unrelatedChange),
    /changed outside its viewport blocks/,
  )
})

test('chapter one preserves historical issue and observer bytes around the verified viewport additions', () => {
  for (const [path, restore] of [
    [testingE2EChapterOneCommonIssuesPath, restoreTestingE2EChapterOneCommonIssues],
    [testingE2EChapterOneErrandSourcePath, restoreTestingE2EChapterOneErrandSource],
  ]) {
    const historical = readSnapshot(fixed, path)
    const admitted = readSnapshot(
      documentLocationAdmission.testingE2EChapterOneSourceRevision,
      path,
    )
    assert.equal(restore(admitted, historical, admitted), historical)
    const forged = Buffer.concat([admitted, Buffer.from('\nunreviewed change\n')])
    assert.throws(() => restore(forged, historical, admitted), /differs from Git/)
    assert.throws(() => restore(forged, historical, forged), /changed outside/)
  }
})

test('005 historical evidence accepts only the admitted dock assertion changes', () => {
  const path = testingE2EChapterOneDockDialogueSourcePath
  const predecessor = readSnapshot(
    documentLocationAdmission.testingAcquisitionSourceBaseRevision,
    path,
  )
  assert.deepEqual(readSnapshot(fixed, path), predecessor)
  assert.equal(restoreTestingE2EChapterOneDockDialogueSource(predecessor, predecessor), predecessor)
  // Restore the published dock-only delta. The live script also includes later journey fixes.
  const admitted = readSnapshot(chapterOnePublication, path)
  assert(!admitted.equals(predecessor), 'expected the actual 005 dock assertion candidate')
  assert.equal(restoreTestingE2EChapterOneDockDialogueSource(admitted, predecessor), predecessor)

  const weakened = Buffer.from(
    admitted
      .toString('utf8')
      .replace("assert.equal(slot.slot, 'top'", "assert.notEqual(slot.slot, 'top'"),
  )
  assert.throws(
    () => restoreTestingE2EChapterOneDockDialogueSource(weakened, predecessor),
    /assertion block differs from the admitted bytes/,
  )
  const disconnected = Buffer.from(
    admitted.toString('utf8').replace('  return assertErrandDockDialogue(trace, engine)\n', ''),
  )
  assert.throws(
    () => restoreTestingE2EChapterOneDockDialogueSource(disconnected, predecessor),
    /assertion import or caller changed/,
  )
  const call = '  return assertErrandDockDialogue(trace, engine)\n'
  const moved = Buffer.from(
    disconnected
      .toString('utf8')
      .replace(
        '  assertErrandCollector(trace)\n  const progress',
        `${call}  assertErrandCollector(trace)\n  const progress`,
      ),
  )
  assert(moved.toString('utf8').includes(`${call}  assertErrandCollector(trace)`))
  assert.throws(
    () => restoreTestingE2EChapterOneDockDialogueSource(moved, predecessor),
    /assertion import or caller changed/,
  )
  const suffix = Buffer.concat([admitted, Buffer.from('\n')])
  assert.throws(
    () => restoreTestingE2EChapterOneDockDialogueSource(suffix, predecessor),
    /source changed outside its dock assertions/,
  )
})

test('023 historical evidence recovers the comparator before its room fade witness', () => {
  const path = testingE2EChapterOneInnFadeOraclePath
  const predecessor = readSnapshot(
    documentLocationAdmission.testingCatalogInnDeparturePublicationRevision,
    path,
  )
  assert.deepEqual(readSnapshot(fixed, path), predecessor)
  assert.equal(restoreTestingE2EChapterOneInnFadeOracle(predecessor, predecessor), predecessor)
  const current = readArchivedSource(path)
  const witness = readArchivedSource(testingE2EChapterOneInnFadeWitnessPath)
  assert(!current.equals(predecessor), 'expected the actual 023 room fade candidate')
  assert.equal(restoreTestingE2EChapterOneInnFadeOracle(current, predecessor, witness), predecessor)

  const swappedEvidence = Buffer.from(
    current
      .toString('utf8')
      .replace(
        'assertInnDepartureAuntRoomFade(presentation.value, story.value, engine)',
        'assertInnDepartureAuntRoomFade(freshPresentation.value, story.value, engine)',
      ),
  )
  assert.throws(
    () => restoreTestingE2EChapterOneInnFadeOracle(swappedEvidence, predecessor, witness),
    /source changed outside the room fade witness/,
  )
  const suffix = Buffer.concat([current, Buffer.from('\n')])
  assert.throws(
    () => restoreTestingE2EChapterOneInnFadeOracle(suffix, predecessor, witness),
    /source changed outside the room fade witness/,
  )
})

test('023 historical evidence binds room fade and restricts 022 restore checks to diagnostics', () => {
  const path = testingE2EChapterOneInnFadeCallerPath
  const predecessor = readSnapshot(
    documentLocationAdmission.testingE2EChapterOneContinuationRevision,
    path,
  )
  // Replay the published caller with the exact witness shared by its comparator.
  const admitted = readSnapshot(chapterOnePublication, path)
  const witness = readArchivedSource(testingE2EChapterOneInnFadeWitnessPath)
  assert.deepEqual(
    witness,
    readSnapshot(chapterOnePublication, testingE2EChapterOneInnFadeWitnessPath),
  )
  assert.equal(restoreTestingE2EChapterOneInnFadeCaller(predecessor, predecessor), predecessor)
  assert(!admitted.equals(predecessor), 'expected the actual 023 room fade caller')
  assert.equal(
    restoreTestingE2EChapterOneInnFadeCaller(admitted, predecessor, witness),
    predecessor,
  )

  const detachedOracle = Buffer.from(
    admitted
      .toString('utf8')
      .replace(
        "savePresentation('023-presentation.json', storyTrace)",
        "savePresentation('023-presentation.json')",
      ),
  )
  const freshRunChanged = Buffer.from(
    admitted
      .toString('utf8')
      .replace(
        "savePresentation('023-fresh-presentation.json')",
        "savePresentation('023-fresh-presentation.json', storyTrace)",
      ),
  )
  const restoreOnContinuousRun = Buffer.from(
    admitted.toString('utf8').replace('if (live.diagnosticStart && !game)', 'if (!game)'),
  )
  const wrongSceneRuntime = Buffer.from(
    admitted
      .toString('utf8')
      .replace('live.previous.world.sceneRuntime', 'handoff.payload.sceneRuntime'),
  )
  const suffix = Buffer.concat([admitted, Buffer.from('\n')])
  for (const changed of [
    detachedOracle,
    freshRunChanged,
    restoreOnContinuousRun,
    wrongSceneRuntime,
    suffix,
  ]) {
    assert(!changed.equals(admitted))
    assert.throws(
      () => restoreTestingE2EChapterOneInnFadeCaller(changed, predecessor, witness),
      /continuous caller changed outside the room fade witness/,
    )
  }
  const alteredWitness = Buffer.from(
    witness.toString('utf8').replace('const durationMs = 600', 'const durationMs = 0'),
  )
  assert(!alteredWitness.equals(witness))
  assert.throws(
    () => restoreTestingE2EChapterOneInnFadeCaller(admitted, predecessor, alteredWitness),
    /room fade witness differs from its admitted source/,
  )
})
