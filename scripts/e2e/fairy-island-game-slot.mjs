import assert from 'node:assert/strict'
import { dismissGameBoot } from './battle-game-checkpoint.mjs'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { sha256 } from './browser-journey.mjs'

// Keep the original save bytes. The slice owns the destination scene and
// decides when the player has actually regained control there.
export async function openIslandGameSlot({ page, baseURL, until, press, snapshot, bytes }) {
  await page.goto(baseURL)
  await until(
    async () => {
      await dismissGameBoot(page)
      const video = await page.evaluate(() => document.querySelector('video')?.currentSrc)
      if (video) {
        await press('Enter', 'close title prelude')
        await until(
          () => page.evaluate(() => document.querySelector('video')?.currentSrc),
          (next) => next !== video,
          'title prelude closed',
        )
        return false
      }
      return (await snapshot())?.menu?.kind === 'opening'
    },
    Boolean,
    'opening menu',
    60_000,
  )
  const staged = await page.evaluate(async (text) => {
    const { Save } = await import('/src/core/save/api.ts')
    const { parseImportedSave, serializeSave } = await import('/src/tools/save-io.ts')
    if ((await Save.listSlots()).length) throw new Error('Game restore inherited a Game slot')
    await Save.saveSlot(1, parseImportedSave(text))
    return serializeSave(await Save.loadSlot(1))
  }, bytes.toString('utf8'))
  assert.equal(sha256(staged), sha256(bytes), 'Game staging altered checkpoint bytes')
  await press('ArrowDown', '旧的回忆')
  await until(snapshot, (s) => s?.menu?.kind === 'opening' && s.menu.cursor === 1, 'load option')
  await press('Enter', 'open slots')
  await until(snapshot, (s) => s?.menu?.kind === 'save-slot' && s.menu.cursor === 0, 'slot one')
  await press('Enter', 'restore formal slot 1')
}

export function verifyStagedGameSlot(trace, payload) {
  assert.equal(trace.gameRestores.length, 1, 'exactly one Game slot restore expected')
  assert.equal(trace.saveCaptures.length, 1, 'empty context must stage one slot')
  assert.equal(trace.saveCompletions.length, 1, 'empty context must stage one slot')
  const [commit] = trace.gameRestores
  const [capture] = trace.saveCaptures
  const [ack] = trace.saveCompletions
  assert.equal(capture.source, 'before:Save.saveSlot:deepClone')
  assert.equal(ack.source, 'commit:Save.saveSlot')
  assert.equal(capture.slot, 1)
  assert.equal(ack.captureSeq, capture.seq)
  assert(
    capture.order < ack.order && ack.order < commit.order,
    'staging must finish before restore',
  )
  assert.equal(commit.source, 'commit:loadGameFromSlot')
  assertBoatGameSaveCapture(payload, capture.payload)
  return {
    source: commit.source,
    order: commit.order,
    completeGameDomain: assertBoatGameRestore(payload, commit.payload),
  }
}
