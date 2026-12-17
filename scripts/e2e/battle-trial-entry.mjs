import assert from 'node:assert/strict'
import { battleObserverScript } from './battle-trace-observer.mjs'

// A trial must use a fresh page. Only setup and recording options cross into the browser.
export async function launchBattleTrial(
  page,
  { baseURL, until, report, capture },
  runId,
  setup,
  probes,
) {
  const { engine } = report
  const read = async () => {
    const state = await page.evaluate(() => globalThis.__battleHarness?.read())
    assert(
      !state?.failure && !state?.errors?.length,
      `${runId}: ${state?.failure ?? state?.errors?.join('; ')}`,
    )
    return state
  }
  await page.addInitScript(
    battleObserverScript({
      ...probes,
      engine,
      scenarioId: setup.id,
      runId,
      random: { algorithm: 'mulberry32', seed: setup.seed },
    }),
  )
  await page.goto(baseURL + (engine === 'game' ? '/?skip-intro=1' : '/q2-battle.html'))
  await until(read, (state) => state?.ready, `${runId}: public entry ready`, 60_000)
  if (engine === 'game') {
    const reject = page.getByRole('button', { name: '拒绝', exact: true })
    if (await reject.isVisible()) {
      await reject.click()
      report.events.push({ kind: 'bootstrap-consent', runId, choice: 'denied' })
    }
    if (capture.enabled) await page.locator('#boot-loading').waitFor({ state: 'detached' })
  }
  await page.evaluate((input) => globalThis.__battleHarness.launch(input), setup)
  const initial = await until(
    read,
    (state) => state?.snapshot,
    `${runId}: actual battle start`,
    60_000,
  )
  return { read, initial }
}
