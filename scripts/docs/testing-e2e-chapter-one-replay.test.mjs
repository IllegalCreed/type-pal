import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { documentLocationAdmission } from './document-location-admission.mjs'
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
  restoreTestingE2EStoryBindings,
  testingE2EChapterOneCommonIssuesPath,
  testingE2EChapterOneDockDialogueSourcePath,
  testingE2EChapterOneErrandSourcePath,
  testingE2EChapterOneInnFadeCallerPath,
  testingE2EChapterOneInnFadeOraclePath,
  testingE2EChapterOneInnFadeWitnessPath,
  testingE2EChapterOneMotionSourcePath,
  testingE2EChapterOneWorldSourcePath,
  testingE2EStorySourceBase,
  testingE2ESuzhouArrivalSourcePath,
} from './testing-e2e-story-source.mjs'
import {
  fixedPublicationTree,
  readFixed as readSnapshot,
} from './testing-publication.test-support.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const catalog = 'docs/testing/catalog.json'
const contract = 'docs/testing/e2e/contract.md'
const source = 'scripts/e2e/opening-trace.test.mjs'
const fixed = documentLocationAdmission.testingE2EStorySourceRevision
const chapterOnePublication = 'ace9d2e50fa1e93f68e48ba9eec96290868afd5f'
const archiveAdmission = documentLocationAdmission.testingE2EChapterOneSourceArchive
let archivedSources
function readArchivedSource(path) {
  archivedSources ??= readTestingE2EChapterOneSourceArchive(root, archiveAdmission)
  const bytes = archivedSources.get(path)
  assert(bytes, 'expected an archived story source')
  return bytes
}
const readSource = fixedPublicationTree(fixed).read
const suzhouSource = fixedPublicationTree(
  documentLocationAdmission.testingE2ESuzhouArrivalPublicationRevision,
).read
const inputs = {
  readSource,
  readBase: (path) => readSnapshot(testingE2EStorySourceBase, path),
  readFixed: readSource,
}

const beforeGuiyin = fixedPublicationTree(
  documentLocationAdmission.testingCatalogGuiyinBaseRevision,
).read(contract)

const beforeYangzhou = fixedPublicationTree(
  documentLocationAdmission.testingCatalogYangzhouBaseRevision,
).read(contract)

const beforeCapital = fixedPublicationTree(
  documentLocationAdmission.testingCatalogCapitalBaseRevision,
).read(contract)

const beforeShushan = fixedPublicationTree(
  documentLocationAdmission.testingCatalogShushanBaseRevision,
).read(contract)

const beforeMiao = fixedPublicationTree(
  documentLocationAdmission.testingCatalogMiaoBaseRevision,
).read(contract)

test('Miao appends the 157 handoff without rewriting Shushan', () => {
  const beforeBaihe = readSnapshot(
    documentLocationAdmission.testingCatalogBaiheReturnBaseRevision,
    contract,
  )
  const text = readFileSync(new URL('../../docs/testing/e2e/contract.md', import.meta.url), 'utf8')
  const published = suzhouSource(contract)
  const restore = (body) =>
    restoreTestingE2EChapterOneContinuousContract(
      Buffer.from(body),
      published,
      createHash('sha256').update(body).digest('hex'),
      beforeBaihe,
      beforeGuiyin,
      beforeYangzhou,
      beforeCapital,
      beforeShushan,
      beforeMiao,
    )
  assert.equal(restore(text), published)

  assert.throws(
    () => restore(text.replace('--miao --headless', '--miao --stop-at 241')),
    /Miao replay instructions changed/,
  )
  assert.throws(
    () => restore(text.replace('只读实体状态条件引用的未来交谈对象、', '所有未来交谈对象、')),
    /Miao editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('--shushan --headless', '--shushan --stop-at 156')),
    /157 predecessor/,
  )
})

test('Shushan restores the 120 handoff and the published chapter instructions', () => {
  const beforeBaihe = readSnapshot(
    documentLocationAdmission.testingCatalogBaiheReturnBaseRevision,
    contract,
  )
  const text = beforeMiao.toString('utf8')
  const published = suzhouSource(contract)
  const restore = (body) =>
    restoreTestingE2EChapterOneContinuousContract(
      Buffer.from(body),
      published,
      createHash('sha256').update(body).digest('hex'),
      beforeBaihe,
      beforeGuiyin,
      beforeYangzhou,
      beforeCapital,
      beforeShushan,
    )
  assert.equal(restore(text), published)

  assert.throws(
    () => restore(text.replace('每段 240 秒', '每段 120 秒')),
    /Shushan replay instructions changed/,
  )
  assert.throws(
    () => restore(text.replace('两侧都要验证', '只核一侧')),
    /Shushan editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('--shushan --headless', '--shushan --stop-at 156')),
    /Shushan replay instructions changed/,
  )
  assert.throws(
    () => restore(text.replace('Last reviewed: 2026-12-30', 'Last reviewed: 2026-12-29')),
    /Shushan editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('每像素每秒 14 位', '每像素每秒 12 位')),
    /Shushan editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('--capital --headless', '--capital --stop-at 119')),
    /120 predecessor/,
  )
})

test('Capital adds its 096 handoff without rewriting the joint city and mountain run', () => {
  const beforeBaihe = readSnapshot(
    documentLocationAdmission.testingCatalogBaiheReturnBaseRevision,
    contract,
  )
  const text = beforeShushan.toString('utf8')
  const published = suzhouSource(contract)
  const restore = (body) =>
    restoreTestingE2EChapterOneContinuousContract(
      Buffer.from(body),
      published,
      createHash('sha256').update(body).digest('hex'),
      beforeBaihe,
      beforeGuiyin,
      beforeYangzhou,
      beforeCapital,
    )
  assert.equal(restore(text), published)

  assert.throws(
    () => restore(text.replace('--capital --headless', '--capital --stop-at 119')),
    /Capital replay instructions changed/,
  )
  assert.throws(
    () => restore(text.replace('Last reviewed: 2026-12-29', 'Last reviewed: 2026-12-27')),
    /Capital editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('跨卷连续核对全部事件', '仅检查末卷')),
    /Capital editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('--yangzhou --headless', '--yangzhou --stop-at 081')),
    /096 predecessor/,
  )
})

test('Yangzhou binds the joint run and the parcel rule to the complete 065 publication', () => {
  const beforeBaihe = readSnapshot(
    documentLocationAdmission.testingCatalogBaiheReturnBaseRevision,
    contract,
  )
  const text = beforeCapital.toString('utf8')
  const published = suzhouSource(contract)
  const restore = (body) =>
    restoreTestingE2EChapterOneContinuousContract(
      Buffer.from(body),
      published,
      createHash('sha256').update(body).digest('hex'),
      beforeBaihe,
      beforeGuiyin,
      beforeYangzhou,
    )
  assert.equal(restore(text), published)

  assert.throws(
    () => restore(text.replace('--yangzhou --headless', '--yangzhou --stop-at 081')),
    /Yangzhou replay instructions changed/,
  )
  assert.throws(
    () => restore(text.replace('遇到布包这类两地交接', '遇到布包')),
    /Yangzhou editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('--guiyin --headless', '--guiyin --stop-at 062')),
    /065 predecessor/,
  )
})

test('Guiyin replays its own insertion before the complete 052, 041 and 024 contracts', () => {
  const beforeBaihe = readSnapshot(
    documentLocationAdmission.testingCatalogBaiheReturnBaseRevision,
    contract,
  )
  const text = beforeYangzhou.toString('utf8')
  const published = suzhouSource(contract)
  const restore = (body) =>
    restoreTestingE2EChapterOneContinuousContract(
      Buffer.from(body),
      published,
      createHash('sha256').update(body).digest('hex'),
      beforeBaihe,
      beforeGuiyin,
    )
  assert.equal(restore(text), published)
  assert.throws(
    () => restore(text.replace('--guiyin --headless', '--guiyin --stop-at 062')),
    /Guiyin replay instructions changed/,
  )
  assert.throws(
    () => restore(text.replace('Last reviewed: 2026-12-27', 'Last reviewed: 2026-12-26')),
    /Guiyin editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('--baihe --headless', '--baihe --stop-at 048')),
    /052 predecessor/,
  )
})

test('Baihe restores the full 041 contract before replaying the 024 publication', () => {
  const before = fixedPublicationTree(
    documentLocationAdmission.testingCatalogBaiheReturnBaseRevision,
  ).read(contract)
  const published = suzhouSource(contract)
  const text = beforeGuiyin.toString('utf8')
  const restore = (body) =>
    restoreTestingE2EChapterOneContinuousContract(
      Buffer.from(body),
      published,
      createHash('sha256').update(body).digest('hex'),
      before,
    )
  assert.equal(restore(text), published)
  assert.throws(
    () => restore(text.replace('--baihe --headless', '--baihe --stop-at 048')),
    /replay instructions changed/,
  )
  assert.throws(
    () => restore(text.replace('Last reviewed: 2026-12-26', 'Last reviewed: 2026-12-25')),
    /editorial changes/,
  )
  assert.throws(
    () => restore(text.replace('#### 路人推挤和交接', '#### 路人推挤和交接改动')),
    /041 predecessor/,
  )
})

test('chapter one continuous workflow preserves the prior 024 contract byte for byte', () => {
  const contractBytes = suzhouSource(contract)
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

test('024 restores only the reviewed Reforge entry reveal to the old caller bytes', () => {
  const sourcePath = testingE2ESuzhouArrivalSourcePath
  const previous = readSource(sourcePath)
  const candidate = suzhouSource(sourcePath)
  const approved = candidate.toString('utf8')
  assert(!previous.equals(candidate))
  const historical = restoreTestingE2ESuzhouArrivalSource(candidate, previous, candidate)
  assert.equal(historical, previous)
  assert.deepEqual(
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
  assert.deepEqual(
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
  assert.deepEqual(readPublishedStorySource(entries, entry, source, readSource), readSource(source))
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
  // The same source digest does not grant another version of the catalog entry.
  const other = { ...entry, status: 'rework' }
  assert.notEqual(entry.status, other.status)
  assert.equal(readPublishedStorySource(entries, other, source, readSource), undefined)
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
  assert.deepEqual(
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
