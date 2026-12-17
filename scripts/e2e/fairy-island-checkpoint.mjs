import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { repoRoot, sha256 } from './browser-journey.mjs'
import { assertErrandCollector } from './errand-contract.mjs'
import { readCheckpointInput, readEvidenceArtifact } from './evidence-artifact.mjs'
import {
  assertFairyMazeGameFreshTrace,
  assertFairyMazeGameTrace,
} from './fairy-island-maze-game-observer.mjs'
import { assertIslandGameTrace } from './island-game-observer.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

// The standalone maze, pool and palace drivers cross a save boundary. The continuous drivers
// already own a live page and must never install the predecessor in that page.
async function readIslandCheckpoint(from, engine, fragment) {
  const report = resolve(from)
  const bytes = await readFile(report)
  const predecessor = {
    report,
    reportSha256: sha256(bytes),
    sha256: JSON.parse(bytes).checkpoint?.sha256,
  }
  const {
    payload,
    artifacts: [source, save],
  } = await readCheckpointInput(predecessor, engine, fragment)
  const previous = source.value
  assert.equal(previous.profile, 'verify')
  assert.equal(previous.kind, 'verify')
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
  assert.equal(previous.contexts.length, 2)
  for (const context of previous.contexts)
    assert.deepEqual(context.initialDatabases, [], 'inherited browser database')
  assert.equal(previous.contextTraces.length, 2)
  assert.equal(previous.endWorld.controlReturned, true)
  const inputBytes = await readFile(save.path)
  assert.equal(sha256(inputBytes), save.sha256)
  return { previous, predecessor, inputBytes, payload }
}

async function readTraces({ previous, predecessor }, read) {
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

export async function readIslandGameCheckpoint(from, fragment) {
  const checkpoint = await readIslandCheckpoint(from, 'game', fragment)
  const { previous, predecessor, inputBytes, payload } = checkpoint
  const { wNumScene, party } = payload.gs
  assert.equal(previous.endWorld.scene, `s${String(wNumScene - 1).padStart(3, '0')}`)
  assert.deepEqual(previous.endWorld.position, [party.x, party.y])
  assert.equal(previous.endWorld.facing, party.facing)
  // The 007 island entrance records both engines with the long recorder.
  // The following Game stages use plain JSON and their own draw records.
  const entrance = fragment === '007'
  const [story, fresh] = await readTraces(
    checkpoint,
    entrance ? readLongEvidenceArtifact : readEvidenceArtifact,
  )
  if (entrance) {
    assertErrandCollector(story, fragment)
    assertErrandCollector(fresh, fragment)
  } else if (fragment === '008') {
    assertFairyMazeGameTrace(story)
    assertFairyMazeGameFreshTrace(fresh)
  } else {
    assert(['009', '010', '011'].includes(fragment))
    assertIslandGameTrace(story, fragment)
    assertIslandGameTrace(fresh, fragment)
    assert(
      !fresh.inputs.some(({ key }) => key === 'F5'),
      `${fragment} fresh context issued a save key`,
    )
    // The 011 wake-up check deliberately walks south after the fresh restore.
    if (fragment !== '011')
      assert(
        !fresh.events.some(({ kind, before }) => kind === 'actor' && before),
        `${fragment} fresh context changed an actor`,
      )
    if (fragment === '010') {
      assert(
        !fresh.events.some(
          ({ kind, cursor }) => kind === 'cursor' && [342, 348].includes(cursor?.owner),
        ),
        '010 restored directly into medicine or palace-door dialogue',
      )
    }
  }
  const capture = story.saveCaptures.at(-1)
  const ack = story.saveCompletions.at(-1)
  const saves = story.inputs.filter(({ type, key }) => type === 'keydown' && key === 'F5')
  assert.equal(saves.length, 1, 'expected one terminal F5')
  assert.equal(capture.order, previous.checkpoint.captureProof.inputOrder)
  assert.equal(ack.order, previous.checkpoint.captureProof.acknowledgementOrder)
  assert.equal(capture.source, 'before:Save.saveSlot:deepClone')
  assert.equal(ack.source, 'commit:Save.saveSlot')
  assert.equal(capture.slot, 1)
  assert.equal(ack.captureSeq, capture.seq)
  assert(saves[0].order < capture.order && capture.order < ack.order)
  assertBoatGameSaveCapture(payload, capture.payload)
  assert.equal(fresh.gameRestores.length, 1)
  assert.equal(fresh.gameRestores[0].source, 'commit:loadGameFromSlot')
  assertBoatGameRestore(payload, fresh.gameRestores[0].payload)
  return { predecessor, inputBytes, payload }
}

export async function readIslandReforgeCheckpoint(from, fragment, sceneSource, map) {
  const checkpoint = await readIslandCheckpoint(from, 'reforge', fragment)
  const { previous, predecessor, inputBytes, payload } = checkpoint
  if (fragment !== '011') assert.equal(previous.sourceHashesStable, true)
  for (const path of [sceneSource, map]) {
    assert.equal(
      sha256(await readFile(resolve(repoRoot, path))),
      previous.hashes?.[path],
      `${fragment} predecessor does not bind current ${path}`,
    )
  }
  const { sceneId, pos, facing } = payload.position
  assert.equal(previous.endWorld.scene, sceneId)
  assert.deepEqual(previous.endWorld.position, [pos.col, pos.row, pos.height])
  assert.equal(previous.endWorld.facing, facing)
  const [story, fresh] = await readTraces(checkpoint, readLongEvidenceArtifact)
  assertErrandCollector(story, fragment)
  assertErrandCollector(fresh, fragment)
  assertReforgeRestoreInput(fresh, payload)
  return { predecessor, inputBytes, payload }
}
