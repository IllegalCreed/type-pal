import assert from 'node:assert/strict'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { openIslandGameSlot } from './fairy-island-game-slot.mjs'
import { TEMPLE_START } from './mountain-temple-route.mjs'
import {
  checkpointSource,
  foreignContinuations,
  openCheckpointProject,
} from './reforge-checkpoint.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'
import { readLongStoryCheckpoint } from './story-checkpoint-input.mjs'

export function verifyTempleRestore(engine, trace, expected) {
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  if (engine === 'reforge') return assertReforgeRestoreInput(trace, expected)
  assert.equal(trace.gameRestores.length, 1)
  assert.equal(trace.gameRestores[0].source, 'commit:loadGameFromSlot')
  return assertBoatGameRestore(expected, trace.gameRestores[0].payload)
}

export function readTemplePredecessor(engine, path) {
  return readLongStoryCheckpoint(path, engine, '014', TEMPLE_START.scene)
}

export async function restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until }) {
  if (engine === 'reforge') {
    await page.route('**/__temple-checkpoint.json', (route) =>
      route.fulfill({ contentType: 'application/json', body: bytes }),
    )
    const proof = await checkpointSource(JSON.parse(bytes), await openCheckpointProject())
    const url = new URL('/', baseURL)
    url.searchParams.set('e2e-load', '/__temple-checkpoint.json')
    if (proof) {
      await page.route('**/__checkpoint-source.json', (route) =>
        route.fulfill({ json: proof.evidence }),
      )
      url.searchParams.set('e2e-origin', '/__checkpoint-source.json')
      console.log('[reforge] checkpoint source', JSON.stringify(proof.receipt))
    }
    await page.goto(url.href)
    await until(
      snapshot,
      (s) => s.boot?.checkpointLoad === 'loaded',
      'native checkpoint loaded',
      60_000,
    )
    return
  }
  await openIslandGameSlot({ page, baseURL, until, press, snapshot, bytes })
}

export async function saveTemple({ page, engine, press, until, archive }) {
  let bytes, snapshotOrder
  if (engine === 'game') {
    const before = await page.evaluate(() => window.__readErrandStatus().saveCompletions)
    await press('F5', 'save the untriggered temple state')
    await until(
      () => page.evaluate(() => window.__readErrandStatus().saveCompletions),
      (count) => count === before + 1,
      'native save committed',
    )
    bytes = Buffer.from(
      await page.evaluate(async () => {
        const { Save } = await import('/src/core/save/api.ts')
        const { serializeSave } = await import('/src/tools/save-io.ts')
        return serializeSave(await Save.loadSlot(1))
      }),
    )
  } else {
    // The save barrier may wait for automatic actions. Read the recorder
    // inside the capture, before releasing the barrier or sending the bytes.
    const { saved, order } = await page.evaluate(async () => {
      let order
      const saved = await window.__tpE2e.dumpSave(() => {
        if (order !== undefined) throw new Error('duplicate checkpoint snapshot')
        order = window.__readErrandStatus().order
      })
      return { saved, order }
    })
    assert(Number.isSafeInteger(order) && order >= 0)
    snapshotOrder = order
    bytes = Buffer.from(JSON.stringify(saved))
  }
  const trace = await archive()
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  if (engine === 'game') {
    const saved = trace.saveCaptures.at(-1)
    const completion = trace.saveCompletions.at(-1)
    assert.equal(completion.captureSeq, saved.seq)
    assert(saved.order < completion.order)
    assertBoatGameSaveCapture(JSON.parse(bytes), saved.payload)
  }
  // A newly recorded endpoint must always reload without historical evidence.
  if (engine === 'reforge')
    assert.deepEqual(
      foreignContinuations(JSON.parse(bytes), (await openCheckpointProject()).digest),
      [],
    )
  if (snapshotOrder !== undefined) {
    assert(snapshotOrder <= trace.order)
    trace.snapshotOrder = snapshotOrder
  }
  return { bytes, trace }
}
