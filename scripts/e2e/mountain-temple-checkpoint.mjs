import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { assertBoatGameRestore, assertBoatGameSaveCapture } from './boat-game-save-domain.mjs'
import { sha256 } from './browser-journey.mjs'
import { readCheckpointInput } from './evidence-artifact.mjs'
import { readLongEvidenceArtifact } from './long-evidence.mjs'
import { assertReforgeRestoreInput } from './restore-input-contract.mjs'

export function verifyTempleRestore(engine, trace, expected) {
  assert.equal(trace.overflow, false)
  assert.deepEqual(trace.errors, [])
  if (engine === 'reforge') return assertReforgeRestoreInput(trace, expected)
  assert.equal(trace.gameRestores.length, 1)
  assert.equal(trace.gameRestores[0].source, 'commit:loadGameFromSlot')
  return assertBoatGameRestore(expected, trace.gameRestores[0].payload)
}

export async function readTemplePredecessor(engine, path) {
  const report = resolve(path)
  const bytes = await readFile(report)
  const prior = JSON.parse(bytes)
  assert.deepEqual(
    [
      prior.profile,
      prior.kind,
      prior.case,
      prior.route.status,
      prior.checks.terminalSave,
      prior.checks.terminalRestore,
    ],
    ['verify', 'verify', 'story', 'passed', 'passed', 'passed'],
  )
  assert.equal(prior.persistence.freshContext, true)
  const predecessor = { report, reportSha256: sha256(bytes), sha256: prior.checkpoint.sha256 }
  const data = await readCheckpointInput(predecessor, engine, '014')
  const [priorReport, save] = data.artifacts
  assert.equal(priorReport.sha256, predecessor.reportSha256)
  const original = await readFile(save.path)
  assert.equal(sha256(original), save.sha256)
  const { value: fresh } = await readLongEvidenceArtifact(dirname(report), prior.contextTraces[1])
  verifyTempleRestore(engine, fresh, data.payload)
  return { predecessor, original, ...data }
}

export async function restoreTempleSave({ page, baseURL, engine, bytes, press, snapshot, until }) {
  if (engine === 'reforge') {
    await page.route('**/__temple-checkpoint.json', (route) =>
      route.fulfill({ contentType: 'application/json', body: bytes }),
    )
    await page.goto(`${baseURL}/?e2e-load=%2F__temple-checkpoint.json`)
    await until(
      snapshot,
      (s) => s.boot?.checkpointLoad === 'loaded',
      'native checkpoint loaded',
      60_000,
    )
    return
  }
  await page.goto(baseURL)
  await until(
    async () => {
      const reject = page.getByRole('button', { name: '拒绝', exact: true })
      if (await reject.isVisible()) await reject.click()
      const enter = page.locator('#boot-loading-enter-btn')
      if (await enter.isVisible()) await enter.click()
      const prompt = page.getByText('点击屏幕开始 / Click to start', { exact: true })
      if (await prompt.isVisible()) await prompt.click()
      const movie = await page.evaluate(() => document.querySelector('video')?.currentSrc)
      if (!movie) return (await snapshot())?.menu?.kind === 'opening'
      await press('Enter', 'close title prelude')
      await until(
        () => page.evaluate(() => document.querySelector('video')?.currentSrc),
        (next) => next !== movie,
        'title prelude closed',
      )
      return false
    },
    Boolean,
    'native title menu',
    60_000,
  )
  const staged = await page.evaluate(async (text) => {
    const { Save } = await import('/src/core/save/api.ts')
    const { parseImportedSave, serializeSave } = await import('/src/tools/save-io.ts')
    if ((await Save.listSlots()).length) throw new Error('new Game context inherited a slot')
    await Save.saveSlot(1, parseImportedSave(text))
    return serializeSave(await Save.loadSlot(1))
  }, bytes.toString('utf8'))
  assert.equal(sha256(staged), sha256(bytes))
  await press('ArrowDown', 'select continue')
  await until(
    snapshot,
    (s) => s.menu?.kind === 'opening' && s.menu.cursor === 1,
    'continue selected',
  )
  await press('Enter', 'open native save selection')
  await until(snapshot, (s) => s.menu?.kind === 'save-slot' && s.menu.cursor === 0, 'slot selected')
  await press('Enter', 'load native Game slot')
}

export async function saveTemple({ page, engine, press, until, archive }) {
  let bytes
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
    bytes = Buffer.from(JSON.stringify(await page.evaluate(() => window.__tpE2e.dumpSave())))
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
  return { bytes, trace }
}
