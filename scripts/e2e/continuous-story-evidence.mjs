import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { basename, dirname, resolve } from 'node:path'
import { assertBoatVillageDeparture } from './boat-contract.mjs'
import { assertContinuousEndpoint } from './continuous-checkpoint.mjs'
import { EVIDENCE_MAX_BYTES, readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { decodeLongEvidence, LONG_EVIDENCE_MAX_BYTES } from './long-evidence.mjs'

const engines = ['game', 'reforge']
const persistence = ['gameRestores', 'restoreCommits', 'saveCaptures', 'saveCompletions']
export const continuousEvidencePin = ({ path, sha256, byteLength }) => ({
  path,
  sha256,
  byteLength,
})
const bind = continuousEvidencePin
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const file = (path) => readEvidenceArtifact(dirname(path), { path: basename(path) })

/** Engine-specific inputs may differ. Never let the later receipt replace a shared source. */
export function continuousRecordingSources(recordings) {
  const sources = new Map()
  for (const { revision, hashes, dependencies } of recordings) {
    assert.match(revision, /^[0-9a-f]{40}$/u)
    assert.equal(revision, recordings[0].revision, 'continuous story revision differs')
    assert(hashes && Object.keys(hashes).length, 'recording sources are missing')
    assert.deepEqual(hashes, dependencies?.hashes, 'recording source receipt differs')
    for (const [path, hash] of Object.entries(hashes)) {
      assert.match(hash, /^[0-9a-f]{64}$/u, `invalid producer digest: ${path}`)
      if (sources.has(path))
        assert.equal(sources.get(path), hash, `chapter input changed between engines: ${path}`)
      else sources.set(path, hash)
    }
  }
  return Object.fromEntries(sources)
}

export async function assertContinuousEvidenceUnchanged(references) {
  const hashes = new Map()
  for (const { path, sha256 } of references) {
    if (hashes.has(path)) assert.equal(hashes.get(path), sha256, 'conflicting evidence bindings')
    else hashes.set(path, sha256)
  }
  for (const [path, sha256] of hashes)
    assert.equal(digest(await readFile(path)), sha256, 'native evidence changed')
}

/** Bind the episode receipts back to the controller that ran the two actual pages. */
export async function openContinuousStoryEvidence(controllerPath) {
  const controller = await file(resolve(controllerPath))
  const batch = controller.value
  assert.deepEqual([batch.kind, batch.execution], ['continuous-story-replay', 'fragment-drivers'])
  const runs = await Promise.all(
    engines.map(async (engine) => {
      const browser = await file(batch.engineReports[engine])
      const run = await file(resolve(dirname(browser.path), 'continuous-report.json'))
      assert.deepEqual([run.value.engine, run.value.execution], [engine, 'fragment-drivers'])
      assert.deepEqual(browser.value.errors, [], `browser errors ${engine}`)
      return { browser, run }
    }),
  )
  const revision = runs[0].browser.value.revision
  assert.equal(revision, runs[1].browser.value.revision, 'different recorded revisions')
  return { controller, batch, runs, revision }
}

export function continuousStageInputs(runs, batch, fragment) {
  assert.deepEqual(batch.barriers[fragment]?.slice().sort(), engines, 'missing dual-run barrier')
  const check = batch.comparisons?.find((row) => row.fragment === fragment)
  if (batch.comparisons)
    assert(
      engines.every((engine) => check?.inputs?.[engine]),
      'missing stage comparison inputs',
    )
  return runs.map(({ browser, run }, i) => {
    const publishedStage = run.value.fragments.find((stage) => stage.fragment === fragment)
    assert(publishedStage, 'stage does not belong to the supplied browser run')
    const receipt = check?.inputs[engines[i]]
    if (receipt && publishedStage.receipt)
      assert.deepEqual(
        receipt,
        publishedStage.receipt,
        'published stage differs from live comparison input',
      )
    return {
      directory: dirname(browser.path),
      revision: browser.value.revision,
      hashes: browser.value.hashes,
      dependencies: browser.value.dependencies,
      publishedStage: publishedStage.receipt ? undefined : publishedStage,
      receipt: receipt ?? publishedStage.receipt,
    }
  })
}

function samePageCensus(report) {
  const { first, last } = report
  assert(
    Number.isFinite(first?.document) && typeof first.address === 'string',
    'missing browser document identity',
  )
  assert.deepEqual(
    [first.document, first.address],
    [last?.document, last?.address],
    'document changed',
  )
  assert.deepEqual(last, report.session, 'different final session census')
  for (const census of [first, last]) {
    assert.deepEqual(census.errors, [], 'collector census errors')
    assert.equal(census.overflow, false, 'collector census overflow')
    for (const field of persistence) assert.equal(census[field], 0, `native ${field} in census`)
  }
}

async function readChapterFrameParking(directory, report, raw, prior, artifacts) {
  if (report.framePark || report.frameParkId) {
    assert.equal(report.fragment, '005')
    const parked = await readEvidenceArtifact(directory, report.framePark)
    assert.equal(parked.binding.status, 'verified')
    const { native, media } = parked.value
    const { boundary, lastFrame } = native
    assert.deepEqual(
      [native.id, native.document, lastFrame.engine, boundary.fragment],
      [report.frameParkId, report.first.document, report.engine, '005'],
    )
    assert(native.requestedAt >= lastFrame.raf)
    assert.deepEqual(
      [boundary.afterOrder, boundary.position, boundary.facing],
      [
        report.storyScope.end.afterOrder,
        report.state.position,
        report.state.facing ?? report.state.runtime?.facing,
      ],
    )
    const draw = raw.worldRenders.find(({ renderId }) => renderId === boundary.renderId)
    assert(
      draw?.order === boundary.order &&
        draw.scene === 's004' &&
        draw.sceneVisit === boundary.sceneVisit &&
        draw.order <= boundary.afterOrder,
      '005 native frame park lacks its actual end scene paint',
    )
    if (report.engine === 'reforge') {
      const last = raw.causes.findLast(({ phase }) => phase === 'clock')
      assert.deepEqual(
        [last?.clock.realNow, last?.clock.now],
        [lastFrame.raf, native.native.gameplayNow],
      )
    }
    if (media)
      assert(
        media.id === native.id &&
          media.wallFrom >= native.requestedAt &&
          media.pausedAt >= media.wallFrom,
      )
    artifacts.framePark = bind(parked)
    return parked.value
  }
  if (report.frameResume || prior?.framePark) {
    assert(
      report.fragment === '006' && prior?.framePark,
      'frame resume lacks the real 005 predecessor',
    )
    const resumed = await readEvidenceArtifact(directory, report.frameResume)
    assert.equal(resumed.binding.status, 'verified')
    const { native, media } = resumed.value
    const { park, epoch, firstOrdinary, releasedAt } = native
    assert.deepEqual(park, prior.framePark.native, 'same-page park receipt was replaced')
    assert.deepEqual(epoch.native, park.native, 'world cadence or timers advanced during pause')
    assert(
      park.document === report.first.document &&
        epoch.holdId === park.id &&
        epoch.engine === report.engine &&
        firstOrdinary.engine === report.engine &&
        park.lastFrame.frameId + 1 === epoch.frameId &&
        epoch.frameId + 1 === firstOrdinary.frameId &&
        park.requestedAt <= releasedAt &&
        releasedAt <= epoch.raf &&
        epoch.raf < firstOrdinary.raf,
      'missing real release epoch and first ordinary rAF',
    )
    if (report.engine === 'reforge') {
      const clocks = raw.causes.filter(({ phase }) => phase === 'clock')
      const [heldClock, firstClock] = clocks
      assert.deepEqual(
        [
          heldClock?.holdId,
          heldClock?.source,
          heldClock?.clock.frozen,
          heldClock?.clock.realNow,
          heldClock?.clock.now,
          firstClock?.clock.realNow,
        ],
        [
          park.id,
          'chapter-resume-epoch',
          true,
          epoch.raf,
          epoch.native.gameplayNow,
          firstOrdinary.raf,
        ],
      )
      assert.equal(firstClock.clock.frameId, heldClock.clock.frameId + 1)
    }
    const { firstInput, unexpectedInput } = native
    assert(
      firstInput?.down && firstInput.up && !unexpectedInput,
      'parked 006 lacks its controlled first key pair',
    )
    const { key, armedAt, down, up } = firstInput
    assert.equal(key, 'ArrowRight')
    assert(firstOrdinary.raf <= armedAt && armedAt <= down.atMs && down.atMs < up.atMs)
    const [firstDown, firstUp] = raw.inputs
    assert.equal(
      assertBoatVillageDeparture(raw, report).input,
      firstDown?.order,
      '006 raw input begins before its authorized departure key',
    )
    for (const [event, receipt, type] of [
      [firstDown, down, 'keydown'],
      [firstUp, up, 'keyup'],
    ]) {
      assert.deepEqual(event?.frameParkInput, receipt, 'physical key belongs to another park')
      assert.deepEqual(
        [receipt.id, receipt.type, receipt.key, receipt.code],
        [park.id, type, key, key],
      )
      assert(
        event.type === type && event.key === key && !event.repeat && receipt.atMs <= event.atMs,
      )
    }
    if (media) {
      const { wallThrough, resumedAt, ...capturePark } = media
      assert.deepEqual(capturePark, prior.framePark.media)
      assert(media.pausedAt <= wallThrough && wallThrough <= resumedAt && resumedAt <= releasedAt)
    } else assert.equal(prior.framePark.media, undefined, 'recorded park lacks its media release')
    artifacts.frameResume = bind(resumed)
  }
}

/** Link the recorder's one excluded wall-clock interval to the accepted native phases. */
export async function bindChapterRecordingPause(directory, story, media) {
  const { engine, fragments } = story
  const stage = async (fragment) => {
    const entry = fragments.find((row) => row.fragment === fragment)
    assert(entry, `recording lacks a ${fragment} stage`)
    if (!entry.receipt) return entry
    const report = await readEvidenceArtifact(directory, entry.receipt)
    assert.equal(report.binding.status, 'verified', 'unbound chapter stage receipt')
    assert.deepEqual([report.value.fragment, report.value.engine], [fragment, engine])
    return report.value
  }
  const [before, after] = await Promise.all([stage('005'), stage('006')])
  const pauses = media.stats.boundaryPauses ?? []
  if (!before.framePark && !before.frameParkId && !after.frameResume) {
    assert.deepEqual(pauses, [], 'recording contains a pause outside the native story')
    return undefined
  }
  const [parked, resumed] = await Promise.all(
    [before.framePark, after.frameResume].map((reference) =>
      readEvidenceArtifact(directory, reference),
    ),
  )
  assert.equal(parked.binding.status, 'verified', 'unbound 005 native park')
  assert.equal(resumed.binding.status, 'verified', 'unbound 006 native release')
  const { native: next, media: release } = resumed.value
  const { native: park, media: capture } = parked.value
  assert(capture && release, 'recording lacks native park capture or release')
  assert.deepEqual(next.park, park, 'recording uses a different 005 native park')
  const { wallThrough, resumedAt, ...original } = release
  assert.deepEqual(original, capture, 'recording uses a different media release')
  assert.deepEqual(pauses, [release], 'recorder pause differs from the native release')
  assert.equal(capture.id, park.id)
  assert.equal(park.id, before.frameParkId)
  const mark = media.marks.find(({ fragment }) => fragment === '005')
  assert.deepEqual(
    [park.document, before.last.document, after.first.document, mark?.document],
    Array(4).fill(park.document),
  )
  assert.equal(mark.frames, capture.frames, '005 mark differs from its recorded frame counter')
  const { startedAt, finishedAt } = media.stats
  assert(
    startedAt <= park.requestedAt &&
      park.requestedAt <= capture.wallFrom &&
      capture.wallFrom <= capture.pausedAt &&
      capture.pausedAt <= mark.atMs &&
      mark.atMs < wallThrough &&
      wallThrough <= resumedAt &&
      resumedAt <= next.releasedAt &&
      next.firstOrdinary.raf <= finishedAt,
    '005 mark must belong to the parked interval before the resumed clock',
  )
  return { ...release, seconds: (capture.wallFrom - startedAt) / 1000 }
}

export async function readContinuousStoryStage(input, fragment, engine, prior) {
  const { directory, receipt, publishedStage } = input
  const name = `continuous-${fragment}-live.json`
  assert(receipt || publishedStage, 'stage needs a live receipt or a finished browser report')
  if (receipt) assert.equal(receipt.path, name, 'unexpected stage receipt path')
  const reportArtifact = await readEvidenceArtifact(directory, receipt ?? { path: name })
  if (receipt) assert.equal(reportArtifact.binding.status, 'verified', 'unbound stage receipt')
  const report = reportArtifact.value
  assert.equal(report.status, 'passed', report.failure ?? 'fragment did not return control')
  assert.deepEqual(
    [report.engine, report.fragment, report.profile],
    [engine, fragment, 'continuous'],
  )
  if (publishedStage)
    assert.deepEqual(report, publishedStage, 'stage does not belong to the supplied browser run')
  samePageCensus(report)
  if (prior) {
    assert.deepEqual(
      [report.first.document, report.first.address],
      [prior.report.last.document, prior.report.last.address],
      'browser context changed between fragments',
    )
    assert(report.startedAt >= prior.report.finishedAt, 'fragments overlap')
    const endpoint = (state) => [state.scene, state.position, state.facing ?? state.runtime?.facing]
    assert.deepEqual(
      endpoint(report.startState),
      endpoint(prior.report.state),
      'fragment did not start at the previous native scene, footpoint and facing',
    )
  }
  assert.equal(report.route.status, 'passed')
  assert.equal(report.endWorld.controlReturned, true)
  const end = assertContinuousEndpoint(report)
  assert.equal(report.contextTraces.length, 1, 'missing unique actual raw trace')
  const rawArtifact = await readEvidenceArtifact(
    dirname(reportArtifact.path),
    report.contextTraces[0],
  )
  assert.equal(rawArtifact.binding.status, 'verified', 'raw trace lacks SHA or size')
  assert.equal(
    rawArtifact.path,
    resolve(dirname(reportArtifact.path), `${fragment}-live-trace.json`),
  )
  const long = Object.hasOwn(rawArtifact.value, 'evidenceFormat')
  assert(rawArtifact.byteLength <= (long ? LONG_EVIDENCE_MAX_BYTES : EVIDENCE_MAX_BYTES))
  const raw = long ? decodeLongEvidence(rawArtifact.value) : rawArtifact.value
  const rawPersistence =
    Number(fragment) <= 7
      ? persistence
      : [engine === 'game' ? 'gameRestores' : 'restoreCommits', 'saveCaptures', 'saveCompletions']
  for (const field of rawPersistence)
    assert.deepEqual(raw[field], [], `native ${field} in stage raw trace`)
  assert.deepEqual(raw.errors, [], 'native stage collector errors')
  assert.equal(raw.overflow, false, 'native stage collector overflow')
  assertInputLedger(report.actions, { requireReceipts: true })
  assert(
    report.actions.every(({ scope, key }) => scope !== 'boundary' && !['F5', 'F9'].includes(key)),
    'persistence input in story',
  )
  const artifacts = { report: bind(reportArtifact), trace: bind(rawArtifact) }
  let worldBridge
  if (['015', '018'].includes(fragment)) {
    assert(report.nativeWorldBridge, 'native world handoff was not recorded')
    const bridge = await readEvidenceArtifact(
      dirname(reportArtifact.path),
      report.nativeWorldBridge,
    )
    assert.equal(bridge.binding.status, 'verified', 'native world handoff must be byte-bound')
    const { document, from, to, afterOrder, throughOrder } = bridge.value
    assert.deepEqual(
      [document, from, to, afterOrder],
      [report.first.document, prior.report.fragment, fragment, prior.raw.order],
      'world handoff does not start at the previous recorded cut',
    )
    assert.equal(prior.report.nativeWorldThrough, afterOrder)
    assert(Number.isSafeInteger(throughOrder) && throughOrder >= afterOrder)
    for (const field of ['events', 'worldRenders', 'causes', 'pages', 'inputs'])
      assert(
        bridge.value[field].every(
          (row, i, all) =>
            row.order > (all[i - 1]?.order ?? afterOrder) && row.order <= throughOrder,
        ),
        `native world handoff ${field} left the recorded interval`,
      )
    assert(
      bridge.value.heldDraws.every(
        (row) =>
          row.kind === 'actor-render' &&
          row.order <= afterOrder &&
          row.throughOrder > afterOrder &&
          row.throughOrder <= throughOrder,
      ),
      'native handoff draw does not cross the recorded cut',
    )
    worldBridge = bridge.value
    artifacts.worldBridge = bind(bridge)
  }
  const framePark = await readChapterFrameParking(directory, report, raw, prior, artifacts)
  return {
    report,
    raw,
    worldBridge,
    framePark,
    end,
    artifacts,
  }
}

export function assertContinuousStoryBoundary(fragment, pair, expected) {
  const [game, reforge] = pair
  assert.deepEqual(game.end, reforge.end, `continuous ${fragment} native endpoints differ`)
  const { scene, position, facing } = game.end
  if (fragment === '024') {
    const states = pair.map(({ report }) => report.state)
    assert.deepEqual([scene, position, facing], ['s021', [121, 52], 'right'])
    assert.equal(states[0].mode, 'explore')
    assert(!states[0].dialog && !states[1].runtime.dialogue && !states[1].runtime.scriptRunning)
  }
  const boundary = { fragment, scene, position, facing }
  if (expected)
    assert.deepEqual(boundary, expected, 'controller boundary differs from native worlds')
  return boundary
}

/** Attach only the original files the fragment's comparison reads. */
export async function continuousStoryComparisonSide(stage, previous, input) {
  const { report, raw, worldBridge, artifacts } = stage
  const additional = await Promise.all(
    [
      ['presentation', report.presentation, artifacts.report.path],
      ['battle', report.battleTrace, artifacts.report.path],
      ['film', report.film, artifacts.report.path],
      ['escapeTrace', report.escapeTrace, artifacts.report.path],
      [
        'previousPresentation',
        ['019', '020', '021', '022', '024'].includes(report.fragment) &&
          previous.report.presentation,
        previous.artifacts.report.path,
      ],
    ].flatMap(([field, reference, reportPath]) =>
      reference
        ? [
            readEvidenceArtifact(dirname(reportPath), reference).then((artifact) => {
              assert.equal(artifact.binding.status, 'verified', `missing exact ${field} evidence`)
              return [field, artifact]
            }),
          ]
        : [],
    ),
  )
  return {
    mode: 'continuous',
    report: { ...report, revision: input.revision, hashes: input.hashes },
    trace: raw,
    worldBridge,
    predecessor: previous.report.world,
    terminal: report.world,
    previousReport: previous.report,
    ...Object.fromEntries(additional.map(([field, artifact]) => [field, artifact.value])),
    files: [
      ...Object.values(artifacts),
      previous.artifacts.report,
      ...additional.map(([, artifact]) => bind(artifact)),
    ],
  }
}
