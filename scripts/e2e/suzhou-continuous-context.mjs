import assert from 'node:assert/strict'
import { dirname, resolve } from 'node:path'
import { assertActorRecording } from './actor-recording-contract.mjs'
import { continuousGrid } from './continuous-route.mjs'
import { readEvidenceArtifact } from './evidence-artifact.mjs'
import { assertInputLedger } from './input-ledger.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { assertNoUnplannedYield } from './route-yield.mjs'
import { verifyChapterDock } from './suzhou-releases.mjs'
import { bindSuzhouEntry } from './suzhou-stage-entry.mjs'

function memory(r) {
  const { native } = r.framePark.native
  const { scene, position, facing, stepFrame } = native
  assert.equal(facing, r.endWorld.facing)
  assert.deepEqual(continuousGrid(position, r.engine), r.endWorld.position)
  if (r.engine === 'game') {
    const { gs } = r.world
    assert.deepEqual(
      [gs.party, gs.wNumScene, gs.walkingFrame.stepFrame],
      [{ x: position[0], y: position[1], facing }, scene, stepFrame],
    )
    assert.equal(scene, Number(r.endWorld.scene.slice(1)) + 1)
    return r.world
  }
  const { payload, status } = r.diagnosticHandoff
  assert.equal(status, 'captured')
  const { pos, sceneId } = payload.position
  assert.deepEqual([sceneId, pose(pos), payload.position.facing], [scene, position, facing])
  assert.deepEqual([sceneId, [pos.col, pos.row]], [r.endWorld.scene, r.endWorld.position])
  assert.deepEqual(r.world.position, { sceneId, ...pos, facing })
  if (!r.diagnosticHandoff.sceneRuntimeRef) return payload
  assert(r.world.sceneRuntime && !payload.sceneRuntime)
  return { ...payload, sceneRuntime: r.world.sceneRuntime }
}
const pose = ({ col, row, height }) => [col, row, height]

function continuity(r, prior, entryProjection) {
  const {
    first,
    last,
    framePark: { native: park },
    frameResume,
  } = r
  const counts = r.engine === 'game' ? [1, 0, 1, 1] : [0, 1, 0, 0]
  for (const sample of [first, last]) {
    assert.deepEqual([sample.document, sample.address], [first.document, first.address])
    assert.deepEqual([sample.errors, sample.overflow], [[], false])
    assert.deepEqual(
      [sample.gameRestores, sample.restoreCommits, sample.saveCaptures, sample.saveCompletions],
      counts,
    )
  }
  assert.deepEqual([park.document, park.lastFrame.engine], [first.document, r.engine])
  assert.deepEqual(park.boundary, {
    fragment: r.fragment,
    scene: r.endWorld.scene,
    renderId: r.markers.end.frameId,
  })
  assert(park.requestedAt >= park.lastFrame.raf)
  assert.equal(last.sceneAutosaves >= first.sceneAutosaves, true)
  if (!prior) {
    if (entryProjection) {
      assert.equal(typeof entryProjection.project, 'function')
      assert.equal(r.fragment, entryProjection.fragment)
    } else assert(['025', '037'].includes(r.fragment))
    assert.equal(frameResume, undefined)
    return
  }
  assert.equal(prior.side.engine, r.engine)
  assert.equal(Number(r.fragment), Number(prior.r.fragment) + 1)
  assert.deepEqual(prior.r.last, first)
  assert.deepEqual(frameResume.native.park, prior.r.framePark.native)
  const { epoch, firstOrdinary, park: held } = frameResume.native
  assert.deepEqual(epoch.native, held.native, 'advancement during chapter comparison')
  assert.equal(epoch.holdId, held.id)
  assert.equal(epoch.frameId, held.lastFrame.frameId + 1)
  assert.equal(firstOrdinary.frameId, epoch.frameId + 1)
  assert(firstOrdinary.raf > epoch.raf && epoch.raf >= frameResume.native.releasedAt)
  assert.equal(r.predecessor, undefined)
  assert(!r.actions.some((a) => a.phase === 'restore'))
}

// The producer seals both ends, including the terminal fragment where
// the recorder has no successor to pause for.
export function verifyChapterMedia(media, { startEvent, start, endEvent, end }) {
  for (const [name, event, point] of [
    ['semanticStart', startEvent, start],
    ['semanticEnd', endEvent, end],
  ]) {
    const mark = media?.[name]
    assert(mark, `missing chapter ${name}`)
    assert.deepEqual(
      [mark.event, mark.scene, mark.grid],
      [event, point.scene, point.position],
      name,
    )
  }
}

export async function continuousSuzhouContext(input, engine, options) {
  const { fragment, readStart, verifyStart, end, maps } = options
  const { directory, receipt, prior, revision, hashes, dependencies } = input
  assert.equal(receipt.path, `continuous-${fragment}-live.json`)
  const bound = async (ref, reader = readEvidenceArtifact) => {
    const artifact = await reader(directory, ref)
    assert.equal(artifact.binding.status, 'verified')
    return artifact
  }
  const file = await bound(receipt)
  const r = { ...file.value, hashes, dependencies, revision }
  assert.deepEqual(
    [
      r.mode,
      r.fragment,
      r.engine,
      r.status,
      r.route.status,
      r.case,
      r.errors,
      r.kind,
      r.contextTraces.length,
    ],
    ['continuous', fragment, engine, 'passed', 'passed', 'story', [], r.profile, 1],
  )
  assert(['capture', 'verify'].includes(r.profile))
  assert.equal(dependencies.definition.traceConfig, 'scripts/e2e/suzhou-chapter.config.mts')
  assert.deepEqual(hashes, dependencies.hashes)
  for (const [scene, map] of Object.entries(maps)) {
    for (const path of [
      `projects/pal/content/scenes/${scene}.json`,
      `projects/pal/content/maps/${map}.json`,
      `data/extracted/data/scene/${Number(scene.slice(1))}.json`,
    ]) {
      assert(hashes[path], path)
    }
  }
  assert.deepEqual(r.endWorld, { ...end, controlReturned: true })
  assert.deepEqual(r.storyBounds, { startAtMs: r.markers.start.atMs, endAtMs: r.markers.end.atMs })
  if (r.profile === 'capture') verifyChapterMedia(r.media, options)
  assertInputLedger(r.actions, { requireReceipts: true })
  continuity(r, prior, input.entryProjection)
  const artifacts = await Promise.all([
    bound(r.presentation),
    bound(r.battleTrace),
    bound(r.contextTraces[0], readLongEvidenceArtifact),
  ])
  const [presentation, recording, story] = artifacts.map((a) => a.value)
  assert.deepEqual(
    [presentation.engine, recording.engine, recording.overflow, recording.errors],
    [engine, engine, false, []],
  )
  assertActorRecording(story, engine)
  input.verifyEndpoint?.(story, engine === 'game')
  assertNoUnplannedYield(story, engine, options.walks)
  let original, dockHashes, program
  if (!prior) {
    const dock = await readStart(engine, r.predecessor.report)
    assert.deepEqual(dock.predecessor, r.predecessor)
    original = dock.original
    assert.deepEqual(verifyStart(engine, story, original), r.checks.predecessorRestore)
    // Verify the exact native bytes before deriving any live cursor identities.
    if (input.entryProjection && engine === 'reforge') {
      assert.equal(story.restoreCommits.length, 1)
      program = await verifyChapterDock(story.restoreCommits[0], r.predecessor.reportSha256)
      original = input.entryProjection.project(original, program)
    }
    if (r.predecessor.browserSha256) {
      const browser = await readEvidenceArtifact(dirname(r.predecessor.report), {
        path: 'report.json',
        sha256: r.predecessor.browserSha256,
      })
      dockHashes = browser.value.hashes
    }
  } else {
    assert.deepEqual([story.saveCaptures, story.saveCompletions], [[], []])
    const snapshot = memory(prior.r)
    original = Buffer.from(JSON.stringify(snapshot))
    const previous = async (row) =>
      (await bound(row.r.contextTraces[0], readLongEvidenceArtifact)).value
    const previousTrace = await previous(prior)
    if (prior.before) {
      bindSuzhouEntry(
        previousTrace,
        memory(prior.before.r),
        prior.before.r.framePark.native.native.stepFrame,
        await previous(prior.before),
        undefined,
        prior.before.r.framePark.native.native.tick,
      )
    }
    bindSuzhouEntry(
      story,
      snapshot,
      prior.r.framePark.native.native.stepFrame,
      previousTrace,
      (await bound(prior.r.presentation)).value,
      prior.r.framePark.native.native.tick,
    )
  }
  if (input.towerBoundary) {
    assert(prior && /^14[3-8]$/u.test(fragment))
    // readSide supplies a fresh set of options per engine. Keep its native
    // release check and add the water clocks only for this live window.
    options.projectEntryFrames = input.towerBoundary(options.projectEntryFrames)
  }
  return {
    r,
    file,
    artifacts,
    path: resolve(directory, receipt.path),
    presentation,
    recording,
    story,
    save: memory(r),
    original,
    predecessor: r.predecessor,
    dockHashes,
    program,
  }
}

// Join capture and bubble observations by the very same native Event. Event
// dispatch can run other listeners between them, even within a single turn.
export function verifyRouteReleases(report, story) {
  const inputs = story.inputs.filter((e) => e.atMs >= report.markers.start.atMs)
  const bound = inputs.filter((e) => e.frameParkInput?.route !== undefined)
  const edges = report.route.inputs
  const ups = edges.filter((e) => e.kind === 'up')
  assert.deepEqual(
    report.keyReleases.map((e) => e.key),
    ups.map((e) => e.key),
  )
  let last = -1,
    i = 0
  for (const [index, event] of report.keyReleases.entries()) {
    const { notified, up, down, turn, id, key, callbacks } = event
    assert(Number.isInteger(callbacks) && callbacks >= 0 && Number.isInteger(id) && id > last)
    last = id
    assert(notified <= up && (down ?? up) - notified <= 250, 'delayed physical key release')
    const check = (e, type, key, atMs) => {
      assert(e?.trusted && !e.repeat && atMs <= e.atMs, 'missing DOM receipt')
      assert.deepEqual([e.type, e.key, e.frameParkInput], [type, key, { route: id, atMs }])
    }
    const release = bound[i++]
    check(release, 'keyup', key, up)
    if (turn) {
      const next = edges[edges.indexOf(ups[index]) + 1]
      assert(
        down >= up && next?.kind === 'down' && inputs[inputs.indexOf(release) + 1] === bound[i],
        'missing DOM turn',
      )
      check(bound[i++], 'keydown', next.key, down)
    } else assert.equal(down, undefined)
  }
  assert.equal(i, bound.length)
  return {
    releases: ups.length,
    deferred: report.keyReleases.filter((e) => e.callbacks > 0).length,
  }
}
