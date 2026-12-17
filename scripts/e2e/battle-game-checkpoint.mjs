import assert from 'node:assert/strict'
import { sha256 } from './browser-journey.mjs'

export async function dismissGameBoot(page) {
  const reject = page.getByRole('button', { name: '拒绝', exact: true })
  if (await reject.isVisible()) await reject.click()
  const enter = page.locator('#boot-loading-enter-btn')
  if (await enter.isVisible()) await enter.click()
  const start = page.getByText('点击屏幕开始 / Click to start', { exact: true })
  if (await start.isVisible()) await start.click()
}

// The story drivers provide their own input recorder and menu projection.
// Require an empty save list before installing the checkpoint in slot one.
export async function restoreGameCheckpoint({ page, baseURL, until, press, payload, readMenu }) {
  await page.goto(baseURL)
  await until(
    async () => {
      await dismissGameBoot(page)
      const video = await page.evaluate(() => document.querySelector('video')?.currentSrc)
      if (video) {
        await press('Enter', 'restore')
        await until(
          () => page.evaluate(() => document.querySelector('video')?.currentSrc),
          (current) => current !== video,
          'close title film',
        )
      }
      return readMenu()
    },
    (menu) => menu?.kind === 'opening',
    'Game title menu',
    60_000,
  )
  const readback = await page.evaluate(async (saved) => {
    const { Save } = await import('/src/core/save/api.ts')
    const { parseImportedSave, serializeSave } = await import('/src/tools/save-io.ts')
    if ((await Save.listSlots()).length !== 0) throw new Error('Game fixture slot is occupied')
    await Save.saveSlot(1, parseImportedSave(saved))
    return serializeSave(await Save.loadSlot(1))
  }, JSON.stringify(payload))
  assert.deepEqual(JSON.parse(readback), payload, 'Game canonical save readback')
  await press('ArrowDown', 'restore')
  await until(readMenu, (menu) => menu?.cursor === 1, 'select Game 旧的回忆')
  await press('Enter', 'restore')
  await until(readMenu, (menu) => menu?.kind === 'save-slot', 'Game slot list')
  await press('Enter', 'restore')
  return sha256(`${readback}\n`)
}
