import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

// Offline comparison accepts a verify or capture run. A predecessor must
// additionally be a verified story, never a movie or a live-page fragment.
export function assertStoryRecordingContexts(report) {
  assert(['verify', 'capture'].includes(report.profile), 'invalid recording profile')
  assert.equal(report.kind, report.profile)
  assert.equal(report.contexts.length, 2)
  for (const context of report.contexts)
    assert.deepEqual(context.initialDatabases, [], 'inherited browser database')
}

// The standalone second voyage ends at the ground-level palace gate. It
// records a grid checkpoint, whereas the earlier drivers record native units.
function reportedTerminal(previous, engine) {
  if (previous.fragment !== '019') return previous.endWorld
  const gate = previous.checkpointWorld
  const [col, row] = gate.position
  return {
    ...gate,
    position: engine === 'game' ? [16 * (col - row), 8 * (col + row)] : [col, row, 0],
  }
}

// Standalone drivers cross a save boundary. Continuous drivers already own
// a live page and must never install the predecessor in that page.
export async function readStoryCheckpoint(from, engine, fragment) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const predecessor = {
    report,
    reportSha256: sha256(bytes),
    sha256: JSON.parse(bytes).checkpoint?.sha256,
  }
  const { payload, artifacts } = await readCheckpointInput(predecessor, engine, fragment)
  const [source, save] = artifacts
  const previous = source.value
  assert.equal(previous.profile, 'verify')
  assertStoryRecordingContexts(previous)
  assert.equal(previous.case, 'story')
  assert.deepEqual(previous.errors, [])
  assert.equal(previous.route.status, 'passed')
  assert.deepEqual(
    previous.dependencies.hashes,
    previous.hashes,
    'predecessor source bindings differ',
  )
  assert.equal(previous.checkpoint.path, `${fragment}.end.save.json`)
  assert.equal(save.binding.status, 'verified', 'checkpoint needs a byte length and digest')
  assert.equal(previous.checks.terminalSave, 'passed')
  assert.equal(previous.checks.terminalRestore, 'passed')
  assert.equal(previous.persistence.freshContext, true, 'expected a fresh restore context')
  assert.equal(previous.contextTraces.length, 2)
  const terminal = reportedTerminal(previous, engine)
  assert.equal(terminal.controlReturned, true)
  const inputBytes = await readFile(save.path)
  assert.equal(sha256(inputBytes), save.sha256)
  return { previous, predecessor, inputBytes, payload, artifacts, terminal }
}

export async function readStoryTraces({ previous, predecessor }, read) {
  const fragment = previous.fragment
  const [story, fresh] = previous.contextTraces
  assert.equal(story.path, `${fragment}-trace.json`, 'unexpected story trace')
  assert.equal(fresh.path, `${fragment}-fresh-trace.json`, 'unexpected fresh restore trace')
  return Promise.all(
    [story, fresh].map(async (ref) => {
      const artifact = await read(dirname(predecessor.report), ref)
      assert.equal(artifact.binding.status, 'verified', 'missing native trace byte binding')
      return artifact.value
    }),
  )
}

export function assertGameStorySave({ previous, payload, terminal }, story, fresh) {
  const { wNumScene, party } = payload.gs
  assert.equal(terminal.scene, `s${String(wNumScene - 1).padStart(3, '0')}`)
  assert.deepEqual(terminal.position, [party.x, party.y])
  assert.equal(terminal.facing, party.facing)
  const capture = story.saveCaptures.at(-1)
  const ack = story.saveCompletions.at(-1)
  const saves = story.inputs.filter(({ type, key }) => type === 'keydown' && key === 'F5')
  assert.equal(saves.length, 1, 'expected one terminal F5')
  // From the temple onward the pair of native traces carries the orders directly.
  const proof = previous.checkpoint.captureProof
  if (previous.fragment < '015' || proof != null) {
    assert.equal(capture.order, proof.inputOrder)
    assert.equal(ack.order, proof.acknowledgementOrder)
  }
  assert.equal(capture.source, 'before:Save.saveSlot:deepClone')
  assert.equal(ack.source, 'commit:Save.saveSlot')
  assert.equal(capture.slot, 1)
  assert.equal(ack.captureSeq, capture.seq)
  assert(saves[0].order < capture.order && capture.order < ack.order)
  assertBoatGameSaveCapture(payload, capture.payload)
  assert.equal(fresh.gameRestores.length, 1)
  assert.equal(fresh.gameRestores[0].source, 'commit:loadGameFromSlot')
  assertBoatGameRestore(payload, fresh.gameRestores[0].payload)
}

export async function assertReforgeStorySave(
  { previous, payload, terminal },
  fresh,
  sceneSource,
  map,
) {
  const fragment = previous.fragment
  for (const path of [sceneSource, map]) {
    assert.equal(
      sha256(await readFile(resolve(repoRoot, path))),
      previous.hashes?.[path],
      `${fragment} predecessor does not bind current ${path}`,
    )
  }
  const { sceneId, pos, facing } = payload.position
  assert.equal(terminal.scene, sceneId)
  assert.deepEqual(terminal.position, [pos.col, pos.row, pos.height])
  assert.equal(terminal.facing, facing)
  assertReforgeRestoreInput(fresh, payload)
}

export async function readLongStoryCheckpoint(from, engine, fragment, scene) {
  const checkpoint = await readStoryCheckpoint(from, engine, fragment)
  assert.equal(checkpoint.terminal.scene, scene)
  const [story, fresh] = await readStoryTraces(checkpoint, readLongEvidenceArtifact)
  assertErrandCollector(story, fragment)
  assertErrandCollector(fresh, fragment)
  if (engine === 'game') assertGameStorySave(checkpoint, story, fresh)
  else {
    const sceneSource = `projects/pal/content/scenes/${scene}.json`
    const { mapId } = JSON.parse(await readFile(resolve(repoRoot, sceneSource), 'utf8'))
    assert.match(mapId, /^map-\d{3}$/)
    await assertReforgeStorySave(
      checkpoint,
      fresh,
      sceneSource,
      `projects/pal/content/maps/${mapId}.json`,
    )
  }
  const { predecessor, inputBytes, payload, artifacts } = checkpoint
  return { predecessor, original: inputBytes, payload, artifacts }
}
